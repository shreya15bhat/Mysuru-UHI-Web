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
import { getModelEvaluation } from "../api/client";
import type { ModelEvaluationResponse } from "../types/api";

export function ModelEvaluation() {
  const [data, setData] = useState<ModelEvaluationResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getModelEvaluation()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load model evaluation metrics.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const v2ChartData =
    data?.v2_test_results.map((m) => ({
      model: m.model,
      accuracy: m.overall_accuracy_pct,
      macroF1Pct: Number((m.macro_f1 * 100).toFixed(2)),
      kappaPct: Number((m.kappa * 100).toFixed(2)),
    })) ?? [];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-[#2f2a24]">
          Model Evaluation
        </h2>
        <p className="text-base text-[#2f2a24] mt-1 max-w-3xl">
          Independent point-based validation for V3 XGBoost classification, kept separate from V2 polygon-based test comparisons.
        </p>
      </div>

      {loading && (
        <p className="text-base font-medium text-[#2f2a24]">
          Loading model evaluation results…
        </p>
      )}

      {error && (
        <div className="border-2 border-[#d8c9ae] rounded-[14px] bg-[#efe5d3] p-4 text-base font-bold text-[#2f2a24]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-8">
          <div className="border-2 border-[#d8c9ae] rounded-[14px] p-5 space-y-6 bg-[#efe5d3]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#d8c9ae] pb-4">
              <div>
                <p className="text-base font-bold uppercase tracking-wider text-[#2f2a24]">
                  Independent Validation (Point-Based)
                </p>
                <h3 className="text-lg font-black text-[#2f2a24]">
                  {data.v3_validation.label}
                </h3>
              </div>
              <div className="flex flex-wrap gap-6 text-base">
                <div>
                  <span className="text-[#2f2a24] block">Overall Accuracy</span>
                  <span className="font-black tabular-nums text-[#2f2a24]">
                    {data.v3_validation.overall_accuracy_pct}%
                  </span>
                </div>
                <div>
                  <span className="text-[#2f2a24] block">Macro F1</span>
                  <span className="font-black tabular-nums text-[#2f2a24]">
                    {data.v3_validation.macro_f1.toFixed(4)}
                  </span>
                </div>
                <div>
                  <span className="text-[#2f2a24] block">Cohen&apos;s Kappa</span>
                  <span className="font-black tabular-nums text-[#2f2a24]">
                    {data.v3_validation.kappa.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h4 className="text-base font-black text-[#2f2a24] mb-2">
                  4×4 Confusion Matrix (n = {data.v3_validation.total_points})
                </h4>
                <div className="overflow-x-auto border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec]">
                  <table className="w-full text-base text-center">
                    <thead className="bg-[#efe5d3] border-b-2 border-[#d8c9ae]">
                      <tr>
                        <th className="py-2 px-3 text-left font-bold">True \ Mapped</th>
                        {data.v3_validation.classes.map((cname) => (
                          <th key={cname} className="py-2 px-2 font-bold">
                            {cname}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d8c9ae]">
                      {data.v3_validation.confusion_matrix.map((row, rIdx) => (
                        <tr key={data.v3_validation.classes[rIdx]}>
                          <th className="py-2 px-3 text-left font-bold bg-[#efe5d3]">
                            {data.v3_validation.classes[rIdx]}
                          </th>
                          {row.map((val, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-2 px-2 tabular-nums ${
                                rIdx === cIdx ? "font-black bg-[#efe5d3]" : ""
                              }`}
                            >
                              {val}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4 className="text-base font-black text-[#2f2a24] mb-2">
                  Per-Class Metrics
                </h4>
                <div className="overflow-x-auto border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec]">
                  <table className="w-full text-left text-base">
                    <thead className="bg-[#efe5d3] border-b-2 border-[#d8c9ae]">
                      <tr>
                        <th className="py-2 px-3 font-bold">Class</th>
                        <th className="py-2 px-3 font-bold text-right">Precision</th>
                        <th className="py-2 px-3 font-bold text-right">Recall</th>
                        <th className="py-2 px-3 font-bold text-right">F1</th>
                        <th className="py-2 px-3 font-bold text-right">Support</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d8c9ae]">
                      {data.v3_validation.per_class.map((pc) => (
                        <tr key={pc.class_name}>
                          <td className="py-2 px-3 font-bold">{pc.class_name}</td>
                          <td className="py-2 px-3 text-right tabular-nums">
                            {pc.precision.toFixed(4)}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums">
                            {pc.recall.toFixed(4)}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums font-bold">
                            {pc.f1.toFixed(4)}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums">
                            {pc.support}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div className="border-2 border-[#d8c9ae] rounded-[14px] p-5 space-y-5 bg-[#efe5d3]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#d8c9ae] pb-3">
              <div>
                <p className="text-base font-bold uppercase tracking-wider text-[#2f2a24]">
                  Polygon-Based Testing (V2 Comparison)
                </p>
                <h3 className="text-lg font-black text-[#2f2a24]">
                  XGBoost vs. Random Forest (V2)
                </h3>
              </div>
              {data.v3_test_metrics === null && (
                <p className="text-base font-bold text-[#2f2a24]">
                  {data.v3_test_note}
                </p>
              )}
            </div>

            {data.v2_test_results.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                <div className="overflow-x-auto border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec]">
                  <table className="w-full text-left text-base">
                    <thead className="bg-[#efe5d3] border-b-2 border-[#d8c9ae]">
                      <tr>
                        <th className="py-2.5 px-3 font-bold">Model</th>
                        <th className="py-2.5 px-3 font-bold text-right">Accuracy</th>
                        <th className="py-2.5 px-3 font-bold text-right">Kappa</th>
                        <th className="py-2.5 px-3 font-bold text-right">Macro F1</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d8c9ae]">
                      {data.v2_test_results.map((m) => (
                        <tr key={m.model}>
                          <td className="py-2.5 px-3 font-bold">{m.model}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {m.overall_accuracy_pct.toFixed(2)}%
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {m.kappa.toFixed(3)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {m.macro_f1.toFixed(3)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="h-60 w-full bg-[#faf5ec] border-2 border-[#d8c9ae] rounded-[14px] p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={v2ChartData}
                      margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#d8c9ae" />
                      <XAxis
                        dataKey="model"
                        tick={{ fill: "#2f2a24", fontSize: 16, fontWeight: 700 }}
                      />
                      <YAxis
                        domain={[95, 100]}
                        unit="%"
                        tick={{ fill: "#2f2a24", fontSize: 16 }}
                      />
                      <Tooltip formatter={(val: number) => `${val.toFixed(2)}%`} />
                      <Legend wrapperStyle={{ fontSize: "16px" }} />
                      <Bar dataKey="accuracy" name="Accuracy (%)" fill="#2563eb" maxBarSize={44} />
                      <Bar dataKey="macroF1Pct" name="Macro F1 (×100)" fill="#16a34a" maxBarSize={44} />
                      <Bar dataKey="kappaPct" name="Kappa (×100)" fill="#d97706" maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
