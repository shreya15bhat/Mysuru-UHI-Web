from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import quote

import numpy as np
import pandas as pd

from app.config import (
    CLASS_ORDER,
    DATA_DIR,
    PURITY_THRESHOLD,
    SUHI_COMPOSITION_CSV,
    SUHI_CSV,
    SUHI_DISTANCE_CSV,
    SUHI_ZONES_PNG,
    V2_MODEL_CSV,
    VALIDATION_V3_CSV,
)


_CLASS_CANONICAL = {c.lower(): c for c in CLASS_ORDER}


def _normalize_class(val: Any) -> str:
    s = str(val).strip()
    return _CLASS_CANONICAL.get(s.lower(), s)


def get_model_evaluation() -> Dict[str, Any]:
    # V3 Independent Validation from validation_points_v3 (1).csv
    df = pd.read_csv(VALIDATION_V3_CSV)
    y_true = df["true_class"].map(_normalize_class).tolist()
    y_pred = df["mapped_class"].map(_normalize_class).tolist()
    n = len(y_true)

    idx = {c: i for i, c in enumerate(CLASS_ORDER)}
    cm = np.zeros((len(CLASS_ORDER), len(CLASS_ORDER)), dtype=int)
    for t, p in zip(y_true, y_pred):
        if t in idx and p in idx:
            cm[idx[t], idx[p]] += 1

    total = int(cm.sum())
    correct = int(np.trace(cm))
    overall_acc = correct / total if total > 0 else 0.0

    # Cohen's Kappa
    row_sums = cm.sum(axis=1)
    col_sums = cm.sum(axis=0)
    expected = float(np.sum(row_sums * col_sums)) / (total * total) if total > 0 else 0.0
    kappa = (overall_acc - expected) / (1.0 - expected) if (1.0 - expected) > 0 else 0.0

    # Per-class precision, recall, F1, support -> Macro F1
    per_class: List[Dict[str, Any]] = []
    f1_scores: List[float] = []
    for i, cname in enumerate(CLASS_ORDER):
        tp = int(cm[i, i])
        fp = int(col_sums[i] - tp)
        fn = int(row_sums[i] - tp)
        support = int(row_sums[i])
        precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * precision * recall) / (precision + recall) if (precision + recall) > 0 else 0.0
        f1_scores.append(f1)
        per_class.append({
            "class_name": cname,
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "support": support,
        })

    macro_f1 = float(np.mean(f1_scores))

    # V2 Test Results from model_comparison_v2.csv (kept strictly separate)
    v2_df = pd.read_csv(V2_MODEL_CSV)
    v2_models = [
        {
            "model": str(row["Model"]),
            "overall_accuracy_pct": float(row["Overall accuracy (%)"]),
            "kappa": float(row["Kappa"]),
            "macro_f1": float(row["Macro F1"]),
        }
        for _, row in v2_df.iterrows()
    ]

    return {
        "v3_validation": {
            "label": "V3, 200 validation points",
            "total_points": n,
            "overall_accuracy": round(overall_acc, 4),
            "overall_accuracy_pct": round(overall_acc * 100.0, 2),
            "macro_f1": round(macro_f1, 4),
            "kappa": round(kappa, 4),
            "classes": CLASS_ORDER,
            "confusion_matrix": cm.tolist(),
            "per_class": per_class,
        },
        "v3_test_metrics": None,
        "v3_test_note": "V3 test metrics are not available in data/.",
        "v2_test_results": v2_models,
    }


def get_suhi_analysis() -> Dict[str, Any]:
    df = pd.read_csv(SUHI_CSV)
    all_row = df[df["Cells"].astype(str).str.strip().str.lower() == "all cells"].iloc[0]
    urban_mean = float(all_row["Urban mean LST (°C)"])
    rural_mean = float(all_row["Rural mean LST (°C)"])
    suhi_val = float(all_row["SUHI (°C)"])
    regime = "Surface Urban Cool Island" if suhi_val < 0 else "Surface Urban Heat Island"

    high_purity = None
    hp_rows = df[df["Cells"].astype(str).str.strip().str.lower() == "high-purity cells"]
    if not hp_rows.empty:
        hp = hp_rows.iloc[0]
        hp_suhi = float(hp["SUHI (°C)"])
        high_purity = {
            "cells_scope": str(hp["Cells"]),
            "urban_mean_lst": round(float(hp["Urban mean LST (°C)"]), 2),
            "rural_mean_lst": round(float(hp["Rural mean LST (°C)"]), 2),
            "difference_lst": round(hp_suhi, 2),
            "regime": "Surface Urban Cool Island" if hp_suhi < 0 else "Surface Urban Heat Island",
            "urban_cells": int(hp["Urban cells"]),
            "rural_cells": int(hp["Rural cells"]),
            "urban_area_km2": float(hp["Urban area (km2)"]),
            "rural_area_km2": float(hp["Rural area (km2)"]),
        }

    composition: List[Dict[str, Any]] = []
    if SUHI_COMPOSITION_CSV.exists():
        comp_df = pd.read_csv(SUHI_COMPOSITION_CSV)
        for _, row in comp_df.iterrows():
            composition.append({
                "zone": str(row["Zone"]),
                "land_cover": str(row["Land Cover"]),
                "cells": int(row["Cells"]),
                "area_km2": round(float(row["Area (km²)"]), 2),
                "mean_lst": round(float(row["Mean LST (°C)"]), 2),
            })

    rural_distance: List[Dict[str, Any]] = []
    if SUHI_DISTANCE_CSV.exists():
        dist_df = pd.read_csv(SUHI_DISTANCE_CSV)
        for _, row in dist_df.iterrows():
            rural_distance.append({
                "distance": str(row["Distance"]),
                "land_cover": str(row["Land cover"]),
                "pixels": int(row["Pixels"]),
                "area_km2": round(float(row["Area (km2)"]), 2),
                "mean_lst": round(float(row["Mean LST (°C)"]), 2),
                "median_lst": round(float(row["Median LST (°C)"]), 2),
                "mean_elevation_m": round(float(row["Mean elevation (m)"]), 2),
            })

    return {
        "cells_scope": str(all_row["Cells"]),
        "urban_mean_lst": round(urban_mean, 2),
        "rural_mean_lst": round(rural_mean, 2),
        "difference_lst": round(suhi_val, 2),
        "regime": regime,
        "urban_cells": int(all_row["Urban cells"]),
        "rural_cells": int(all_row["Rural cells"]),
        "urban_area_km2": float(all_row["Urban area (km2)"]),
        "rural_area_km2": float(all_row["Rural area (km2)"]),
        "high_purity": high_purity,
        "composition": composition,
        "rural_distance": rural_distance,
        "zones_image_available": SUHI_ZONES_PNG.exists(),
        "zones_image_url": "/api/downloads/file/Mysuru_V3_SUHI_zones.png",
    }


def get_downloads_catalog() -> Dict[str, List[Dict[str, Any]]]:
    def _entry(rel_path: str, label: str, category: str) -> Dict[str, Any] | None:
        full = DATA_DIR / rel_path
        if not full.is_file():
            return None
        norm_path = rel_path.replace("\\", "/")
        return {
            "id": norm_path,
            "label": label,
            "category": category,
            "size_bytes": full.stat().st_size,
            "url": f"/api/downloads/file/{quote(norm_path, safe='/')}",
        }

    items: List[Dict[str, Any]] = []
    candidates = [
        ("model_comparison_v2.csv", "V2 Model Comparison Metrics (CSV)", "metrics"),
        ("validation_points_v3 (1).csv", "V3 Independent Validation Points (CSV)", "validation"),
        ("District_Classwise_LST.csv", "District Class-wise LST Summary (CSV)", "metrics"),
        ("Mysuru_V3_Classwise_LST.csv", "V3 All-Cell & Uniform-Cell Class-wise LST (CSV)", "metrics"),
        ("Mysuru_XGBoost_Classwise_LST_Results.csv", "XGBoost Class-wise LST Results (CSV)", "metrics"),
        ("Mysuru_V3_SUHI.csv", "V3 Surface Urban Heat Island Summary (CSV)", "suhi"),
        ("SUHI_Results_Table.csv", "SUHI Results Table (CSV)", "suhi"),
        ("Urban_Rural_Composition.csv", "Urban vs Rural Land-Cover Composition (CSV)", "suhi"),
        ("Mysuru_V3_Rural_Distance_Analysis.csv", "Rural Distance-Band LST Analysis (CSV)", "suhi"),
        ("reference_points_v1.csv", "Reference Points v1 (CSV)", "validation"),
        ("Fig_LST.png", "Land Surface Temperature Map (PNG)", "charts"),
        ("Fig_LST_Boxplot.png", "Classwise LST Boxplot — All Cells (PNG)", "charts"),
        ("Fig_LST_Boxplot_Uniform.png", "Classwise LST Boxplot — Uniform Cells (PNG)", "charts"),
        ("Mysuru_V3_LandCover_Map_Final.png", "V3 Land Cover Map (PNG)", "charts"),
        ("Mysuru_V3_Rural_Landcover_Check.png", "Rural Land Cover Check (PNG)", "charts"),
        ("Mysuru_V3_SUHI_zones.png", "Urban vs Rural SUHI Zones Map (PNG)", "charts"),
        ("07_report_figures/Figure_5_1_LandCover.png", "Figure 5.1 — Land Cover Classification", "figures"),
        ("07_report_figures/Figure_5_2_LST.png", "Figure 5.2 — Land Surface Temperature", "figures"),
        ("07_report_figures/Figure_5_3_Model_Evaluation.png", "Figure 5.3 — Model Evaluation", "figures"),
        ("07_report_figures/Figure_5_4_Classwise_LST.png", "Figure 5.4 — Classwise LST", "figures"),
        ("07_report_figures/Figure_5_5_Urban_Rural_Masks.png", "Figure 5.5 — Urban & Rural Masks", "figures"),
        ("07_report_figures/Figure_5_6_SUHI_Results.png", "Figure 5.6 — SUHI Results", "figures"),
        ("07_report_figures/Figure_5_7_Uniform_LST.png", "Figure 5.7 — Uniform Cells LST", "figures"),
    ]

    for rel_path, label, category in candidates:
        item = _entry(rel_path, label, category)
        if item is not None:
            items.append(item)

    return {"items": items}


def resolve_safe_data_file(rel_path: str) -> Path | None:
    target = (DATA_DIR / rel_path).resolve()
    data_root = DATA_DIR.resolve()
    if data_root not in target.parents:
        return None
    if not target.is_file():
        return None
    return target


def get_methods_metadata(raster_meta: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "study_area": "Mysuru, Karnataka, India",
        "year": 2024,
        "crs": {
            "raster_sampling": "EPSG:32643 (WGS 84 / UTM Zone 43N, 30 m resolution)",
            "web_overlays": "EPSG:3857 (Web Mercator)",
            "coordinates_and_boundary": "EPSG:4326 (WGS 84)",
        },
        "boundary_derivation": (
            "No boundary vector file is present in data/. The study area polygon is derived directly "
            "from the intersection of valid pixels in mysuru_lst_2024.tif and Mysuru_V3_LandCover_30m.tif "
            "in EPSG:32643, polygonized and simplified (120 m tolerance) before reprojection to EPSG:4326."
        ),
        "missing_layers": [
            "NDVI, NDBI, and NDWI rasters are absent from data/; pixel queries report 'Data unavailable'.",
            "V3 test metrics are absent from data/; only V2 test metrics and V3 independent validation (200 points) are reported.",
        ],
        "validation_processing": (
            "Independent V3 validation uses validation_points_v3 (1).csv (200 points). "
            "Only letter-casing inconsistencies in true_class ('water', 'bare Soil') are normalized in memory; "
            "source files in data/ are untouched."
        ),
        "uniform_cells_rule": (
            f"Uniform cells are filtered by Mysuru_V3_Purity_30m.tif >= 8/9 ({PURITY_THRESHOLD:.6f}) "
            "intersected with valid LST and Land Cover pixels."
        ),
        "computed_summary": raster_meta,
    }
