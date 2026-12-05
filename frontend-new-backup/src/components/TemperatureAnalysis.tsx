import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getTemperatureAnalysis } from "../api/client";
import type { TemperatureAnalysisResponse } from "../types/api";
import { BoxPlotChart } from "./BoxPlotChart";

const CLASS_HEX: Record<string, string> = {
  Water: "#2563eb",
  Vegetation: "#16a34a",
  "Built-up": "#dc2626",
  "Bare Soil": "#d97706",
};

function formatTemp(val: number | null): string {
  return val === null ? "Data unavailable" : `${val.toFixed(2)} °C`;
}

export function TemperatureAnalysis() {
  const [data, setData] = useState<TemperatureAnalysisResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getTemperatureAnalysis()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load all-valid-pixel temperature statistics.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const barData =
    data?.classes.map((c) => ({
      class_name: c.class_name,
      mean: c.mean !== null ? Number(c.mean.toFixed(2)) : null,
      median: c.median !== null ? Number(c.median.toFixed(2)) : null,
    })) ?? [];

  return (
    <section id="temperature" className="bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-800 bg-teal-50 border border-teal-200 rounded-full px-3 py-1 mb-3">
              Study-Area-Wide Statistics · All Valid 30 m Pixels
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Temperature Analysis by Land Cover
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1 max-w-3xl">
              Comparison of 2024 Land Surface Temperature (°C) across all valid 30 m pixels in Mysuru.
              These study-area-wide metrics are strictly separate from single-pixel map queries and uniform-cell subsets.
            </p>
          </div>
          {data && (
            <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5">
              Total valid 30 m pixels:{" "}
              <span className="font-bold text-slate-900 tabular-nums">
                {data.total_valid_pixels.toLocaleString()}
              </span>
            </div>
          )}
        </div>

        {loading && (
          <div className="text-sm text-slate-600 py-8">
            Loading class-wise temperature statistics…
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 text-sm font-medium">
            {error}
          </div>
        )}

        {data && (
          <div className="space-y-8">
            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Mean & Median Bar Chart */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-1">
                  Class-Wise Mean LST (°C)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  All valid pixels (n = {data.total_valid_pixels.toLocaleString()})
                </p>
                <div className="h-[310px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={barData}
                      margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="class_name"
                        tick={{ fill: "#334155", fontSize: 12, fontWeight: 600 }}
                      />
                      <YAxis
                        domain={[25, "auto"]}
                        unit=" °C"
                        tick={{ fill: "#64748b", fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(value: number) => [`${value.toFixed(2)} °C`, "Mean LST"]}
                        contentStyle={{
                          borderRadius: "0.5rem",
                          borderColor: "#cbd5e1",
                          fontSize: "0.85rem",
                        }}
                      />
                      <Legend
                        formatter={() => "Mean LST (°C)"}
                        wrapperStyle={{ fontSize: "12px" }}
                      />
                      <Bar dataKey="mean" name="Mean LST (°C)" radius={[6, 6, 0, 0]} maxBarSize={64}>
                        {barData.map((entry) => (
                          <Cell
                            key={entry.class_name}
                            fill={CLASS_HEX[entry.class_name] ?? "#0f766e"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Box Plot */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-1">
                  LST Distribution Box Plot (°C)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Min, Q1, Median, Mean, Q3, and Max across all valid pixels
                </p>
                <BoxPlotChart classes={data.classes} showP5P95={false} />
              </div>
            </div>

            {/* Summary Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  All-Valid-Pixel Temperature Summary (°C)
                </h3>
                <span className="text-xs text-slate-500">
                  Source: /api/analysis/temperature
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/70 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Land Cover</th>
                      <th className="py-3 px-4 font-semibold text-right">Valid Pixels</th>
                      <th className="py-3 px-4 font-semibold text-right">Mean (°C)</th>
                      <th className="py-3 px-4 font-semibold text-right">Median (°C)</th>
                      <th className="py-3 px-4 font-semibold text-right">Q1 (°C)</th>
                      <th className="py-3 px-4 font-semibold text-right">Q3 (°C)</th>
                      <th className="py-3 px-4 font-semibold text-right">Min (°C)</th>
                      <th className="py-3 px-4 font-semibold text-right">Max (°C)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.classes.map((c) => (
                      <tr key={c.class_id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-sm shrink-0"
                              style={{ backgroundColor: CLASS_HEX[c.class_name] ?? "#0f766e" }}
                            />
                            {c.class_name}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                          {c.count.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                          {formatTemp(c.mean)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-800">
                          {formatTemp(c.median)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                          {formatTemp(c.q1)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                          {formatTemp(c.q3)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                          {formatTemp(c.min)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                          {formatTemp(c.max)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
