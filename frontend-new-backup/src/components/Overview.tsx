import { useEffect, useState } from "react";
import {
  getLstOverlayUrl,
  getMapMetadata,
  getTemperatureAnalysis,
} from "../api/client";
import type { AppRoute } from "../router";
import type { MapMetadata, TemperatureAnalysisResponse } from "../types/api";
import { LocationFinder } from "./LocationFinder";
import type { ActiveLayer } from "./MapCanvas";

export interface ExploreIntent {
  lat?: number;
  lon?: number;
  name?: string | null;
  accuracy?: number | null;
  layer?: ActiveLayer;
}

interface OverviewProps {
  onNavigate: (route: AppRoute, intent?: ExploreIntent) => void;
}

const CLASS_HEX: Record<string, string> = {
  Water: "#2563eb",
  Vegetation: "#16a34a",
  "Built-up": "#dc2626",
  "Bare Soil": "#d97706",
};

export function Overview({ onNavigate }: OverviewProps) {
  const [metadata, setMetadata] = useState<MapMetadata | null>(null);
  const [tempData, setTempData] = useState<TemperatureAnalysisResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMapMetadata(), getTemperatureAnalysis()])
      .then(([meta, temp]) => {
        if (cancelled) return;
        setMetadata(meta);
        setTempData(temp);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load Mysuru temperature data.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const previewUrl = metadata
    ? getLstOverlayUrl(metadata.lst_min, metadata.lst_max)
    : null;

  const sortedClasses = tempData
    ? [...tempData.classes].sort((a, b) => {
        if (a.mean === null) return 1;
        if (b.mean === null) return -1;
        return a.mean - b.mean;
      })
    : [];

  return (
    <section className="bg-[#faf5ec]">
      <div className="w-full px-4 sm:px-8 lg:px-12 py-10 sm:py-14 space-y-12">
        {/* Large Full-Width Heading */}
        <div className="border-b-2 border-[#d8c9ae] pb-8">
          <h1 className="text-4xl sm:text-6xl lg:text-[78px] xl:text-[90px] font-black tracking-tight text-[#2f2a24] leading-[1.02]">
            Mysuru Urban Heat Explorer
          </h1>
        </div>

        {/* Left Controls & Right Large Temperature Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Half */}
          <div className="lg:col-span-6 space-y-6">
            <h2 className="text-2xl sm:text-3xl font-black text-[#2f2a24]">
              Check Surface Heat at Any Location
            </h2>

            <div className="border-2 border-[#d8c9ae] rounded-[14px] bg-[#efe5d3] p-5">
              <LocationFinder
                metadata={metadata}
                showHeader={false}
                onSelectLocation={(lat, lon, opts) =>
                  onNavigate("/explore", {
                    lat,
                    lon,
                    name: opts.name ?? null,
                    accuracy: opts.accuracy ?? null,
                  })
                }
                extraAction={
                  <a
                    href="/explore"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate("/explore");
                    }}
                    className="inline-block bg-[#faf5ec] text-[#2f2a24] text-base font-black uppercase tracking-wide px-6 py-2.5 rounded-[14px] border-2 border-[#d8c9ae] hover:border-[#b4451f] transition-colors"
                  >
                    Explore Map
                  </a>
                }
              />
            </div>
          </div>

          {/* Right Half: Large Temperature Map Preview */}
          <div className="lg:col-span-6">
            <div className="border-2 border-[#d8c9ae] rounded-[14px] bg-[#efe5d3] p-5 hover:border-[#b4451f] transition-colors">
              <div className="mb-3">
                <span className="text-lg font-black text-[#2f2a24]">
                  2024 Surface Temperature Preview
                </span>
              </div>

              {loading && (
                <div className="h-[380px] sm:h-[460px] flex items-center justify-center border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec] text-base font-medium text-[#2f2a24]">
                  Loading temperature map preview…
                </div>
              )}

              {!loading && error && (
                <div className="h-[380px] sm:h-[460px] flex items-center justify-center border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec] p-4 text-base font-bold text-center text-[#2f2a24]">
                  {error}
                </div>
              )}

              {!loading && previewUrl && metadata && (
                <>
                  <a
                    href="/explore"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate("/explore", { layer: "lst" });
                    }}
                    className="block border-2 border-[#d8c9ae] rounded-[14px] overflow-hidden bg-[#faf5ec] hover:border-[#b4451f] transition-colors"
                  >
                    <img
                      src={previewUrl}
                      alt="Mysuru 2024 daytime land surface temperature map preview"
                      className="w-full h-[380px] sm:h-[460px] object-contain"
                    />
                  </a>
                  <div className="mt-4">
                    <div
                      className="h-5 w-full border border-[#d8c9ae] rounded-[14px]"
                      style={{
                        background:
                          "linear-gradient(90deg, #2563eb 0%, #06b6d4 25%, #facc15 50%, #f97316 75%, #b91c1c 100%)",
                      }}
                    />
                    <div className="flex justify-between text-base font-bold tabular-nums text-[#2f2a24] mt-1.5">
                      <span>{metadata.lst_min.toFixed(1)} °C</span>
                      <span>{metadata.lst_max.toFixed(1)} °C</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width Section: Coolest to Hottest Surfaces */}
        <div className="border-t-2 border-[#d8c9ae] pt-10 space-y-5">
          <h2 className="text-2xl sm:text-3xl font-black text-[#2f2a24]">
            Coolest to Hottest Surfaces
          </h2>

          {loading && (
            <p className="text-base font-medium text-[#2f2a24]">
              Loading surface temperatures…
            </p>
          )}

          {!loading && error && (
            <p className="text-base font-bold text-[#2f2a24]">{error}</p>
          )}

          {!loading && !error && sortedClasses.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {sortedClasses.map((item) => (
                <div
                  key={item.class_id}
                  className="border-2 border-[#d8c9ae] rounded-[14px] bg-[#efe5d3] p-6 hover:border-[#b4451f] transition-colors space-y-2"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-5 h-5 border border-[#d8c9ae] shrink-0"
                      style={{
                        backgroundColor: CLASS_HEX[item.class_name] ?? "#2f2a24",
                      }}
                    />
                    <span className="text-lg font-bold text-[#2f2a24]">
                      {item.class_name}
                    </span>
                  </div>
                  <p className="text-3xl font-black tabular-nums text-[#2f2a24]">
                    {item.mean !== null
                      ? `${item.mean.toFixed(2)} °C`
                      : "Data unavailable"}
                  </p>
                </div>
              ))}
            </div>
          )}

          <p className="text-base font-bold text-[#2f2a24]">
            Average daytime surface temperature, March to May 2024.
          </p>
        </div>
      </div>
    </section>
  );
}
