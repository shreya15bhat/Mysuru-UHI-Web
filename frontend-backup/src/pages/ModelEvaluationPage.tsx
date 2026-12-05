import { useEffect, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { fetchJson } from '../api/client';

const CLASSES = ['Water', 'Vegetation', 'Built-up', 'Bare Soil'] as const;

interface V2Row {
  model: string;
  overall_accuracy_pct: number;
  kappa: number;
  macro_f1: number;
}

interface ModelEvalResponse {
  v2_comparison: {
    available: boolean;
    source_label: string;
    rows: V2Row[];
  };
  v3_test_metrics: {
    available: boolean;
    status: string;
  };
  independent_validation: {
    available: boolean;
    source_label: string;
    sample_count?: number;
    accuracy_pct?: number;
    macro_f1?: number;
    kappa?: number;
    confusion_matrix?: {
      labels: string[];
      matrix: number[][];
    };
  };
}

export function ModelEvaluationPage() {
  const [data, setData] = useState<ModelEvalResponse | null>(null);

  useEffect(() => {
    fetchJson<ModelEvalResponse>('/api/model-evaluation').then(setData).catch(() => {});
  }, []);

  const v2Rows = data?.v2_comparison.rows ?? [];
  const val = data?.independent_validation;

  return (
    <div className="space-y-14">
      <PageHeader
        title="Model Evaluation"
        description="V2 test metrics, V3 test metrics, and independent 200-point validation results kept strictly separate."
      />

      <section className="border-b border-black pb-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[32px] font-bold">V2 Test Metrics</h2>
            <p className="mt-1 text-[16px] font-medium">Source: model_comparison_v2.csv</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="/api/downloads/csv/model_comparison_v2.csv"
              download="model_comparison_v2.csv"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download V2 Metrics CSV
            </a>
            <a
              href="/api/downloads/figure/Figure_5_3_Model_Evaluation.png"
              download="Figure_5_3_Model_Evaluation.png"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download Figure_5_3_Model_Evaluation.png
            </a>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-[18px]">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black px-5 py-4 font-bold">Model</th>
                <th className="border-r border-black px-5 py-4 font-bold">Overall Accuracy (%)</th>
                <th className="border-r border-black px-5 py-4 font-bold">Cohen&apos;s Kappa</th>
                <th className="px-5 py-4 font-bold">Macro F1</th>
              </tr>
            </thead>
            <tbody>
              {v2Rows.length > 0 ? (
                v2Rows.map((row) => (
                  <tr key={row.model} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-5 py-4 font-bold">{row.model}</td>
                    <td className="border-r border-black px-5 py-4">
                      {row.overall_accuracy_pct.toFixed(2)}%
                    </td>
                    <td className="border-r border-black px-5 py-4">{row.kappa.toFixed(3)}</td>
                    <td className="px-5 py-4">{row.macro_f1.toFixed(3)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="px-5 py-4">
                    Data not available
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="border-b border-black pb-12">
        <h2 className="mb-6 text-[32px] font-bold">V3 Test Metrics</h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-[18px]">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black px-5 py-4 font-bold">Model</th>
                <th className="border-r border-black px-5 py-4 font-bold">Overall Accuracy (%)</th>
                <th className="border-r border-black px-5 py-4 font-bold">Cohen&apos;s Kappa</th>
                <th className="px-5 py-4 font-bold">Macro F1</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border-r border-black px-5 py-4 font-bold">XGBoost V3</td>
                <td className="border-r border-black px-5 py-4">Data not available</td>
                <td className="border-r border-black px-5 py-4">Data not available</td>
                <td className="px-5 py-4">Data not available</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[32px] font-bold">Independent Validation</h2>
            <p className="mt-1 text-[16px] font-medium">
              {val?.source_label ?? 'Computed from 200 validation points'} (validation_points_v3 (1).csv)
            </p>
          </div>
          <a
            href="/api/downloads/csv/validation_points_v3%20(1).csv"
            download="validation_points_v3 (1).csv"
            className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
          >
            Download Independent Validation CSV
          </a>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="border border-black p-6">
            <div className="text-[16px] font-bold">Overall Accuracy</div>
            <div className="mt-2 text-[24px] font-bold">
              {val?.available && val.accuracy_pct !== undefined
                ? `${val.accuracy_pct.toFixed(2)}%`
                : 'Data not available'}
            </div>
          </div>
          <div className="border border-black p-6">
            <div className="text-[16px] font-bold">Macro F1-Score</div>
            <div className="mt-2 text-[24px] font-bold">
              {val?.available && val.macro_f1 !== undefined
                ? val.macro_f1.toFixed(4)
                : 'Data not available'}
            </div>
          </div>
          <div className="border border-black p-6">
            <div className="text-[16px] font-bold">Cohen&apos;s Kappa</div>
            <div className="mt-2 text-[24px] font-bold">
              {val?.available && val.kappa !== undefined
                ? val.kappa.toFixed(4)
                : 'Data not available'}
            </div>
          </div>
        </div>

        <div>
          <h3 className="mb-4 text-[24px] font-bold">
            Confusion Matrix (Rows: True, Columns: Mapped)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-black text-left text-[18px]">
              <thead>
                <tr className="border-b border-black">
                  <th className="border-r border-black px-5 py-4 font-bold">True \ Mapped</th>
                  {(val?.confusion_matrix?.labels ?? CLASSES).map((cls) => (
                    <th
                      key={cls}
                      className="border-r border-black px-5 py-4 font-bold last:border-r-0"
                    >
                      {cls}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(val?.confusion_matrix?.labels ?? CLASSES).map((trueCls, rIdx) => (
                  <tr key={trueCls} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-5 py-4 font-bold">{trueCls}</td>
                    {(val?.confusion_matrix?.labels ?? CLASSES).map((mappedCls, cIdx) => (
                      <td
                        key={mappedCls}
                        className="border-r border-black px-5 py-4 last:border-r-0"
                      >
                        {val?.confusion_matrix
                          ? val.confusion_matrix.matrix[rIdx][cIdx]
                          : 'Data not available'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
