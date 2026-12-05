from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"
FIGURES_DIR = DATA_DIR / "07_report_figures"

LANDCOVER_30M_PATH = DATA_DIR / "Mysuru_V3_LandCover_30m.tif"
LST_30M_PATH = DATA_DIR / "mysuru_lst_2024.tif"
PURITY_30M_PATH = DATA_DIR / "Mysuru_V3_Purity_30m.tif"

# Optional spectral index rasters (not present in current data/ directory)
NDVI_PATH = DATA_DIR / "ndvi.tif"
NDBI_PATH = DATA_DIR / "ndbi.tif"
NDWI_PATH = DATA_DIR / "ndwi.tif"

CLASS_CODE_TO_NAME = {
    0: "Water",
    1: "Vegetation",
    2: "Built-up",
    3: "Bare Soil",
}

# Exact colors permitted inside maps, legends, and charts
CLASS_COLORS_RGBA = {
    0: (37, 99, 235, 220),    # Water: blue
    1: (22, 163, 74, 220),    # Vegetation: green
    2: (220, 38, 38, 220),    # Built-up: red
    3: (210, 180, 140, 220),  # Bare Soil: tan
}

PURITY_THRESHOLD = (8.0 / 9.0) - 1e-6
PIXEL_AREA_KM2 = 900.0 / 1_000_000.0  # 30 m x 30 m = 900 m2
