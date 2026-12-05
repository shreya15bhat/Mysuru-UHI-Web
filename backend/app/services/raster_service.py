import io
from functools import lru_cache
from typing import Any

import geopandas as gpd
import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.features import shapes
from rasterio.transform import Affine
from rasterio.warp import calculate_default_transform, reproject, transform as warp_transform
from rasterio.windows import Window
from shapely.geometry import shape
from shapely.ops import unary_union

from app.config import (
    CLASS_CODE_TO_NAME,
    CLASS_COLORS_RGBA,
    LANDCOVER_30M_PATH,
    LST_30M_PATH,
    NDBI_PATH,
    NDVI_PATH,
    NDWI_PATH,
    PIXEL_AREA_KM2,
    PURITY_30M_PATH,
    PURITY_THRESHOLD,
)


def _lst_color_lut() -> np.ndarray:
    """256-entry RGB lookup table from blue -> cyan -> yellow -> red."""
    stops = [
        (0.00, (33, 102, 172)),   # deep blue
        (0.25, (103, 169, 207)),  # light blue
        (0.50, (247, 247, 191)),  # pale yellow
        (0.75, (239, 138, 98)),   # orange-red
        (1.00, (178, 24, 43)),    # deep red
    ]
    lut = np.zeros((256, 3), dtype=np.uint8)
    for i in range(256):
        t = i / 255.0
        for idx in range(len(stops) - 1):
            t0, c0 = stops[idx]
            t1, c1 = stops[idx + 1]
            if t0 <= t <= t1:
                w = (t - t0) / (t1 - t0) if t1 > t0 else 0.0
                lut[i] = [
                    int(round(c0[ch] + w * (c1[ch] - c0[ch])))
                    for ch in range(3)
                ]
                break
    return lut


LST_LUT = _lst_color_lut()


def _reproject_to_web_mercator(
    path, max_dim: int = 1600, nodata_val: float | int | None = None
) -> tuple[np.ndarray, list[list[float]]]:
    with rasterio.open(path) as src:
        dst_crs = "EPSG:3857"
        dst_transform, dst_width, dst_height = calculate_default_transform(
            src.crs, dst_crs, src.width, src.height, *src.bounds
        )
        scale = max(dst_width / max_dim, dst_height / max_dim, 1.0)
        out_w = max(1, int(round(dst_width / scale)))
        out_h = max(1, int(round(dst_height / scale)))

        # Scale transform to match downsampled dimensions
        scaled_transform = dst_transform * Affine.scale(
            dst_width / out_w, dst_height / out_h
        )
        dst_nodata = nodata_val if nodata_val is not None else src.nodata
        dst_arr = np.full((out_h, out_w), dst_nodata, dtype=src.dtypes[0])

        reproject(
            source=rasterio.band(src, 1),
            destination=dst_arr,
            src_transform=src.transform,
            src_crs=src.crs,
            src_nodata=src.nodata,
            dst_transform=scaled_transform,
            dst_crs=dst_crs,
            dst_nodata=dst_nodata,
            resampling=Resampling.nearest,
        )

        west_m = scaled_transform.c
        north_m = scaled_transform.f
        east_m = west_m + scaled_transform.a * out_w
        south_m = north_m + scaled_transform.e * out_h
        lngs, lats = warp_transform(dst_crs, "EPSG:4326", [west_m, east_m], [south_m, north_m])
        bounds = [[lats[0], lngs[0]], [lats[1], lngs[1]]]
        return dst_arr, bounds


@lru_cache(maxsize=1)
def _get_wgs84_landcover() -> tuple[np.ndarray, list[list[float]]]:
    return _reproject_to_web_mercator(LANDCOVER_30M_PATH, max_dim=1600, nodata_val=255)


@lru_cache(maxsize=1)
def _get_wgs84_lst() -> tuple[np.ndarray, list[list[float]]]:
    return _reproject_to_web_mercator(LST_30M_PATH, max_dim=1600, nodata_val=-9999.0)


@lru_cache(maxsize=1)
def get_v3_classwise_minmax() -> dict[str, dict[str, float]]:
    if not LANDCOVER_30M_PATH.exists() or not LST_30M_PATH.exists():
        return {}
    with rasterio.open(LANDCOVER_30M_PATH) as lc_src, rasterio.open(LST_30M_PATH) as lst_src:
        lc = lc_src.read(1)
        lst = lst_src.read(1)
    valid = (lc <= 3) & np.isfinite(lst) & (lst != -9999.0)
    result: dict[str, dict[str, float]] = {}
    for code, name in CLASS_CODE_TO_NAME.items():
        vals = lst[valid & (lc == code)]
        if vals.size > 0:
            result[name] = {
                "min_lst": round(float(np.min(vals)), 2),
                "max_lst": round(float(np.max(vals)), 2),
                "valid_lst_pixels": int(vals.size),
            }
    return result


@lru_cache(maxsize=1)
def get_lst_min_max() -> tuple[float | None, float | None]:
    if not LST_30M_PATH.exists():
        return None, None
    with rasterio.open(LST_30M_PATH) as src:
        arr = src.read(1)
        valid = arr[np.isfinite(arr) & (arr != -9999.0)]
        if valid.size == 0:
            return None, None
        return round(float(valid.min()), 2), round(float(valid.max()), 2)


@lru_cache(maxsize=1)
def get_boundary_geojson() -> dict[str, Any] | None:
    if not LANDCOVER_30M_PATH.exists():
        return None
    with rasterio.open(LANDCOVER_30M_PATH) as src:
        factor = 4
        out_h = max(1, src.height // factor)
        out_w = max(1, src.width // factor)
        arr = src.read(1, out_shape=(out_h, out_w), resampling=Resampling.nearest)
        transform = src.transform * Affine.scale(src.width / out_w, src.height / out_h)
        mask = (arr != 255).astype(np.uint8)
        geoms = [
            shape(geom)
            for geom, val in shapes(mask, mask=(mask == 1), transform=transform)
            if val == 1
        ]
        if not geoms:
            return None
        merged = unary_union(geoms).simplify(90.0, preserve_topology=True)
        gdf = gpd.GeoDataFrame(
            [{"source": "Derived from 30 m raster footprint"}],
            geometry=[merged],
            crs=src.crs,
        ).to_crs("EPSG:4326")
        return gdf.__geo_interface__


def get_map_meta() -> dict[str, Any]:
    if not LANDCOVER_30M_PATH.exists() or not LST_30M_PATH.exists():
        return {
            "available": False,
            "bounds": None,
            "lst_min": None,
            "lst_max": None,
            "boundary_label": "Data not available",
            "boundary_geojson": None,
        }
    _, bounds = _get_wgs84_landcover()
    lst_min, lst_max = get_lst_min_max()
    boundary = get_boundary_geojson()
    return {
        "available": True,
        "bounds": bounds,
        "lst_min": lst_min,
        "lst_max": lst_max,
        "boundary_label": "Derived from 30 m raster footprint",
        "boundary_geojson": boundary,
    }


def render_landcover_png() -> bytes | None:
    if not LANDCOVER_30M_PATH.exists():
        return None
    arr, _ = _get_wgs84_landcover()
    h, w = arr.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    for code, color in CLASS_COLORS_RGBA.items():
        mask = arr == code
        rgba[mask] = color
    img = Image.fromarray(rgba, mode="RGBA")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def render_lst_png(min_temp: float | None = None, max_temp: float | None = None) -> bytes | None:
    if not LST_30M_PATH.exists():
        return None
    arr, _ = _get_wgs84_lst()
    raster_min, raster_max = get_lst_min_max()
    if raster_min is None or raster_max is None:
        return None

    lo = min_temp if min_temp is not None else raster_min
    hi = max_temp if max_temp is not None else raster_max

    valid = np.isfinite(arr) & (arr != -9999.0) & (arr >= lo) & (arr <= hi)
    h, w = arr.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)

    if np.any(valid):
        span = max(raster_max - raster_min, 1e-6)
        norm = np.clip((arr[valid] - raster_min) / span, 0.0, 1.0)
        indices = np.round(norm * 255).astype(np.uint8)
        rgba[valid, :3] = LST_LUT[indices]
        rgba[valid, 3] = 220

    img = Image.fromarray(rgba, mode="RGBA")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _sample_single_raster(path, lng: float, lat: float, nodata_vals: tuple) -> float | None:
    if not path.exists():
        return None
    with rasterio.open(path) as src:
        xs, ys = warp_transform("EPSG:4326", src.crs, [lng], [lat])
        row, col = src.index(xs[0], ys[0])
        if row < 0 or row >= src.height or col < 0 or col >= src.width:
            return None
        val = float(src.read(1, window=Window(col, row, 1, 1))[0, 0])
        if not np.isfinite(val) or val in nodata_vals:
            return None
        return val


def sample_pixel(lat: float, lng: float) -> dict[str, Any]:
    lc_raw = _sample_single_raster(LANDCOVER_30M_PATH, lng, lat, (255, 255.0))
    lst_raw = _sample_single_raster(LST_30M_PATH, lng, lat, (-9999.0,))
    ndvi_raw = _sample_single_raster(NDVI_PATH, lng, lat, (-9999.0,))
    ndbi_raw = _sample_single_raster(NDBI_PATH, lng, lat, (-9999.0,))
    ndwi_raw = _sample_single_raster(NDWI_PATH, lng, lat, (-9999.0,))

    lc_code = int(lc_raw) if lc_raw is not None else None
    land_cover = CLASS_CODE_TO_NAME.get(lc_code) if lc_code is not None else None
    lst_celsius = round(lst_raw, 2) if lst_raw is not None else None

    return {
        "latitude": round(lat, 6),
        "longitude": round(lng, 6),
        "lst_celsius": lst_celsius,
        "land_cover": land_cover,
        "ndvi": round(ndvi_raw, 4) if ndvi_raw is not None else None,
        "ndbi": round(ndbi_raw, 4) if ndbi_raw is not None else None,
        "ndwi": round(ndwi_raw, 4) if ndwi_raw is not None else None,
        "is_nodata": land_cover is None and lst_celsius is None,
        "spectral_indices_note": "Data not available" if not NDVI_PATH.exists() else None,
    }


@lru_cache(maxsize=1)
def get_landcover_summary() -> dict[str, Any]:
    if not LANDCOVER_30M_PATH.exists():
        return {"available": False, "rows": [], "total_pixels": 0, "total_area_km2": 0.0}

    with rasterio.open(LANDCOVER_30M_PATH) as src:
        arr = src.read(1)
        valid = arr[arr != 255]
        total_pixels = int(valid.size)
        rows = []
        for code in (0, 1, 2, 3):
            cnt = int(np.sum(valid == code))
            area = round(cnt * PIXEL_AREA_KM2, 2)
            pct = round((cnt / total_pixels) * 100.0, 2) if total_pixels > 0 else 0.0
            rows.append(
                {
                    "class_code": code,
                    "class_name": CLASS_CODE_TO_NAME[code],
                    "pixels_30m": cnt,
                    "area_km2": area,
                    "percentage": pct,
                }
            )
        return {
            "available": True,
            "source_label": "Computed from Mysuru_V3_LandCover_30m.tif",
            "total_pixels": total_pixels,
            "total_area_km2": round(total_pixels * PIXEL_AREA_KM2, 2),
            "rows": rows,
        }


@lru_cache(maxsize=1)
def get_uniform_cell_stats() -> dict[str, Any]:
    if (
        not LANDCOVER_30M_PATH.exists()
        or not LST_30M_PATH.exists()
        or not PURITY_30M_PATH.exists()
    ):
        return {"available": False, "source_label": "Data not available", "rows": []}

    with (
        rasterio.open(LANDCOVER_30M_PATH) as lc_src,
        rasterio.open(LST_30M_PATH) as lst_src,
        rasterio.open(PURITY_30M_PATH) as pur_src,
    ):
        lc = lc_src.read(1)
        lst = lst_src.read(1)
        purity = pur_src.read(1)

    base_valid = (lc <= 3) & np.isfinite(lst) & (lst != -9999.0)
    uniform_mask = base_valid & (purity >= PURITY_THRESHOLD)

    total_base = int(np.sum(base_valid))
    total_uniform = int(np.sum(uniform_mask))
    uniform_share_pct = round((total_uniform / total_base) * 100.0, 2) if total_base > 0 else 0.0

    rows = []
    for code in (0, 1, 2, 3):
        vals = lst[uniform_mask & (lc == code)]
        if vals.size == 0:
            continue
        q1, med, q3 = np.percentile(vals, [25, 50, 75])
        rows.append(
            {
                "class_code": code,
                "class_name": CLASS_CODE_TO_NAME[code],
                "sample_count": int(vals.size),
                "area_km2": round(int(vals.size) * PIXEL_AREA_KM2, 2),
                "mean": round(float(np.mean(vals)), 2),
                "median": round(float(med), 2),
                "q1": round(float(q1), 2),
                "q3": round(float(q3), 2),
                "min": round(float(np.min(vals)), 2),
                "max": round(float(np.max(vals)), 2),
            }
        )

    return {
        "available": True,
        "source_label": "Computed from rasters",
        "purity_threshold": "purity >= 8/9",
        "uniform_share_pct": uniform_share_pct,
        "total_uniform_cells": total_uniform,
        "total_valid_cells": total_base,
        "rows": rows,
    }
