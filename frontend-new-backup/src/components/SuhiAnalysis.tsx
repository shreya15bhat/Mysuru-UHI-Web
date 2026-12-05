import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getSuhiAnalysis } from "../api/client";
import type { SuhiAnalysisResponse } from "../types/api";

export function SuhiAnalysis() {
  const [data, setData] = useState<SuhiAnalysisResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSuhiAnalysis()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load Urban vs Rural / SUHI analysis.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const suhiChartData = data
    ? [
        {
          scope: data.cells_scope,
          urban: data.urban_mean_lst,
          rural: data.rural_mean_lst,
        },
        ...(data.high_purity
          ? [
              {
                scope: data.high_purity.cells_scope,
                urban: data.high_purity.urban_mean_lst,
                rural: data.high_purity.rural_mean_lst,
              },
            ]
          : []),
      ]
    : [];

  return (
    <section id="suhi" className="bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="mb-8">
          <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-800 bg-teal-50 border border-teal-200 rounded-full px-3 py-1 mb-3">
            Urban vs Rural Thermal Contrast
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Urban vs Rural / SUHI Analysis
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-1 max-w-3xl">
            Comparison of Urban and Rural mean Land Surface Temperature (°C) in Mysuru (2024),
            including high-purity cell verification, land-cover composition, and rural distance-band profiles.
          </p>
        </div>

        {loading && (
          <div className="text-sm text-slate-600 py-8">
            Loading SUHI analysis…
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 text-sm font-medium">
            {error}
          </div>
        )}

        {data && (
          <div className="space-y-8">
            {/* SUHI Summary & Bar Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Summary Table + Interpretation */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between space-y-5">
                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-3">
                    Surface Urban Heat Island (SUHI) Summary
                  </h3>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Scope</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Urban Mean</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Rural Mean</th>
                          <th className="py-2.5 px-3 font-semibold text-right">SUHI (ΔT)</th>
                          <th className="py-2.5 px-3 font-semibold">Regime</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        <tr>
                          <td className="py-3 px-3 font-semibold text-slate-900">
                            {data.cells_scope}
                            <div className="text-xs font-normal text-slate-500">
                              {data.urban_area_km2} km² urban · {data.rural_area_km2} km² rural
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums font-medium text-slate-800">
                            {data.urban_mean_lst.toFixed(2)} °C
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums font-medium text-slate-800">
                            {data.rural_mean_lst.toFixed(2)} °C
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums font-bold text-sky-700">
                            {data.difference_lst.toFixed(2)} °C
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-block text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200 rounded-full px-2.5 py-0.5">
                              {data.regime}
                            </span>
                          </td>
                        </tr>
                        {data.high_purity && (
                          <tr>
                            <td className="py-3 px-3 font-semibold text-slate-900">
                              {data.high_purity.cells_scope}
                              <div className="text-xs font-normal text-slate-500">
                                {data.high_purity.urban_area_km2} km² urban · {data.high_purity.rural_area_km2} km² rural
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums font-medium text-slate-800">
                              {data.high_purity.urban_mean_lst.toFixed(2)} °C
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums font-medium text-slate-800">
                              {data.high_purity.rural_mean_lst.toFixed(2)} °C
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums font-bold text-sky-700">
                              {data.high_purity.difference_lst.toFixed(2)} °C
                            </td>
                            <td className="py-3 px-3">
                              <span className="inline-block text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200 rounded-full px-2.5 py-0.5">
                                {data.high_purity.regime}
                              </span>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-700 leading-relaxed">
                  <span className="font-semibold text-slate-900">Research Interpretation: </span>
                  Mysuru exhibits a negative daytime Urban–Rural LST difference ({data.difference_lst.toFixed(2)} °C across all cells;{" "}
                  {data.high_purity ? `${data.high_purity.difference_lst.toFixed(2)} °C in high-purity cells` : ""}),
                  characteristic of a <span className="font-semibold">{data.regime}</span>. As shown in the composition table below,
                  surrounding rural zones are dominated by dry Bare Soil with higher mean LST than urban Built-up and vegetated areas.
                </div>
              </div>

              {/* Urban vs Rural Bar Chart */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-1">
                  Urban vs Rural Mean LST (°C)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Comparison across all cells and high-purity cells
                </p>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={suhiChartData}
                      margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="scope"
                        tick={{ fill: "#334155", fontSize: 12, fontWeight: 600 }}
                      />
                      <YAxis
                        domain={[36, 48]}
                        unit=" °C"
                        tick={{ fill: "#64748b", fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: number) => `${val.toFixed(2)} °C`}
                        contentStyle={{
                          borderRadius: "0.5rem",
                          borderColor: "#cbd5e1",
                          fontSize: "0.82rem",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="urban"
                        name="Urban Mean LST (°C)"
                        fill="#0f766e"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={48}
                      />
                      <Bar
                        dataKey="rural"
                        name="Rural Mean LST (°C)"
                        fill="#d97706"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={48}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Composition & Distance Analysis Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {data.composition.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                    <h3 className="text-sm font-bold text-slate-900">
                      Urban &amp; Rural Land-Cover Composition
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50/70 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Zone</th>
                          <th className="py-2.5 px-4 font-semibold">Land Cover</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Cells</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Area (km²)</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Mean LST (°C)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {data.composition.map((row, idx) => (
                          <tr key={`${row.zone}-${row.land_cover}-${idx}`} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-semibold text-slate-900">
                              {row.zone}
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">{row.land_cover}</td>
                            <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                              {row.cells.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                              {row.area_km2.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums font-semibold text-slate-900">
                              {row.mean_lst.toFixed(2)} °C
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {data.rural_distance.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                    <h3 className="text-sm font-bold text-slate-900">
                      Rural Buffer Distance Analysis
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50/70 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Distance</th>
                          <th className="py-2.5 px-4 font-semibold">Land Cover</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Area (km²)</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Mean LST</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Elev. (m)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {data.rural_distance.map((row, idx) => (
                          <tr key={`${row.distance}-${row.land_cover}-${idx}`} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-semibold text-slate-900">
                              {row.distance}
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">{row.land_cover}</td>
                            <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                              {row.area_km2.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums font-semibold text-slate-900">
                              {row.mean_lst.toFixed(2)} °C
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                              {row.mean_elevation_m.toFixed(1)} m
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* SUHI Zones Figure */}
            {data.zones_image_available && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Urban &amp; Rural SUHI Zones Map
                    </h3>
                    <p className="text-xs text-slate-500">
                      Original research output (Mysuru_V3_SUHI_zones.png)
                    </p>
                  </div>
                  <a
                    href={data.zones_image_url}
                    download
                    className="text-xs sm:text-sm font-semibold text-teal-700 hover:underline"
                  >
                    Download Figure (PNG)
                  </a>
                </div>
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                  <img
                    src={data.zones_image_url}
                    alt="Mysuru V3 SUHI Urban and Rural Zones Map"
                    className="w-full max-h-[540px] object-contain mx-auto"
                    loading="lazy"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
