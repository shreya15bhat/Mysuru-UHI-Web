import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchJson, fetchMapMeta, sampleMapPixel } from '../api/client';
import { DownloadMenu } from '../components/DownloadMenu';
import { MapExplorer, type RasterOverlayMeta } from '../components/MapExplorer';
import { MethodsPanel } from '../components/MethodsPanel';
import type { PixelSample } from '../types';
import { downloadChartAsPng, downloadCsvFromRows } from '../utils/export';

interface LstRow {
  class_name: string;
  mean_lst: number;
  median_lst: number;
  min_lst: number | null;
  max_lst: number | null;
}

interface LstResponse {
  all_valid_pixels_v3: { rows: LstRow[] };
}

interface V2Row {
  model: string;
  overall_accuracy_pct: number;
  kappa: number;
  macro_f1: number;
}

interface ModelEvalResponse {
  v2_comparison: {
    available: boolean;
    rows: V2Row[];
  };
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

export function HomePage() {
  const [overlayMeta, setOverlayMeta] = useState<RasterOverlayMeta | undefined>(undefined);
  const [lstImageUrl, setLstImageUrl] = useState<string>('/api/map/overlay/lst.png');
  const [selectedLocation, setSelectedLocation] = useState<PixelSample | null>(null);
  const [lstRows, setLstRows] = useState<LstRow[]>([]);
  const [evalData, setEvalData] = useState<ModelEvalResponse | null>(null);
  const [showV2, setShowV2] = useState(false);
  const [suhiAll, setSuhiAll] = useState<{
    urban_mean_lst: number;
    rural_mean_lst: number;
    suhi_c: number;
  } | null>(null);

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
      .then(setEvalData)
      .catch(() => {});

    fetchJson<SuhiResponse>('/api/suhi')
      .then((res) => {
        const allRow = res.suhi_summary.rows?.[0];
        if (allRow) setSuhiAll(allRow);
      })
      .catch(() => {});
  }, []);

  const handleTempRangeChange = useCallback((min: number, max: number) => {
    setLstImageUrl(`/api/map/overlay/lst.png?min_temp=${min.toFixed(2)}&max_temp=${max.toFixed(2)}`);
  }, []);

  const handleDownloadSelectedLocation = () => {
    if (!selectedLocation) return;
    downloadCsvFromRows(
      'selected_location.csv',
      ['latitude', 'longitude', 'lst_celsius', 'land_cover', 'ndvi', 'ndbi', 'ndwi', 'is_nodata'],
      [
        [
          selectedLocation.latitude.toFixed(6),
          selectedLocation.longitude.toFixed(6),
          selectedLocation.lst_celsius !== null
            ? selectedLocation.lst_celsius.toFixed(2)
            : 'Data unavailable',
          selectedLocation.land_cover ?? 'Data unavailable',
          selectedLocation.ndvi !== null ? selectedLocation.ndvi : 'Data unavailable',
          selectedLocation.ndbi !== null ? selectedLocation.ndbi : 'Data unavailable',
          selectedLocation.ndwi !== null ? selectedLocation.ndwi : 'Data unavailable',
          String(selectedLocation.is_nodata),
        ],
      ]
    );
  };

  const val = evalData?.independent_validation;
  const v2Rows = evalData?.v2_comparison.rows ?? [];
  const cm = val?.confusion_matrix;
  const maxCmVal = cm ? Math.max(...cm.matrix.flat(), 1) : 1;

  return (
    <div className="w-full">
      {/* 1. Overview */}
      <section
        id="overview"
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

      {/* 2. Interactive Map */}
      <section
        id="map"
        className="w-full border-b border-black bg-white px-6 py-12 md:px-12 md:py-16 lg:px-16"
      >
        <h2 className="mb-6 text-[36px] font-bold text-black md:text-[42px]">Interactive Map</h2>
        <MapExplorer
          defaultLayer="landcover"
          showTempFilter={true}
          showComparisonModes={false}
          overlayMeta={overlayMeta}
          landCoverImageUrl="/api/map/overlay/landcover.png"
          lstImageUrl={lstImageUrl}
          onTempRangeChange={handleTempRangeChange}
          onMapClickSample={sampleMapPixel}
          onLocationSelect={setSelectedLocation}
        />
      </section>

      {/* 3. Temperature Analysis */}
      <section
        id="temperature"
        className="w-full bg-black px-6 py-14 text-white md:px-12 md:py-20 lg:px-16"
      >
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-[36px] font-bold md:text-[42px]">Temperature Analysis</h2>
          <span className="text-[18px] font-bold">All valid pixels</span>
        </div>

        <div id="temperature-chart" className="h-[440px] w-full border border-white bg-white p-6">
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
                  domain={[0, 60]}
                  tick={{ fill: '#000000', fontSize: 16, fontWeight: 600 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #000000',
                    color: '#000000',
                    fontSize: '16px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '16px', fontWeight: 700 }} />
                <Bar dataKey="mean_lst" name="Mean LST (°C)" fill="#2563EB" />
                <Bar dataKey="median_lst" name="Median LST (°C)" fill="#16A34A" />
                <Bar dataKey="min_lst" name="Minimum LST (°C)" fill="#67A9CF" />
                <Bar dataKey="max_lst" name="Maximum LST (°C)" fill="#DC2626" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-[18px] font-medium text-black">
              Data unavailable
            </div>
          )}
        </div>
      </section>

      {/* 4. Model Evaluation */}
      <section
        id="evaluation"
        className="w-full border-b border-black bg-white px-6 py-14 text-black md:px-12 md:py-20 lg:px-16"
      >
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[36px] font-bold md:text-[42px]">Model Evaluation</h2>
            <p className="mt-1 text-[18px] font-bold">V3 independent validation (200 points)</p>
          </div>
          <button
            type="button"
            onClick={() => setShowV2((prev) => !prev)}
            className={`cursor-pointer border border-black px-6 py-3 text-[18px] font-bold transition-colors ${
              showV2
                ? 'bg-black text-white'
                : 'bg-white text-black hover:bg-black hover:text-white'
            }`}
          >
            V2 test results {showV2 ? '▲' : '▼'}
          </button>
        </div>

        {showV2 && (
          <div className="mb-12 border border-black bg-white p-6">
            <h3 className="mb-4 text-[24px] font-bold">V2 Test Results</h3>
            {v2Rows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-black text-left text-[18px]">
                  <thead>
                    <tr className="border-b border-black">
                      <th className="border-r border-black px-5 py-3 font-bold">Model</th>
                      <th className="border-r border-black px-5 py-3 font-bold">Accuracy (%)</th>
                      <th className="border-r border-black px-5 py-3 font-bold">Kappa</th>
                      <th className="px-5 py-3 font-bold">Macro F1</th>
                    </tr>
                  </thead>
                  <tbody>
                    {v2Rows.map((row) => (
                      <tr key={row.model} className="border-b border-black last:border-b-0">
                        <td className="border-r border-black px-5 py-3 font-bold">{row.model}</td>
                        <td className="border-r border-black px-5 py-3">
                          {row.overall_accuracy_pct.toFixed(2)}%
                        </td>
                        <td className="border-r border-black px-5 py-3">{row.kappa.toFixed(3)}</td>
                        <td className="px-5 py-3">{row.macro_f1.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-[18px] font-medium">Data unavailable</p>
            )}
          </div>
        )}

        <div className="mb-12 grid grid-cols-1 gap-8 border-b border-black pb-12 md:grid-cols-3">
          <div>
            <div className="text-[18px] font-bold uppercase">Accuracy</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {val?.available && val.accuracy_pct !== undefined
                ? `${val.accuracy_pct.toFixed(1)}%`
                : 'Data unavailable'}
            </div>
          </div>
          <div>
            <div className="text-[18px] font-bold uppercase">Macro F1</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {val?.available && val.macro_f1 !== undefined
                ? val.macro_f1.toFixed(4)
                : 'Data unavailable'}
            </div>
          </div>
          <div>
            <div className="text-[18px] font-bold uppercase">Kappa</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {val?.available && val.kappa !== undefined
                ? val.kappa.toFixed(4)
                : 'Data unavailable'}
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
                      const valCell = cm.matrix[rIdx][cIdx];
                      const ratio = valCell / maxCmVal;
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
                          {valCell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[18px] font-medium">Data unavailable</p>
        )}
      </section>

      {/* 5. SUHI Analysis */}
      <section
        id="suhi"
        className="w-full bg-black px-6 py-14 text-white md:px-12 md:py-20 lg:px-16"
      >
        <div className="mb-10 flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-[36px] font-bold md:text-[42px]">SUHI Analysis</h2>
          <span className="text-[18px] font-bold">All cells · Cool Island</span>
        </div>

        <div className="mb-12 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="border-t-2 border-white pt-6">
            <div className="text-[18px] font-bold uppercase">Urban</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {suhiAll ? `${suhiAll.urban_mean_lst} °C` : 'Data unavailable'}
            </div>
          </div>
          <div className="border-t-2 border-white pt-6">
            <div className="text-[18px] font-bold uppercase">Rural</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {suhiAll ? `${suhiAll.rural_mean_lst} °C` : 'Data unavailable'}
            </div>
          </div>
          <div className="border-t-2 border-white pt-6">
            <div className="text-[18px] font-bold uppercase">Difference (Cool Island)</div>
            <div className="mt-2 text-[48px] font-bold leading-none md:text-[60px]">
              {suhiAll ? `${suhiAll.suhi_c} °C` : 'Data unavailable'}
            </div>
          </div>
        </div>

        <div className="border border-white bg-white p-2">
          <img
            src="/api/downloads/figure/Mysuru_V3_SUHI_zones.png"
            alt="Mysuru SUHI Zones"
            className="mx-auto max-h-[600px] w-auto object-contain"
          />
        </div>
      </section>

      {/* 6. Downloads */}
      <section
        id="downloads"
        className="w-full border-b border-black bg-white px-6 py-14 text-black md:px-12 md:py-16 lg:px-16"
      >
        <h2 className="mb-8 text-[36px] font-bold md:text-[42px]">Downloads</h2>
        <div className="flex flex-wrap items-center gap-4">
          <DownloadMenu
            label="Evaluation CSVs"
            variant="light"
            items={[
              {
                label: 'V2 Model Comparison CSV',
                href: '/api/downloads/csv/model_comparison_v2.csv',
                filename: 'model_comparison_v2.csv',
              },
              {
                label: 'V3 Validation Points CSV',
                href: '/api/downloads/csv/validation_points_v3%20(1).csv',
                filename: 'validation_points_v3 (1).csv',
              },
            ]}
          />
          <DownloadMenu
            label="SUHI CSVs"
            variant="light"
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
          <button
            type="button"
            onClick={() => downloadChartAsPng('temperature-chart', 'temperature_analysis.png')}
            className="cursor-pointer border border-black bg-white px-6 py-3 text-[18px] font-bold text-black transition-colors hover:bg-black hover:text-white"
          >
            Chart PNG
          </button>
          <button
            type="button"
            disabled={!selectedLocation}
            onClick={handleDownloadSelectedLocation}
            className="cursor-pointer border border-black bg-white px-6 py-3 text-[18px] font-bold text-black transition-colors hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {selectedLocation ? 'Selected Location CSV' : 'Selected Location CSV (Click Map First)'}
          </button>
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
              'Map overlays are reprojected to Web Mercator for display; clicked pixel values are sampled directly from the original 30 m rasters. District boundary is derived from the 30 m valid-pixel footprint.',
          },
          {
            heading: 'Evaluation & SUHI',
            detail:
              'V3 independent validation metrics are computed from 200 validation points. SUHI values reflect all valid urban and rural cells (-3.26 °C, Cool Island).',
          },
        ]}
      />
    </div>
  );
}
