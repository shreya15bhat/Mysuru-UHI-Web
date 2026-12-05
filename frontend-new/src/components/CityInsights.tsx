import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getTemperatureAnalysis } from "../api/client";
import type { TemperatureAnalysisResponse } from "../types/api";

const CLASS_HEX: Record<string, string> = {
  Water: "#2563eb",
  Vegetation: "#16a34a",
  "Built-up": "#dc2626",
  "Bare Soil": "#d97706",
};

export function CityInsights() {
  const [tempData, setTempData] = useState<TemperatureAnalysisResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getTemperatureAnalysis()
      .then((temp) => {
        if (!cancelled) setTempData(temp);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load temperature by land-cover type.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const classChartData =
    tempData?.classes.map((c) => ({
      name: c.class_name,
      mean: c.mean !== null ? Number(c.mean.toFixed(2)) : 0,
      label: c.mean !== null ? `${c.mean.toFixed(2)} °C` : "Data unavailable",
    })) ?? [];

  return (
    <section className="bg-[#faf5ec] lg:h-full lg:flex lg:flex-col">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 lg:flex-1 lg:flex lg:flex-col min-h-0 gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2f2a24] shrink-0">
          Temperature by Land-Cover Type
        </h1>

        {loading && (
          <p className="text-base font-medium text-[#2f2a24]">
            Loading temperature by land-cover type…
          </p>
        )}

        {error && (
          <div className="border-2 border-[#d8c9ae] rounded-[14px] bg-[#efe5d3] p-4 text-base font-bold text-[#2f2a24]">
            {error}
          </div>
        )}

        {!loading && !error && tempData && (
          <div className="lg:flex-1 lg:flex lg:flex-col min-h-0 gap-4">
            <div className="h-[380px] lg:h-auto lg:flex-1 min-h-0 border-2 border-[#d8c9ae] rounded-[14px] bg-[#efe5d3] p-5">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={classChartData}
                  margin={{ top: 28, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#d8c9ae" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#2f2a24", fontSize: 18, fontWeight: 700 }}
                  />
                  <YAxis
                    domain={[25, "auto"]}
                    unit=" °C"
                    tick={{ fill: "#2f2a24", fontSize: 18 }}
                  />
                  <Tooltip
                    formatter={(val: number) => [`${val.toFixed(2)} °C`, "Average LST"]}
                  />
                  <Bar dataKey="mean" maxBarSize={72}>
                    {classChartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={CLASS_HEX[entry.name] ?? "#2f2a24"}
                      />
                    ))}
                    <LabelList
                      dataKey="label"
                      position="top"
                      fill="#2f2a24"
                      fontSize={18}
                      fontWeight={700}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <p className="text-base font-bold text-[#2f2a24] shrink-0">
              Daytime land surface temperature, not air temperature.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
