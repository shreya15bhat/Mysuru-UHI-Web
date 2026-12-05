import csv
import io
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response, StreamingResponse

from app.config import LANDCOVER_CLASSES
from app.services.analysis_service import (
    get_downloads_catalog,
    get_methods_metadata,
    get_model_evaluation,
    get_suhi_analysis,
    resolve_safe_data_file,
)
from app.services.raster_service import raster_service


@asynccontextmanager
async def lifespan(_app: FastAPI):
    raster_service.initialize()
    yield


app = FastAPI(
    title="Mysuru UHI Research API",
    description="Thermal-Optical Remote Sensing for Urban Heat Island Identification using XGBoost (Mysuru, 2024)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    raster_service.initialize()
    return {"status": "ok", "valid_pixels": raster_service.valid_pixel_count}


@app.get("/api/map/metadata")
def map_metadata():
    raster_service.initialize()
    return {
        "bounds_4326": raster_service.overlay_bounds_4326,
        "bounds_32643": list(raster_service.bounds_32643),
        "lst_min": round(raster_service.lst_min, 2),
        "lst_max": round(raster_service.lst_max, 2),
        "lst_min_exact": raster_service.lst_min,
        "lst_max_exact": raster_service.lst_max,
        "valid_pixel_count": raster_service.valid_pixel_count,
        "crs_sampling": "EPSG:32643",
        "crs_overlay": "EPSG:3857",
        "landcover_classes": [
            {"id": cid, "name": name} for cid, name in LANDCOVER_CLASSES.items()
        ],
    }


@app.get("/api/map/boundary")
def map_boundary():
    raster_service.initialize()
    return raster_service.boundary_geojson


@app.get("/api/map/overlay/lst.png")
def map_lst_overlay(
    min_lst: Optional[float] = Query(default=None),
    max_lst: Optional[float] = Query(default=None),
):
    png_bytes = raster_service.render_lst_overlay(min_lst=min_lst, max_lst=max_lst)
    return Response(content=png_bytes, media_type="image/png")


@app.get("/api/map/overlay/landcover.png")
def map_landcover_overlay():
    png_bytes = raster_service.get_landcover_overlay()
    return Response(content=png_bytes, media_type="image/png")


@app.get("/api/map/pixel")
def map_pixel(lat: float = Query(...), lon: float = Query(...)):
    return raster_service.sample_pixel(lat=lat, lon=lon)


@app.get("/api/map/pixel/csv")
def map_pixel_csv(lat: float = Query(...), lon: float = Query(...)):
    pixel = raster_service.sample_pixel(lat=lat, lon=lon)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(list(pixel.keys()))
    writer.writerow(list(pixel.values()))
    buf.seek(0)
    filename = f"mysuru_pixel_{pixel['latitude']}_{pixel['longitude']}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/analysis/temperature")
def analysis_temperature():
    raster_service.initialize()
    return {
        "label": "All valid pixels",
        "total_valid_pixels": raster_service.valid_pixel_count,
        "classes": raster_service.classwise_all,
    }


@app.get("/api/analysis/model-evaluation")
def analysis_model_evaluation():
    return get_model_evaluation()


@app.get("/api/analysis/suhi")
def analysis_suhi():
    return get_suhi_analysis()


@app.get("/api/analysis/uniform-cells")
def analysis_uniform_cells():
    raster_service.initialize()
    total_uniform = sum(c["count"] for c in raster_service.classwise_uniform)
    return {
        "label": "Uniform cells (purity >= 8/9)",
        "purity_threshold": 8.0 / 9.0,
        "total_uniform_pixels": total_uniform,
        "classes": raster_service.classwise_uniform,
    }


@app.get("/api/downloads")
def downloads_list():
    return get_downloads_catalog()


@app.get("/api/downloads/file/{file_path:path}")
def download_file(file_path: str):
    target = resolve_safe_data_file(file_path)
    if target is None:
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(path=target, filename=target.name)


@app.get("/api/methods")
def methods_info():
    raster_service.initialize()
    suhi = get_suhi_analysis()
    eval_data = get_model_evaluation()
    return get_methods_metadata(
        {
            "lst_min_celsius": round(raster_service.lst_min, 4),
            "lst_max_celsius": round(raster_service.lst_max, 4),
            "all_valid_pixels": raster_service.valid_pixel_count,
            "uniform_valid_pixels": sum(c["count"] for c in raster_service.classwise_uniform),
            "v3_validation_accuracy_pct": eval_data["v3_validation"]["overall_accuracy_pct"],
            "v3_validation_kappa": eval_data["v3_validation"]["kappa"],
            "v3_validation_macro_f1": eval_data["v3_validation"]["macro_f1"],
            "suhi_all_cells_celsius": suhi["difference_lst"],
        }
    )
