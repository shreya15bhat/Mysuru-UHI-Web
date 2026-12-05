import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchJson, fetchMapMeta, sampleMapPixel } from '../api/client';
import { DownloadMenu, type DownloadItem } from '../components/DownloadMenu';
import { MapExplorer, type RasterOverlayMeta } from '../components/MapExplorer';
import { MethodsPanel } from '../components/MethodsPanel';
import type { UniformCellStatsRow } from '../types';
import { downloadChartAsPng } from '../utils/export';

const CLASS_COLORS: Record<string, string> = {
  Water: '#2563EB',
  Vegetation: '#16A34A',
  'Built-up': '#DC2626',
  'Bare Soil': '#D2B48C',
};

interface LstRow {
  class_name: string;
  mean_lst: number;
}

interface LstResponse {
  all_valid_pixels_v3: { rows: LstRow[] };
}

interface ModelEvalResponse {
  independent_validation: {
    available: boolean;
    accuracy_pct?: number;
    macro_f1?: number;
    kappa?: number;
    confusion_matrix?: {
      labels: string[];
      matrix: number[][];
    };
  };
}

interface SuhiResponse {
  suhi_summary: {
    available: boolean;
    rows: {
      cells: string;
      urban_mean_lst: number;
      rural_mean_lst: number;
      suhi_c: number;
    }[];
  };
}

interface UniformResponse {
  computed_from_rasters: {
    available: boolean;
    rows: UniformCellStatsRow[];
  };
}

interface DownloadsList {
  report_figures: string[];
  root_figures: string[];
}

interface BoxShapeProps {
  x?: number;
  width?: number;
  payload?: UniformCellStatsRow;
  background?: { height?: number; y?: number };
}

function BoxPlotShape(props: BoxShapeProps) {
  const { x = 0, width = 0, payload, background } = props;
  if (!payload || !background || !background.height) return null;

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
  const fill = CLASS_COLORS[payload.class_name] ?? '#666666';

  return (
    <g>
      <line x1={cx} y1={yMax} x2={cx} y2={yMin} stroke="#000000" strokeWidth={2} />
      <line x1={cx - 12} y1={yMax} x2={cx + 12} y2={yMax} stroke="#000000" strokeWidth={2} />
      <line x1={cx - 12} y1={yMin} x2={cx + 12} y2={yMin} stroke="#000000" strokeWidth={2} />
      <rect
        x={cx - boxW / 2}
        y={yQ3}
        width={boxW}
        height={Math.max(yQ1 - yQ3, 2)}
        fill={fill}
        stroke="#000000"
        strokeWidth={2}
      />
      <line
        x1={cx - boxW / 2}
        y1={yMed}
        x2={cx + boxW / 2}
        y2={yMed}
        stroke="#000000"
        strokeWidth={3}
      />
      <polygon
        points={`${cx},${yMean - 5} ${cx + 5},${yMean} ${cx},${yMean + 5} ${cx - 5},${yMean}`}
        fill="#ffffff"
        stroke="#000000"
        strokeWidth={2}
      />
    </g>
  );
}

export function HomePage() {
  const [overlayMeta, setOverlayMeta] = useState<RasterOverlayMeta | undefined>(undefined);
  const [lstImageUrl, setLstImageUrl] = useState<string>('/api/map/overlay/lst.png');
  const [lstRows, setLstRows] = useState<LstRow[]>([]);
  const [valData, setValData] = useState<ModelEvalResponse['independent_validation'] | null>(null);
  const [suhiAll, setSuhiAll] = useState<{
    urban_mean_lst: number;
    rural_mean_lst: number;
    suhi_c: number;
  } | null>(null);
  const [uniformRows, setUniformRows] = useState<UniformCellStatsRow[]>([]);
  const [figureItems, setFigureItems] = useState<DownloadItem[]>([]);

  useEffect(() => {
    fetchMapMeta()
      .then((m) =>
        setOverlayMeta({
          bounds: m.bounds,
          lstMin: m.lst_min,
          lstMax: m.lst_max,
          boundaryGeoJson: m.boundary_geojson,
        })
      )
      .catch(() => {});

    fetchJson<LstResponse>('/api/lst')
      .then((res) => setLstRows(res.all_valid_pixels_v3.rows ?? []))
      .catch(() => {});

    fetchJson<ModelEvalResponse>('/api/model-evaluation')
      .then((res) => setValData(res.independent_validation))
      .catch(() => {});

    fetchJson<SuhiResponse>('/api/suhi')
      .then((res) => {
        const allRow = res.suhi_summary.rows?.[0];
        if (allRow) setSuhiAll(allRow);
      })
      .catch(() => {});

    fetchJson<UniformResponse>('/api/uniform-cells')
      .then((res) => setUniformRows(res.computed_from_rasters.rows ?? []))
      .catch(() => {});

    fetchJson<DownloadsList>('/api/downloads/list')
      .then((d) => {
        const allFigs = [...(d.report_figures ?? []), ...(d.root_figures ?? [])];
        setFigureItems(
          allFigs.map((f) => ({
            label: f.replace('.png', '').replace(/_/g, ' '),
            href: `/api/downloads/figure/${encodeURIComponent(f)}`,
            filename: f,
          }))
        );
      })
      .catch(() => {});
  }, []);

  const handleTempRangeChange = useCallback((min: number, max: number) => {
    setLstImageUrl(`/api/map/overlay/lst.png?min_temp=${min.toFixed(2)}&max_temp=${max.toFixed(2)}`);
  }, []);

  const cm = valData?.confusion_matrix;
  const maxCmVal = cm ? Math.max(...cm.matrix.flat(), 1) : 1;

  return (
    <div className="w-full">
      {/* 1. Hero */}
      <section
        id="hero"
        className="w-full border-b border-black bg-white px-6 py-16 md:px-12 md:py-24 lg:px-16"
      >
        <div className="max-w-5xl space-y-6">
          <h1 className="text-[48px] font-bold leading-[1.05] tracking-tight text-black md:text-[64px]">
            Mysuru Urban Heat Island
          </h1>
          <p className="text-[20px] font-medium leading-snug text-black md:text-[24px]">
            Thermal-Optical Remote Sensing for Urban Heat Island (UHI) Identification using XGBoost
          </p>
          <div className="pt-2">
            <a
              href="#map"
              className="inline-block border border-black bg-black px-8 py-4 text-[18px] font-bold text-white no-underline transition-colors hover:bg-white hover:text-black"
            >
              Explore Map
            </a>
          </div>
        </div>
      </section>

      {/* 2. Map */}
      <section
        id="map"
        className="w-full border-b border-black bg-white px-6 py-14 md:px-12 md:py-16 lg:px-16"
      >
        <h2 className="mb-8 text-[36px] font-bold text-black md:text-[42px]">Interactive Map</h2>
        <MapExplorer
          defaultLayer="landcover"
          showTempFilter={true}
          showComparisonModes={true}
          overlayMeta={overlayMeta}
          landCoverImageUrl="/api/map/overlay/landcover.png"
          lstImageUrl={lstImageUrl}
          onTempRangeChange={handleTempRangeChange}
          onMapClickSample={sampleMapPixel}
        />
      </section>

      {/* 3. Temperature */}
      <section
        id="temperature"
        className="w-full bg-black px-6 py-14 text-white md:px-12 md:py-20 lg:px-16"
      >
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-[36px] font-bold md:text-[42px]">Mean Land Surface Temperature</h2>
          <span className="text-[18px] font-medium">All valid pixels</span>
        </div>

        <div id="temperature-chart" className="h-[420px] w-full border border-white bg-white p-6">
          {lstRows.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lstRows} margin={{ top: 16, right: 24, left: 12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d4d4d4" />
                <XAxis
                  dataKey="class_name"
                  tick={{ fill: '#000000', fontSize: 18, fontWeight: 700 }}
                />
                <YAxis
                  unit=" °C"
                  domain={[0, 50]}
                  tick={{ fill: '#000000', fontSize: 16, fontWeight: 600 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #000000',
                    color: '#000000',
                    fontSize: '16px',
                  }}
                  formatter={(v) => [`${Number(v).toFixed(2)} °C`, 'Mean LST']}
                />
                <Bar dataKey="mean_lst" name="Mean LST (°C)">
                  {lstRows.map((entry) => (
                    <Cell
                      key={entry.class_name}
                      fill={CLASS_COLORS[entry.class_name] ?? '#000000'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-[18px] font-medium text-black">
              Data not available
            </div>
          )}
        </div>
      </section>

      {/* 4. Accuracy */}
      <section
        id="accuracy"
        className="w-full border-b border-black bg-white px-6 py-14 text-black md:px-12 md:py-20 lg:px-16"
      >
        <div className="mb-10 flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-[36px] font-bold md:text-[42px]">Accuracy</h2>
          <span className="text-[18px] font-bold">V3 validation, 200 points</span>
        </div>

        <div className="mb-12 grid grid-cols-1 gap-8 border-b border-black pb-12 md:grid-cols-3">
          <div>
            <div className="text-[18px] font-bold uppercase">Accuracy</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {valData?.available && valData.accuracy_pct !== undefined
                ? `${valData.accuracy_pct.toFixed(1)}%`
                : 'Data not available'}
            </div>
          </div>
          <div>
            <div className="text-[18px] font-bold uppercase">Macro F1</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {valData?.available && valData.macro_f1 !== undefined
                ? valData.macro_f1.toFixed(4)
                : 'Data not available'}
            </div>
          </div>
          <div>
            <div className="text-[18px] font-bold uppercase">Kappa</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {valData?.available && valData.kappa !== undefined
                ? valData.kappa.toFixed(4)
                : 'Data not available'}
            </div>
          </div>
        </div>

        <h3 className="mb-4 text-[24px] font-bold">Confusion Matrix (True vs Mapped)</h3>
        {cm ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-black text-left text-[18px]">
              <thead>
                <tr className="border-b border-black">
                  <th className="border-r border-black px-5 py-4 font-bold">True \ Mapped</th>
                  {cm.labels.map((lbl) => (
                    <th
                      key={lbl}
                      className="border-r border-black px-5 py-4 font-bold last:border-r-0"
                    >
                      {lbl}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cm.labels.map((trueLbl, rIdx) => (
                  <tr key={trueLbl} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-5 py-4 font-bold">{trueLbl}</td>
                    {cm.labels.map((mappedLbl, cIdx) => {
                      const val = cm.matrix[rIdx][cIdx];
                      const ratio = val / maxCmVal;
                      const gray = Math.round(255 - ratio * 220);
                      const textColor = ratio > 0.5 ? '#ffffff' : '#000000';
                      return (
                        <td
                          key={mappedLbl}
                          className="border-r border-black px-5 py-4 font-bold last:border-r-0"
                          style={{
                            backgroundColor: `rgb(${gray}, ${gray}, ${gray})`,
                            color: textColor,
                          }}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[18px] font-medium">Data not available</p>
        )}
      </section>

      {/* 5. Urban vs Rural */}
      <section
        id="urban-rural"
        className="w-full bg-black px-6 py-14 text-white md:px-12 md:py-20 lg:px-16"
      >
        <div className="mb-10 flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-[36px] font-bold md:text-[42px]">Urban vs Rural</h2>
          <span className="text-[18px] font-medium">All cells · Cool Island</span>
        </div>

        <div className="mb-12 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="border-t-2 border-white pt-6">
            <div className="text-[18px] font-bold uppercase">Urban Temperature</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {suhiAll ? `${suhiAll.urban_mean_lst} °C` : 'Data not available'}
            </div>
          </div>
          <div className="border-t-2 border-white pt-6">
            <div className="text-[18px] font-bold uppercase">Rural Temperature</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {suhiAll ? `${suhiAll.rural_mean_lst} °C` : 'Data not available'}
            </div>
          </div>
          <div className="border-t-2 border-white pt-6">
            <div className="text-[18px] font-bold uppercase">Difference (Cool Island)</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {suhiAll ? `${suhiAll.suhi_c} °C` : 'Data not available'}
            </div>
          </div>
        </div>

        <div className="border border-white bg-white p-2">
          <img
            src="/api/downloads/figure/Mysuru_V3_SUHI_zones.png"
            alt="Mysuru Urban and Rural SUHI Zones"
            className="mx-auto max-h-[600px] w-auto object-contain"
          />
        </div>
      </section>

      {/* 6. Uniform Cells */}
      <section
        id="uniform-cells"
        className="w-full border-b border-black bg-white px-6 py-14 text-black md:px-12 md:py-20 lg:px-16"
      >
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-[36px] font-bold md:text-[42px]">Uniform Cells</h2>
          <span className="text-[18px] font-medium">Uniform cells</span>
        </div>

        <div id="uniform-boxplot-chart" className="h-[440px] w-full border border-black bg-white p-6">
          {uniformRows.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={uniformRows}
                margin={{ top: 16, right: 24, left: 12, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#d4d4d4" />
                <XAxis
                  dataKey="class_name"
                  tick={{ fill: '#000000', fontSize: 16, fontWeight: 700 }}
                  tickFormatter={(val: string) => {
                    const match = uniformRows.find((r) => r.class_name === val);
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

      {/* 7. Downloads */}
      <section
        id="downloads"
        className="w-full bg-black px-6 py-14 text-white md:px-12 md:py-16 lg:px-16"
      >
        <h2 className="mb-8 text-[36px] font-bold md:text-[42px]">Downloads</h2>
        <div className="flex flex-wrap gap-4">
          <DownloadMenu
            label="Evaluation"
            variant="dark"
            items={[
              {
                label: 'V2 Model Comparison CSV',
                href: '/api/downloads/csv/model_comparison_v2.csv',
                filename: 'model_comparison_v2.csv',
              },
              {
                label: 'V3 Validation Points CSV (200 points)',
                href: '/api/downloads/csv/validation_points_v3%20(1).csv',
                filename: 'validation_points_v3 (1).csv',
              },
            ]}
          />
          <DownloadMenu
            label="SUHI"
            variant="dark"
            items={[
              {
                label: 'SUHI Summary CSV',
                href: '/api/downloads/csv/Mysuru_V3_SUHI.csv',
                filename: 'Mysuru_V3_SUHI.csv',
              },
              {
                label: 'Urban-Rural Composition CSV',
                href: '/api/downloads/csv/Urban_Rural_Composition.csv',
                filename: 'Urban_Rural_Composition.csv',
              },
              {
                label: 'Rural Distance Analysis CSV',
                href: '/api/downloads/csv/Mysuru_V3_Rural_Distance_Analysis.csv',
                filename: 'Mysuru_V3_Rural_Distance_Analysis.csv',
              },
            ]}
          />
          <DownloadMenu
            label="Charts"
            variant="dark"
            items={[
              {
                label: 'Mean LST Bar Chart (PNG)',
                onClick: () => downloadChartAsPng('temperature-chart', 'mean_lst_by_class.png'),
              },
              {
                label: 'Uniform-Cell Box Plot (PNG)',
                onClick: () =>
                  downloadChartAsPng('uniform-boxplot-chart', 'uniform_cell_boxplot.png'),
              },
            ]}
          />
          <DownloadMenu label="Figures" variant="dark" items={figureItems} />
        </div>
      </section>

      {/* Closed Methods Panel */}
      <MethodsPanel
        title="Methods"
        items={[
          {
            heading: 'Data Sources',
            detail:
              'Sentinel-2 optical imagery and Landsat 8/9 thermal imagery for Mysuru, Karnataka, India (2024).',
          },
          {
            heading: 'Classification & LST',
            detail:
              'Cloud-masked optical predictors classified with XGBoost at 30 m into Water, Vegetation, Built-up, and Bare Soil; Land Surface Temperature derived in °C.',
          },
          {
            heading: 'Map Overlays & Sampling',
            detail:
              'Overlays are reprojected to Web Mercator for display; clicked pixel values are sampled from the original 30 m rasters. Mysuru boundary is derived from the 30 m valid-pixel footprint.',
          },
          {
            heading: 'Validation & Uniform Cells',
            detail:
              'Accuracy metrics are computed from 200 independent validation points. Uniform-cell box plots are computed from 30 m pixels with sub-pixel purity >= 8/9.',
          },
        ]}
      />
    </div>
  );
}
