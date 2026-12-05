import os
import sys
import pandas as pd
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.dirname(__file__))
from app.main import app
from app.config import DATA_DIR, SUHI_CSV, V2_MODEL_CSV


def run_tests():
    with TestClient(app) as client:
        # 1. Health
        r = client.get("/api/health")
        assert r.status_code == 200, r.text
        print("HEALTH:", r.json())

        # 2. Map metadata
        r = client.get("/api/map/metadata")
        assert r.status_code == 200, r.text
        meta = r.json()
        print("MAP METADATA:", meta)
        assert meta["crs_sampling"] == "EPSG:32643"
        assert meta["crs_overlay"] == "EPSG:3857"
        assert meta["valid_pixel_count"] == 6895939

        # 3. Boundary
        r = client.get("/api/map/boundary")
        assert r.status_code == 200, r.text
        b = r.json()
        assert b["type"] == "FeatureCollection"
        assert len(b["features"]) == 1
        print("BOUNDARY geometry type:", b["features"][0]["geometry"]["type"])

        # 4. Overlays
        r_lc = client.get("/api/map/overlay/landcover.png")
        assert r_lc.status_code == 200
        assert r_lc.headers["content-type"] == "image/png"
        assert r_lc.content[:8] == b"\x89PNG\r\n\x1a\n"
        print("LANDCOVER OVERLAY bytes:", len(r_lc.content))

        r_lst = client.get("/api/map/overlay/lst.png")
        assert r_lst.status_code == 200
        assert r_lst.headers["content-type"] == "image/png"
        print("LST OVERLAY (full) bytes:", len(r_lst.content))

        r_lst_sub = client.get("/api/map/overlay/lst.png?min_lst=35&max_lst=45")
        assert r_lst_sub.status_code == 200
        print("LST OVERLAY (35-45) bytes:", len(r_lst_sub.content))

        # 5. Pixel sampling (valid point inside Mysuru & out-of-bounds point)
        r_pix = client.get("/api/map/pixel?lat=12.277502&lon=76.643755")
        assert r_pix.status_code == 200
        pix = r_pix.json()
        print("PIXEL IN-BOUNDS:", pix)
        assert pix["ndvi"] == "Data unavailable"
        assert pix["ndbi"] == "Data unavailable"
        assert pix["ndwi"] == "Data unavailable"
        assert isinstance(pix["lst_celsius"], float)
        assert pix["land_cover_class"] in {"Water", "Vegetation", "Built-up", "Bare Soil"}

        r_oob = client.get("/api/map/pixel?lat=0.0&lon=0.0")
        assert r_oob.status_code == 200
        oob = r_oob.json()
        print("PIXEL OUT-OF-BOUNDS:", oob)
        assert oob["lst_celsius"] == "Data unavailable"
        assert oob["land_cover_class"] == "Data unavailable"

        r_csv = client.get("/api/map/pixel/csv?lat=12.277502&lon=76.643755")
        assert r_csv.status_code == 200
        assert "text/csv" in r_csv.headers["content-type"]
        print("PIXEL CSV:\n" + r_csv.text.strip())

        # 6. Temperature Analysis vs District_Classwise_LST.csv
        r_temp = client.get("/api/analysis/temperature")
        assert r_temp.status_code == 200
        temp = r_temp.json()
        assert temp["label"] == "All valid pixels"
        dist_df = pd.read_csv(DATA_DIR / "District_Classwise_LST.csv")
        print("\n--- TEMPERATURE ANALYSIS vs District_Classwise_LST.csv ---")
        for c in temp["classes"]:
            row = dist_df[dist_df["Land Cover"] == c["class_name"]].iloc[0]
            print(
                f"{c['class_name']:10s} | API count={c['count']:7d} mean={c['mean']:.4f} med={c['median']:.4f} min={c['min']:.2f} max={c['max']:.2f}"
                f" || CSV count={int(row['Cells']):7d} mean={row['Mean LST (°C)']:.4f} med={row['Median LST (°C)']:.4f}"
            )
            assert c["count"] == int(row["Cells"])
            assert abs(c["mean"] - float(row["Mean LST (°C)"])) < 0.01
            assert abs(c["median"] - float(row["Median LST (°C)"])) < 0.01

        # 7. Model Evaluation
        r_eval = client.get("/api/analysis/model-evaluation")
        assert r_eval.status_code == 200
        ev = r_eval.json()
        print("\n--- MODEL EVALUATION ---")
        print("V3 Validation:", ev["v3_validation"]["label"],
              "Acc%:", ev["v3_validation"]["overall_accuracy_pct"],
              "MacroF1:", ev["v3_validation"]["macro_f1"],
              "Kappa:", ev["v3_validation"]["kappa"])
        print("Confusion Matrix:", ev["v3_validation"]["confusion_matrix"])
        print("V3 Test Metrics:", ev["v3_test_metrics"], "| Note:", ev["v3_test_note"])
        assert ev["v3_test_metrics"] is None
        v2_df = pd.read_csv(V2_MODEL_CSV)
        assert len(ev["v2_test_results"]) == len(v2_df)
        print("V2 Test Results:", ev["v2_test_results"])

        # 8. SUHI Analysis vs Mysuru_V3_SUHI.csv
        r_suhi = client.get("/api/analysis/suhi")
        assert r_suhi.status_code == 200
        suhi = r_suhi.json()
        print("\n--- SUHI ANALYSIS ---")
        print(suhi)
        assert suhi["cells_scope"] == "All cells"
        assert suhi["regime"] == "Surface Urban Cool Island"

        # 9. Uniform Cells vs Mysuru_V3_Classwise_LST.csv (Uniform cells)
        r_uni = client.get("/api/analysis/uniform-cells")
        assert r_uni.status_code == 200
        uni = r_uni.json()
        cw_df = pd.read_csv(DATA_DIR / "Mysuru_V3_Classwise_LST.csv")
        cw_uni = cw_df[cw_df["Cells"] == "Uniform cells"]
        print("\n--- UNIFORM CELLS (purity >= 8/9) vs Mysuru_V3_Classwise_LST.csv ---")
        for c in uni["classes"]:
            row = cw_uni[cw_uni["Class"] == c["class_name"]].iloc[0]
            print(
                f"{c['class_name']:10s} | API count={c['count']:7d} mean={c['mean']:.2f} med={c['median']:.2f} Q1={c['q1']:.2f} Q3={c['q3']:.2f}"
                f" || CSV count={int(row['Pixels (30 m)']):7d} mean={row['Mean LST (°C)']:.2f} med={row['Median (°C)']:.2f}"
            )

        # 10. Downloads & security
        r_dl = client.get("/api/downloads")
        assert r_dl.status_code == 200
        items = r_dl.json()["items"]
        print(f"\nDOWNLOADS count: {len(items)}")
        for item in items:
            rf = client.get(item["url"])
            assert rf.status_code == 200, f"Failed download: {item['url']}"
        r_trav = client.get("/api/downloads/file/../../backend-new/app/main.py")
        assert r_trav.status_code == 404

        # 11. Methods
        r_m = client.get("/api/methods")
        assert r_m.status_code == 200
        print("METHODS keys:", list(r_m.json().keys()))
        print("\nALL BACKEND TESTS PASSED!")


if __name__ == "__main__":
    run_tests()
