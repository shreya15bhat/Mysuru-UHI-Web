import { useEffect, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '../components/PageHeader';
import { fetchJson } from '../api/client';
import type { UniformCellStatsRow } from '../types';
import { downloadChartAsPng } from '../utils/export';

interface UniformCsvRow {
  class_name: string;
  pixels: number;
  area_km2: number;
  mean_lst: number;
  sd_lst: number;
  median_lst: number;
  p5_p95: string;
}

interface UniformCellsResponse {
  computed_from_rasters: {
    available: boolean;
    source_label: string;
    purity_threshold: string;
    uniform_share_pct: number;
    total_uniform_cells: number;
    total_valid_cells: number;
    rows: UniformCellStatsRow[];
  };
  csv_reference: {
    source_label: string;
    rows: UniformCsvRow[];
  };
  comparison_note: string;
}

const CLASS_COLOR: Record<string, string> = {
  Water: '#2563EB',
  Vegetation: '#16A34A',
  'Built-up': '#DC2626',
  'Bare Soil': '#D2B48C',
};

interface BoxShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: UniformCellStatsRow;
  background?: { height?: number; y?: number };
}

function BoxPlotShape(props: BoxShapeProps) {
  const { x = 0, width = 0, payload, background } = props;
  if (!payload || !background || !background.height) return null;

  // Map data values [20, 60] onto the plot area height
  const domainMin = 20;
  const domainMax = 60;
  const plotTop = background.y ?? 0;
  const plotHeight = background.height;

  const toY = (val: number) =>
    plotTop + plotHeight - ((val - domainMin) / (domainMax - domainMin)) * plotHeight;

  const cx = x + width / 2;
  const boxW = Math.min(width * 0.55, 64);
  const yMin = toY(payload.min);
  const yMax = toY(payload.max);
  const yQ1 = toY(payload.q1);
  const yQ3 = toY(payload.q3);
  const yMed = toY(payload.median);
  const yMean = toY(payload.mean);
  const fill = CLASS_COLOR[payload.class_name] ?? '#666666';

  return (
    <g>
      {/* Whisker vertical line */}
      <line x1={cx} y1={yMax} x2={cx} y2={yMin} stroke="#000000" strokeWidth={2} />
      {/* Min and Max caps */}
      <line x1={cx - 12} y1={yMax} x2={cx + 12} y2={yMax} stroke="#000000" strokeWidth={2} />
      <line x1={cx - 12} y1={yMin} x2={cx + 12} y2={yMin} stroke="#000000" strokeWidth={2} />
      {/* IQR box (Q1 to Q3) */}
      <rect
        x={cx - boxW / 2}
        y={yQ3}
        width={boxW}
        height={Math.max(yQ1 - yQ3, 2)}
        fill={fill}
        stroke="#000000"
        strokeWidth={2}
      />
      {/* Median horizontal line */}
      <line
        x1={cx - boxW / 2}
        y1={yMed}
        x2={cx + boxW / 2}
        y2={yMed}
        stroke="#000000"
        strokeWidth={3}
      />
      {/* Mean diamond marker */}
      <polygon
        points={`${cx},${yMean - 5} ${cx + 5},${yMean} ${cx},${yMean + 5} ${cx - 5},${yMean}`}
        fill="#ffffff"
        stroke="#000000"
        strokeWidth={2}
      />
    </g>
  );
}

export function UniformCellPage() {
  const [data, setData] = useState<UniformCellsResponse | null>(null);

  useEffect(() => {
    fetchJson<UniformCellsResponse>('/api/uniform-cells').then(setData).catch(() => {});
  }, []);

  const raster = data?.computed_from_rasters;
  const rows = raster?.rows ?? [];
  const csvRows = data?.csv_reference.rows ?? [];

  return (
    <div className="space-y-14">
      <PageHeader
        title="Uniform-Cell Analysis"
        description="30 m LST distribution for sub-pixel uniform cells (purity >= 8/9), kept separate from all-valid-pixel statistics."
      />

      <section className="border-b border-black pb-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[32px] font-bold">Uniform-Cell LST Box Plot</h2>
            <p className="mt-1 text-[16px] font-medium">
              Method: Uniform 30 m cells ({raster?.purity_threshold ?? 'purity >= 8/9'}) —{' '}
              {raster?.source_label ?? 'Computed from rasters'} (only pixels with valid LST:{' '}
              {raster ? `${raster.total_uniform_cells.toLocaleString()} / ${raster.total_valid_cells.toLocaleString()} (${raster.uniform_share_pct}%)` : 'Data not available'}).
              Box = Q1–Q3, thick line = Median, diamond = Mean, whiskers = Min–Max.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() =>
                downloadChartAsPng('uniform-boxplot-chart', 'uniform_cell_lst_boxplot.png')
              }
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black hover:bg-black hover:text-white disabled:opacity-40"
            >
              Download Chart PNG
            </button>
            <a
              href="/api/downloads/figure/Figure_5_7_Uniform_LST.png"
              download="Figure_5_7_Uniform_LST.png"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download Figure_5_7_Uniform_LST.png
            </a>
          </div>
        </div>

        <div id="uniform-boxplot-chart" className="h-[440px] w-full border border-black bg-white p-6">
          {rows.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rows} margin={{ top: 16, right: 24, left: 12, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d4d4d4" />
                <XAxis
                  dataKey="class_name"
                  tick={{ fill: '#000000', fontSize: 16, fontWeight: 600 }}
                  tickFormatter={(val: string) => {
                    const match = rows.find((r) => r.class_name === val);
                    return match ? `${val} (n=${match.sample_count.toLocaleString()})` : val;
                  }}
                />
                <YAxis
                  domain={[20, 60]}
                  unit=" °C"
                  tick={{ fill: '#000000', fontSize: 16, fontWeight: 600 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #000000',
                    color: '#000000',
                    fontSize: '16px',
                  }}
                  formatter={(_val, _name, item) => {
                    const p = item?.payload as UniformCellStatsRow | undefined;
                    if (!p) return ['', ''];
                    return [
                      `Min ${p.min}°C | Q1 ${p.q1}°C | Med ${p.median}°C | Mean ${p.mean}°C | Q3 ${p.q3}°C | Max ${p.max}°C (n=${p.sample_count.toLocaleString()})`,
                      p.class_name,
                    ];
                  }}
                />
                <Bar
                  dataKey="max"
                  background={{ fill: 'transparent' }}
                  shape={<BoxPlotShape />}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-[18px] font-medium">
              Data not available
            </div>
          )}
        </div>
      </section>

      <section className="border-b border-black pb-12">
        <div className="mb-6">
          <h2 className="text-[32px] font-bold">Uniform-Cell Statistics (Computed from Rasters)</h2>
          <p className="mt-1 text-[16px] font-medium">
            Computed from rasters (purity &gt;= 8/9, only pixels with valid LST).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-[18px]">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black px-4 py-4 font-bold">Class</th>
                <th className="border-r border-black px-4 py-4 font-bold">Valid LST Samples</th>
                <th className="border-r border-black px-4 py-4 font-bold">Area (km²)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Mean (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Median (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Q1 (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Q3 (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Min (°C)</th>
                <th className="px-4 py-4 font-bold">Max (°C)</th>
              </tr>
            </thead>
            <tbody>
              {rows.length > 0 ? (
                rows.map((r) => (
                  <tr key={r.class_name} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-4 py-4 font-bold">{r.class_name}</td>
                    <td className="border-r border-black px-4 py-4">{r.sample_count.toLocaleString()}</td>
                    <td className="border-r border-black px-4 py-4">{r.area_km2.toFixed(2)}</td>
                    <td className="border-r border-black px-4 py-4">{r.mean.toFixed(2)}</td>
                    <td className="border-r border-black px-4 py-4">{r.median.toFixed(2)}</td>
                    <td className="border-r border-black px-4 py-4">{r.q1.toFixed(2)}</td>
                    <td className="border-r border-black px-4 py-4">{r.q3.toFixed(2)}</td>
                    <td className="border-r border-black px-4 py-4">{r.min.toFixed(2)}</td>
                    <td className="px-4 py-4">{r.max.toFixed(2)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="px-4 py-4">
                    Data not available
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="mb-6">
          <h2 className="text-[32px] font-bold">Uniform-Cell CSV Reference</h2>
          <p className="mt-1 text-[16px] font-medium">
            Source: {data?.csv_reference.source_label ?? 'Mysuru_V3_Classwise_LST.csv (Uniform cells with valid LST)'}.{' '}
            {data?.comparison_note ?? ''}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-[18px]">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black px-4 py-4 font-bold">Class</th>
                <th className="border-r border-black px-4 py-4 font-bold">Valid LST Pixels (30 m)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Area (km²)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Mean (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">SD (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Median (°C)</th>
                <th className="px-4 py-4 font-bold">P5–P95 (°C)</th>
              </tr>
            </thead>
            <tbody>
              {csvRows.length > 0 ? (
                csvRows.map((r) => (
                  <tr key={r.class_name} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-4 py-4 font-bold">{r.class_name}</td>
                    <td className="border-r border-black px-4 py-4">{r.pixels.toLocaleString()}</td>
                    <td className="border-r border-black px-4 py-4">{r.area_km2.toFixed(1)}</td>
                    <td className="border-r border-black px-4 py-4">{r.mean_lst.toFixed(2)}</td>
                    <td className="border-r border-black px-4 py-4">{r.sd_lst.toFixed(2)}</td>
                    <td className="border-r border-black px-4 py-4">{r.median_lst.toFixed(2)}</td>
                    <td className="px-4 py-4">{r.p5_p95}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-4">
                    Data not available
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
