from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response

from app.config import DATA_DIR, FIGURES_DIR
from app.services.raster_service import (
    get_landcover_summary,
    get_map_meta,
    get_uniform_cell_stats,
    render_landcover_png,
    render_lst_png,
    sample_pixel,
)
from app.services.tabular_service import (
    get_classwise_lst,
    get_model_evaluation,
    get_suhi_analysis,
    list_downloadable_files,
)

app = FastAPI(
    title="Mysuru UHI Research API (2024)",
    description="Read-only API serving precomputed XGBoost land cover, LST, SUHI, and uniform-cell results.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/overview")
def overview():
    lc = get_landcover_summary()
    lst_meta = get_map_meta()
    uniform = get_uniform_cell_stats()
    suhi = get_suhi_analysis()
    suhi_rows = suhi.get("suhi_summary", {}).get("rows", [])
    all_cells_suhi = suhi_rows[0] if suhi_rows else None
    return {
        "project": {
            "title": "Thermal-Optical Remote Sensing for Urban Heat Island (UHI) Identification using XGBoost",
            "study_area": "Mysuru, Karnataka, India",
            "year": 2024,
        },
        "landcover_total_area_km2": lc.get("total_area_km2"),
        "landcover_total_pixels": lc.get("total_pixels"),
        "lst_min_c": lst_meta.get("lst_min"),
        "lst_max_c": lst_meta.get("lst_max"),
        "uniform_cell_share_pct": uniform.get("uniform_share_pct"),
        "suhi_all_cells_c": all_cells_suhi.get("suhi_c") if all_cells_suhi else None,
        "suhi_interpretation": all_cells_suhi.get("interpretation") if all_cells_suhi else "Data not available",
        "v3_test_metrics_status": "Data not available",
        "spectral_indices_status": "Data not available",
    }


@app.get("/api/landcover")
def landcover():
    return get_landcover_summary()


@app.get("/api/lst")
def lst_analysis():
    return get_classwise_lst()


@app.get("/api/model-evaluation")
def model_evaluation():
    return get_model_evaluation()


@app.get("/api/suhi")
def suhi_analysis():
    return get_suhi_analysis()


@app.get("/api/uniform-cells")
def uniform_cells():
    raster_stats = get_uniform_cell_stats()
    csv_data = get_classwise_lst()["uniform_cells_csv"]
    return {
        "computed_from_rasters": raster_stats,
        "csv_reference": csv_data,
        "comparison_note": (
            "Raster counts (purity >= 8/9) are ~0.2-0.4% higher than Mysuru_V3_Classwise_LST.csv "
            "and ~0.16% higher in uniform share (73.16% vs 73.0% in Figure_5_7_Uniform_LST.png), "
            "while class mean/median temperatures match within 0.01 °C. Kept separate per strict rules."
        ),
    }


@app.get("/api/map/meta")
def map_meta():
    return get_map_meta()


@app.get("/api/map/overlay/landcover.png")
def map_overlay_landcover():
    png = render_landcover_png()
    if png is None:
        raise HTTPException(status_code=404, detail="Land cover raster not available")
    return Response(content=png, media_type="image/png")


@app.get("/api/map/overlay/lst.png")
def map_overlay_lst(
    min_temp: float | None = Query(default=None),
    max_temp: float | None = Query(default=None),
):
    png = render_lst_png(min_temp=min_temp, max_temp=max_temp)
    if png is None:
        raise HTTPException(status_code=404, detail="LST raster not available")
    return Response(content=png, media_type="image/png")


@app.get("/api/map/sample")
def map_sample(lat: float = Query(...), lng: float = Query(...)):
    return sample_pixel(lat=lat, lng=lng)


@app.get("/api/downloads/list")
def downloads_list():
    return list_downloadable_files()


@app.get("/api/downloads/csv/{filename}")
def download_csv(filename: str):
    if "/" in filename or "\\" in filename or not filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Invalid CSV filename")
    if filename == "SUHI_Results_Table.csv":
        raise HTTPException(status_code=404, detail="CSV file not available")
    path = (DATA_DIR / filename).resolve()
    if path.parent != DATA_DIR.resolve() or not path.exists():
        raise HTTPException(status_code=404, detail="CSV file not found")
    return FileResponse(path=path, media_type="text/csv", filename=filename)


@app.get("/api/downloads/figure/{filename}")
def download_figure(filename: str):
    if "/" in filename or "\\" in filename or not filename.endswith(".png"):
        raise HTTPException(status_code=400, detail="Invalid figure filename")
    for folder in (FIGURES_DIR, DATA_DIR):
        path = (folder / filename).resolve()
        if path.parent == folder.resolve() and path.exists():
            return FileResponse(path=path, media_type="image/png", filename=filename)
    raise HTTPException(status_code=404, detail="Figure file not found")
