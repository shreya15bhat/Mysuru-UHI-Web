from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"

LST_RASTER = DATA_DIR / "mysuru_lst_2024.tif"
LANDCOVER_RASTER = DATA_DIR / "Mysuru_V3_LandCover_30m.tif"
PURITY_RASTER = DATA_DIR / "Mysuru_V3_Purity_30m.tif"

V2_MODEL_CSV = DATA_DIR / "model_comparison_v2.csv"
VALIDATION_V3_CSV = DATA_DIR / "validation_points_v3 (1).csv"
SUHI_CSV = DATA_DIR / "Mysuru_V3_SUHI.csv"
SUHI_COMPOSITION_CSV = DATA_DIR / "Urban_Rural_Composition.csv"
SUHI_DISTANCE_CSV = DATA_DIR / "Mysuru_V3_Rural_Distance_Analysis.csv"
SUHI_ZONES_PNG = DATA_DIR / "Mysuru_V3_SUHI_zones.png"

LANDCOVER_CLASSES = {
    0: "Water",
    1: "Vegetation",
    2: "Built-up",
    3: "Bare Soil",
}

CLASS_ORDER = ["Water", "Vegetation", "Built-up", "Bare Soil"]

LANDCOVER_COLORS = {
    0: (37, 99, 235, 220),     # Water - blue
    1: (22, 163, 74, 220),     # Vegetation - green
    2: (220, 38, 38, 220),     # Built-up - red
    3: (217, 119, 6, 220),     # Bare Soil - amber
}

PURITY_THRESHOLD = 8.0 / 9.0
