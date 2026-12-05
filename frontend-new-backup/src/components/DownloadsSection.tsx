import { useEffect, useState } from "react";
import { getDownloadsCatalog } from "../api/client";
import type { DownloadItem } from "../types/api";

const EXCLUDED_FILES = new Set([
  "SUHI_Results_Table.csv",
  "reference_points_v1.csv",
  "Mysuru_XGBoost_Classwise_LST_Results.csv",
]);

const GROUP_ORDER = [
  "Temperature data",
  "Land-cover data",
  "Maps and visualizations",
  "Research datasets",
] as const;

type GroupName = (typeof GROUP_ORDER)[number];

const DESCRIPTIONS: Record<string, string> = {
  "District_Classwise_LST.csv":
    "Average and median surface temperatures by land-cover type across Mysuru",
  "Mysuru_V3_Classwise_LST.csv":
    "Surface temperature summary for all cells and uniform cells by land cover",
  "Urban_Rural_Composition.csv":
    "Land-cover area and mean temperature in urban and rural zones",
  "validation_points_v3 (1).csv":
    "200 independent reference points used to verify land-cover accuracy",
  "model_comparison_v2.csv":
    "Model comparison metrics for XGBoost and Random Forest",
  "Mysuru_V3_SUHI.csv":
    "City versus rural surface temperature comparison summary",
  "Mysuru_V3_Rural_Distance_Analysis.csv":
    "Rural surface temperatures at 2–5 km and 5–10 km distance bands",
  "Fig_LST.png": "Daytime land surface temperature map across Mysuru",
  "Fig_LST_Boxplot.png": "Surface temperature distribution by land cover (all cells)",
  "Fig_LST_Boxplot_Uniform.png":
    "Surface temperature distribution by land cover (uniform cells)",
  "Mysuru_V3_LandCover_Map_Final.png": "Estimated land-cover map of Mysuru",
  "Mysuru_V3_Rural_Landcover_Check.png":
    "Rural buffer land-cover verification map",
  "Mysuru_V3_SUHI_zones.png": "Mysuru city and surrounding rural ring zones map",
  "07_report_figures/Figure_5_1_LandCover.png":
    "Report figure: land-cover classification map",
  "07_report_figures/Figure_5_2_LST.png":
    "Report figure: daytime land surface temperature map",
  "07_report_figures/Figure_5_3_Model_Evaluation.png":
    "Report figure: model evaluation summary",
  "07_report_figures/Figure_5_4_Classwise_LST.png":
    "Report figure: temperature by land-cover type",
  "07_report_figures/Figure_5_5_Urban_Rural_Masks.png":
    "Report figure: urban and rural zone masks",
  "07_report_figures/Figure_5_6_SUHI_Results.png":
    "Report figure: city versus rural temperature results",
  "07_report_figures/Figure_5_7_Uniform_LST.png":
    "Report figure: uniform-cell temperature distributions",
};

function getGroup(item: DownloadItem): GroupName {
  if (
    item.id === "District_Classwise_LST.csv" ||
    item.id === "Mysuru_V3_Classwise_LST.csv"
  ) {
    return "Temperature data";
  }
  if (
    item.id === "Urban_Rural_Composition.csv" ||
    item.id === "validation_points_v3 (1).csv"
  ) {
    return "Land-cover data";
  }
  if (item.id.toLowerCase().endsWith(".png")) {
    return "Maps and visualizations";
  }
  return "Research datasets";
}

function getFileName(id: string): string {
  const parts = id.split("/");
  return parts[parts.length - 1];
}

function getFormat(id: string): string {
  const ext = id.split(".").pop();
  return ext ? ext.toUpperCase() : "FILE";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function DownloadsSection() {
  const [items, setItems] = useState<DownloadItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getDownloadsCatalog()
      .then((res) => {
        if (!cancelled) {
          const filtered = (res.items ?? []).filter(
            (i) => !EXCLUDED_FILES.has(getFileName(i.id))
          );
          setItems(filtered);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load downloadable files.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section id="downloads" className="bg-white border-b-2 border-black">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-black">
            Downloads
          </h2>
          <p className="text-base text-neutral-800 mt-1 max-w-3xl">
            Download Mysuru temperature summaries, land-cover tables, maps, and research datasets. To export a single location&apos;s values, click any point on{" "}
            <a href="#explore-map" className="font-bold underline underline-offset-4">
              Explore Map
            </a>
            .
          </p>
        </div>

        {loading && (
          <p className="text-base font-medium text-neutral-700">
            Loading available files…
          </p>
        )}

        {error && (
          <div className="border-2 border-black bg-neutral-100 p-4 text-base font-bold text-black">
            {error}
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <p className="text-base text-neutral-700">No downloadable files found.</p>
        )}

        {!loading && !error && items.length > 0 && (
          <div className="space-y-10">
            {GROUP_ORDER.map((groupName) => {
              const groupItems = items.filter((i) => getGroup(i) === groupName);
              if (groupItems.length === 0) return null;

              return (
                <div key={groupName}>
                  <h3 className="text-xl font-black text-black mb-3">
                    {groupName}
                  </h3>
                  <ul className="divide-y-2 divide-black border-t-2 border-b-2 border-black">
                    {groupItems.map((item) => {
                      const fileName = getFileName(item.id);
                      const description =
                        DESCRIPTIONS[item.id] ?? item.label;
                      const format = getFormat(item.id);

                      return (
                        <li
                          key={item.id}
                          className="py-3.5 flex flex-wrap items-center justify-between gap-4 text-base"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-black break-words">
                              {fileName}
                            </p>
                            <p className="text-neutral-700">{description}</p>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <span className="font-bold text-neutral-800 tabular-nums">
                              {format} · {formatBytes(item.size_bytes)}
                            </span>
                            <a
                              href={item.url}
                              download
                              className="bg-black text-white font-bold px-4 py-2 border-2 border-black hover:bg-white hover:text-black transition-colors"
                            >
                              Download
                            </a>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
