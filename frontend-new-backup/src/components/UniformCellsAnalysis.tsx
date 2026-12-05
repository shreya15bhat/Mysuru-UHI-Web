import { useEffect, useState } from "react";
import { getUniformCellsAnalysis } from "../api/client";
import type { UniformCellsResponse } from "../types/api";
import { BoxPlotChart } from "./BoxPlotChart";

function formatTemp(val: number | null): string {
  return val === null ? "Data unavailable" : `${val.toFixed(2)} °C`;
}

export function UniformCellsAnalysis() {
  const [data, setData] = useState<UniformCellsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getUniformCellsAnalysis()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load uniform-cell statistics.");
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
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#2f2a24]">
            Uniform-Cell Analysis (Purity ≥ 8/9)
          </h2>
          <p className="text-base text-[#2f2a24] mt-1 max-w-3xl">
            Temperature distributions restricted to homogeneous 30 m cells with sub-pixel purity ≥ 8/9. Kept separate from all-valid-pixel statistics.
          </p>
        </div>
        {data && (
          <p className="text-base font-bold text-[#2f2a24] tabular-nums">
            Sample count: {data.total_uniform_pixels.toLocaleString()}
          </p>
        )}
      </div>

      {loading && (
        <p className="text-base font-medium text-[#2f2a24]">
          Loading uniform-cell statistics…
        </p>
      )}

      {error && (
        <div className="border-2 border-[#d8c9ae] rounded-[14px] bg-[#efe5d3] p-4 text-base font-bold text-[#2f2a24]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-8">
          <div className="border-2 border-[#d8c9ae] rounded-[14px] p-5 bg-[#efe5d3]">
            <h3 className="text-lg font-black text-[#2f2a24] mb-3">
              Uniform-Cell LST Distribution (°C)
            </h3>
            <BoxPlotChart classes={data.classes} showP5P95={true} />
          </div>

          <div className="overflow-x-auto border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec]">
            <table className="w-full text-left text-base">
              <thead className="bg-[#efe5d3] border-b-2 border-[#d8c9ae]">
                <tr>
                  <th className="py-3 px-3 font-bold">Land Cover</th>
                  <th className="py-3 px-3 font-bold text-right">Count</th>
                  <th className="py-3 px-3 font-bold text-right">Mean</th>
                  <th className="py-3 px-3 font-bold text-right">Median</th>
                  <th className="py-3 px-3 font-bold text-right">Q1</th>
                  <th className="py-3 px-3 font-bold text-right">Q3</th>
                  <th className="py-3 px-3 font-bold text-right">P5</th>
                  <th className="py-3 px-3 font-bold text-right">P95</th>
                  <th className="py-3 px-3 font-bold text-right">Min</th>
                  <th className="py-3 px-3 font-bold text-right">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d8c9ae]">
                {data.classes.map((c) => (
                  <tr key={c.class_id}>
                    <td className="py-3 px-3 font-bold">{c.class_name}</td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {c.count.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-bold">
                      {formatTemp(c.mean)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {formatTemp(c.median)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {formatTemp(c.q1)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {formatTemp(c.q3)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {formatTemp(c.p5)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {formatTemp(c.p95)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {formatTemp(c.min)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {formatTemp(c.max)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
