from functools import lru_cache
from typing import Any

import pandas as pd
from sklearn.metrics import accuracy_score, cohen_kappa_score, confusion_matrix, f1_score

from app.config import DATA_DIR, FIGURES_DIR
from app.services.raster_service import get_v3_classwise_minmax

CLASS_ORDER = ["Water", "Vegetation", "Built-up", "Bare Soil"]
LOWER_TO_CANONICAL = {c.lower(): c for c in CLASS_ORDER}


def _read_csv_safe(filename: str) -> pd.DataFrame | None:
    path = DATA_DIR / filename
    if not path.exists():
        return None
    return pd.read_csv(path)


@lru_cache(maxsize=1)
def get_classwise_lst() -> dict[str, Any]:
    v3_df = _read_csv_safe("Mysuru_V3_Classwise_LST.csv")
    dist_df = _read_csv_safe("District_Classwise_LST.csv")
    v3_minmax = get_v3_classwise_minmax()

    all_cells_v3 = []
    uniform_cells_csv = []
    if v3_df is not None:
        for _, r in v3_df.iterrows():
            cls_name = str(r["Class"])
            mm = v3_minmax.get(cls_name, {})
            entry = {
                "class_name": cls_name,
                "pixels": int(r["Pixels (30 m)"]),
                "area_km2": float(r["Area (km²)"]),
                "mean_lst": float(r["Mean LST (°C)"]),
                "sd_lst": float(r["SD (°C)"]),
                "median_lst": float(r["Median (°C)"]),
                "p5_p95": str(r["P5–P95 (°C)"]),
                "min_lst": mm.get("min_lst"),
                "max_lst": mm.get("max_lst"),
            }
            if str(r["Cells"]).strip().lower() == "all cells":
                all_cells_v3.append(entry)
            else:
                uniform_cells_csv.append(entry)

    district_rows = []
    if dist_df is not None:
        for _, r in dist_df.iterrows():
            district_rows.append(
                {
                    "class_name": str(r["Land Cover"]),
                    "pixels": int(r["Cells"]),
                    "mean_lst": round(float(r["Mean LST (°C)"]), 2),
                    "median_lst": round(float(r["Median LST (°C)"]), 2),
                }
            )

    return {
        "all_valid_pixels_v3": {
            "source_label": (
                "Mean/Median/SD/P5-P95 from Mysuru_V3_Classwise_LST.csv (only pixels with valid LST); "
                "Min/Max computed from V3 rasters (Mysuru_V3_LandCover_30m.tif + mysuru_lst_2024.tif)"
            ),
            "rows": all_cells_v3,
        },
        "district_classwise": {
            "source_label": "District_Classwise_LST.csv (only pixels with valid LST)",
            "rows": district_rows,
        },
        "uniform_cells_csv": {
            "source_label": "Mysuru_V3_Classwise_LST.csv (Uniform cells with valid LST)",
            "rows": uniform_cells_csv,
        },
    }


@lru_cache(maxsize=1)
def get_model_evaluation() -> dict[str, Any]:
    v2_df = _read_csv_safe("model_comparison_v2.csv")
    v2_rows = []
    if v2_df is not None:
        for _, r in v2_df.iterrows():
            v2_rows.append(
                {
                    "model": str(r["Model"]),
                    "overall_accuracy_pct": float(r["Overall accuracy (%)"]),
                    "kappa": float(r["Kappa"]),
                    "macro_f1": float(r["Macro F1"]),
                }
            )

    val_df = _read_csv_safe("validation_points_v3 (1).csv")
    if val_df is None:
        independent_val = {
            "available": False,
            "source_label": "Data not available",
        }
    else:
        y_true = val_df["true_class"].astype(str).str.strip().str.lower().map(LOWER_TO_CANONICAL)
        y_pred = val_df["mapped_class"].astype(str).str.strip().str.lower().map(LOWER_TO_CANONICAL)

        acc = float(accuracy_score(y_true, y_pred))
        macro_f1 = float(f1_score(y_true, y_pred, labels=CLASS_ORDER, average="macro"))
        kappa = float(cohen_kappa_score(y_true, y_pred, labels=CLASS_ORDER))
        cm = confusion_matrix(y_true, y_pred, labels=CLASS_ORDER).tolist()

        independent_val = {
            "available": True,
            "source_label": "Computed from 200 validation points",
            "sample_count": int(len(val_df)),
            "accuracy_pct": round(acc * 100.0, 2),
            "macro_f1": round(macro_f1, 4),
            "kappa": round(kappa, 4),
            "confusion_matrix": {
                "labels": CLASS_ORDER,
                "matrix": cm,
            },
        }

    return {
        "v2_comparison": {
            "available": len(v2_rows) > 0,
            "source_label": "model_comparison_v2.csv",
            "rows": v2_rows,
        },
        "v3_test_metrics": {
            "available": False,
            "status": "Data not available",
        },
        "independent_validation": independent_val,
    }


@lru_cache(maxsize=1)
def get_suhi_analysis() -> dict[str, Any]:
    suhi_v3 = _read_csv_safe("Mysuru_V3_SUHI.csv")
    comp_df = _read_csv_safe("Urban_Rural_Composition.csv")
    dist_df = _read_csv_safe("Mysuru_V3_Rural_Distance_Analysis.csv")

    suhi_rows = []
    if suhi_v3 is not None:
        for _, r in suhi_v3.iterrows():
            suhi_val = float(r["SUHI (°C)"])
            suhi_rows.append(
                {
                    "cells": str(r["Cells"]),
                    "urban_mean_lst": float(r["Urban mean LST (°C)"]),
                    "rural_mean_lst": float(r["Rural mean LST (°C)"]),
                    "suhi_c": suhi_val,
                    "urban_cells": int(r["Urban cells"]),
                    "rural_cells": int(r["Rural cells"]),
                    "urban_area_km2": float(r["Urban area (km2)"]),
                    "rural_area_km2": float(r["Rural area (km2)"]),
                    "interpretation": "Surface Urban Cool Island" if suhi_val < 0 else "Surface Urban Heat Island",
                }
            )

    comp_rows = []
    if comp_df is not None:
        for _, r in comp_df.iterrows():
            comp_rows.append(
                {
                    "zone": str(r["Zone"]),
                    "land_cover": str(r["Land Cover"]),
                    "cells": int(r["Cells"]),
                    "area_km2": round(float(r["Area (km²)"]), 2),
                    "mean_lst": round(float(r["Mean LST (°C)"]), 2),
                }
            )

    dist_rows = []
    if dist_df is not None:
        for _, r in dist_df.iterrows():
            dist_rows.append(
                {
                    "distance": str(r["Distance"]),
                    "land_cover": str(r["Land cover"]),
                    "pixels": int(r["Pixels"]),
                    "area_km2": float(r["Area (km2)"]),
                    "mean_lst": float(r["Mean LST (°C)"]),
                    "median_lst": float(r["Median LST (°C)"]),
                    "mean_elevation_m": float(r["Mean elevation (m)"]),
                }
            )

    return {
        "suhi_summary": {
            "available": len(suhi_rows) > 0,
            "source_label": "Mysuru_V3_SUHI.csv (only pixels with valid LST)",
            "rows": suhi_rows,
        },
        "urban_rural_composition": {
            "available": len(comp_rows) > 0,
            "source_label": "Urban_Rural_Composition.csv (only pixels with valid LST)",
            "rows": comp_rows,
        },
        "rural_distance_analysis": {
            "available": len(dist_rows) > 0,
            "source_label": "Mysuru_V3_Rural_Distance_Analysis.csv (only pixels with valid LST)",
            "rows": dist_rows,
        },
    }


EXCLUDED_DOWNLOAD_CSVS = {"SUHI_Results_Table.csv"}


def list_downloadable_files() -> dict[str, list[str]]:
    csv_files = (
        sorted(p.name for p in DATA_DIR.glob("*.csv") if p.name not in EXCLUDED_DOWNLOAD_CSVS)
        if DATA_DIR.exists()
        else []
    )
    root_pngs = sorted(p.name for p in DATA_DIR.glob("*.png")) if DATA_DIR.exists() else []
    report_pngs = sorted(p.name for p in FIGURES_DIR.glob("*.png")) if FIGURES_DIR.exists() else []
    return {
        "csvs": csv_files,
        "root_figures": root_pngs,
        "report_figures": report_pngs,
    }
