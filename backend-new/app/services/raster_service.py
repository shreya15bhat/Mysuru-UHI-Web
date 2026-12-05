import io
import json
from functools import lru_cache
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import rasterio
from PIL import Image
from rasterio.features import shapes
from rasterio.warp import Resampling, calculate_default_transform, reproject, transform, transform_bounds, transform_geom
from shapely.geometry import mapping, shape
from shapely.ops import unary_union

from app.config import (
    CLASS_ORDER,
    LANDCOVER_CLASSES,
    LANDCOVER_COLORS,
    LANDCOVER_RASTER,
    LST_RASTER,
    PURITY_RASTER,
    PURITY_THRESHOLD,
)


def _thermal_rgba(arr: np.ndarray, valid_mask: np.ndarray, vmin: float, vmax: float) -> Image.Image:
    """Map float32 LST array to RGBA image using a 5-stop thermal palette."""
    h, w = arr.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    if not np.any(valid_mask):
        return Image.fromarray(rgba, mode="RGBA")

    span = vmax - vmin if vmax > vmin else 1.0
    norm = np.clip((arr[valid_mask] - vmin) / span, 0.0, 1.0)

    # 5-stop thermal ramp: Blue -> Cyan -> Yellow -> Orange -> Red
    stops = np.array([0.0, 0.25, 0.5, 0.75, 1.0])
    r_vals = np.array([37, 6, 250, 249, 185], dtype=np.float32)
    g_vals = np.array([99, 182, 204, 115, 28], dtype=np.float32)
    b_vals = np.array([235, 212, 21, 22, 28], dtype=np.float32)

    r = np.interp(norm, stops, r_vals).astype(np.uint8)
    g = np.interp(norm, stops, g_vals).astype(np.uint8)
    b = np.interp(norm, stops, b_vals).astype(np.uint8)

    rgba[valid_mask, 0] = r
    rgba[valid_mask, 1] = g
    rgba[valid_mask, 2] = b
    rgba[valid_mask, 3] = 225
    return Image.fromarray(rgba, mode="RGBA")


class RasterService:
    def __init__(self) -> None:
        self._initialized = False
        self.lst_min: float = 0.0
        self.lst_max: float = 0.0
        self.valid_pixel_count: int = 0
        self.overlay_bounds_4326: List[List[float]] = []
        self.bounds_32643: Tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0)
        self.lst_3857: Optional[np.ndarray] = None
        self.lc_3857_png: Optional[bytes] = None
        self.boundary_geojson: Optional[Dict[str, Any]] = None
        self.classwise_all: List[Dict[str, Any]] = []
        self.classwise_uniform: List[Dict[str, Any]] = []

    def initialize(self) -> None:
        if self._initialized:
            return

        with rasterio.open(LST_RASTER) as lst_src, rasterio.open(LANDCOVER_RASTER) as lc_src, rasterio.open(PURITY_RASTER) as pur_src:
            lst = lst_src.read(1).astype(np.float32)
            lc = lc_src.read(1)
            pur = pur_src.read(1).astype(np.float32)

            lst_nodata = lst_src.nodata if lst_src.nodata is not None else -9999.0
            lc_nodata = int(lc_src.nodata) if lc_src.nodata is not None else 255

            lst_valid = np.isfinite(lst) & (lst != lst_nodata)
            lc_valid = lc != lc_nodata
            both_valid = lst_valid & lc_valid

            self.bounds_32643 = tuple(lst_src.bounds)
            self.valid_pixel_count = int(both_valid.sum())
            self.lst_min = float(lst[lst_valid].min())
            self.lst_max = float(lst[lst_valid].max())

            # Compute all-valid-pixel classwise stats
            self.classwise_all = self._compute_class_stats(lst, lc, both_valid)

            # Compute uniform-cell classwise stats (purity >= 8/9)
            uniform_mask = both_valid & np.isfinite(pur) & (pur >= PURITY_THRESHOLD)
            self.classwise_uniform = self._compute_class_stats(lst, lc, uniform_mask)

            # Derive study area boundary from valid pixels in EPSG:32643 -> EPSG:4326
            self.boundary_geojson = self._derive_boundary(both_valid, lst_src.transform, str(lst_src.crs))

            # Precompute EPSG:3857 overlays for Leaflet
            self._prepare_overlays(lst_src, lc_src, lst, lc, lst_nodata, lc_nodata)

        self._initialized = True

    def _compute_class_stats(self, lst: np.ndarray, lc: np.ndarray, mask: np.ndarray) -> List[Dict[str, Any]]:
        results: List[Dict[str, Any]] = []
        for class_id, class_name in LANDCOVER_CLASSES.items():
            cmask = mask & (lc == class_id)
            vals = lst[cmask]
            count = int(vals.size)
            if count == 0:
                results.append({
                    "class_id": class_id,
                    "class_name": class_name,
                    "count": 0,
                    "area_km2": 0.0,
                    "mean": None,
                    "median": None,
                    "min": None,
                    "max": None,
                    "q1": None,
                    "q3": None,
                    "p5": None,
                    "p95": None,
                    "std": None,
                })
                continue

            q1, median, q3 = np.percentile(vals, [25, 50, 75])
            p5, p95 = np.percentile(vals, [5, 95])
            results.append({
                "class_id": class_id,
                "class_name": class_name,
                "count": count,
                "area_km2": round(count * 900.0 / 1_000_000.0, 2),
                "mean": round(float(np.mean(vals)), 4),
                "median": round(float(median), 4),
                "min": round(float(np.min(vals)), 4),
                "max": round(float(np.max(vals)), 4),
                "q1": round(float(q1), 4),
                "q3": round(float(q3), 4),
                "p5": round(float(p5), 4),
                "p95": round(float(p95), 4),
                "std": round(float(np.std(vals)), 4),
            })
        return results

    def _derive_boundary(self, valid_mask: np.ndarray, src_transform: Any, src_crs: str) -> Dict[str, Any]:
        # Downsample mask by 4x (120m) for clean, fast polygon extraction without jagged 30m stair-steps
        step = 4
        ds_mask = valid_mask[::step, ::step].astype(np.uint8)
        ds_transform = src_transform * rasterio.Affine.scale(step, step)

        geoms = [shape(geom) for geom, val in shapes(ds_mask, mask=(ds_mask == 1), transform=ds_transform) if val == 1]
        merged = unary_union(geoms).buffer(0).simplify(120.0, preserve_topology=True)
        geom_4326 = transform_geom(src_crs, "EPSG:4326", mapping(merged))
        return {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {
                        "name": "Mysuru Study Area (Derived from Valid Raster Pixels)",
                        "source_crs": src_crs,
                        "valid_pixels_30m": self.valid_pixel_count,
                    },
                    "geometry": geom_4326,
                }
            ],
        }

    def _prepare_overlays(
        self,
        lst_src: rasterio.DatasetReader,
        lc_src: rasterio.DatasetReader,
        lst: np.ndarray,
        lc: np.ndarray,
        lst_nodata: float,
        lc_nodata: int,
    ) -> None:
        dst_crs = "EPSG:3857"
        # Calculate target transform in EPSG:3857 and scale down to max 1600px wide for responsive web delivery
        raw_transform, raw_w, raw_h = calculate_default_transform(
            lst_src.crs, dst_crs, lst_src.width, lst_src.height, *lst_src.bounds
        )
        scale = min(1.0, 1600.0 / raw_w)
        dst_w = max(1, int(round(raw_w * scale)))
        dst_h = max(1, int(round(raw_h * scale)))
        dst_transform = raw_transform * rasterio.Affine.scale(raw_w / dst_w, raw_h / dst_h)

        # Compute exact EPSG:3857 bounds -> EPSG:4326 [[south, west], [north, east]] for Leaflet
        left = dst_transform.c
        top = dst_transform.f
        right = left + dst_transform.a * dst_w
        bottom = top + dst_transform.e * dst_h
        west, south, east, north = transform_bounds(dst_crs, "EPSG:4326", left, bottom, right, top)
        self.overlay_bounds_4326 = [[south, west], [north, east]]

        # Reproject LST to EPSG:3857
        lst_dst = np.full((dst_h, dst_w), np.nan, dtype=np.float32)
        lst_clean = np.where(np.isfinite(lst) & (lst != lst_nodata), lst, np.nan).astype(np.float32)
        reproject(
            source=lst_clean,
            destination=lst_dst,
            src_transform=lst_src.transform,
            src_crs=lst_src.crs,
            src_nodata=np.nan,
            dst_transform=dst_transform,
            dst_crs=dst_crs,
            dst_nodata=np.nan,
            resampling=Resampling.bilinear,
        )
        self.lst_3857 = lst_dst

        # Reproject LandCover to EPSG:3857 using nearest neighbor
        lc_dst = np.full((dst_h, dst_w), lc_nodata, dtype=np.uint8)
        reproject(
            source=lc,
            destination=lc_dst,
            src_transform=lc_src.transform,
            src_crs=lc_src.crs,
            src_nodata=lc_nodata,
            dst_transform=dst_transform,
            dst_crs=dst_crs,
            dst_nodata=lc_nodata,
            resampling=Resampling.nearest,
        )

        rgba = np.zeros((dst_h, dst_w, 4), dtype=np.uint8)
        for cid, color in LANDCOVER_COLORS.items():
            rgba[lc_dst == cid] = color
        img = Image.fromarray(rgba, mode="RGBA")
        buf = io.BytesIO()
        img.save(buf, format="PNG", optimize=True)
        self.lc_3857_png = buf.getvalue()

    def render_lst_overlay(self, min_lst: Optional[float] = None, max_lst: Optional[float] = None) -> bytes:
        self.initialize()
        assert self.lst_3857 is not None
        lo = self.lst_min if min_lst is None else min_lst
        hi = self.lst_max if max_lst is None else max_lst
        if lo > hi:
            lo, hi = hi, lo
        valid = np.isfinite(self.lst_3857) & (self.lst_3857 >= lo) & (self.lst_3857 <= hi)
        img = _thermal_rgba(self.lst_3857, valid, self.lst_min, self.lst_max)
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()

    def get_landcover_overlay(self) -> bytes:
        self.initialize()
        assert self.lc_3857_png is not None
        return self.lc_3857_png

    def sample_pixel(self, lat: float, lon: float) -> Dict[str, Any]:
        self.initialize()
        xs, ys = transform("EPSG:4326", "EPSG:32643", [lon], [lat])
        x, y = xs[0], ys[0]

        lst_val: Any = "Data unavailable"
        lc_val: Any = "Data unavailable"
        lc_id: Optional[int] = None

        with rasterio.open(LST_RASTER) as lst_src, rasterio.open(LANDCOVER_RASTER) as lc_src:
            row, col = lst_src.index(x, y)
            if 0 <= row < lst_src.height and 0 <= col < lst_src.width:
                window = rasterio.windows.Window(col, row, 1, 1)
                raw_lst = float(lst_src.read(1, window=window)[0, 0])
                nodata = lst_src.nodata if lst_src.nodata is not None else -9999.0
                if np.isfinite(raw_lst) and raw_lst != nodata:
                    lst_val = round(raw_lst, 2)

            lc_row, lc_col = lc_src.index(x, y)
            if 0 <= lc_row < lc_src.height and 0 <= lc_col < lc_src.width:
                window = rasterio.windows.Window(lc_col, lc_row, 1, 1)
                raw_lc = int(lc_src.read(1, window=window)[0, 0])
                if raw_lc in LANDCOVER_CLASSES:
                    lc_id = raw_lc
                    lc_val = LANDCOVER_CLASSES[raw_lc]

        return {
            "latitude": round(lat, 6),
            "longitude": round(lon, 6),
            "easting_32643": round(x, 2),
            "northing_32643": round(y, 2),
            "lst_celsius": lst_val,
            "land_cover_class": lc_val,
            "land_cover_id": lc_id,
            "ndvi": "Data unavailable",
            "ndbi": "Data unavailable",
            "ndwi": "Data unavailable",
        }


raster_service = RasterService()
