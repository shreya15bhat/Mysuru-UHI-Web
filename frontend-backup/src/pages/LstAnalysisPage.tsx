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
import { PageHeader } from '../components/PageHeader';
import { MapExplorer, type RasterOverlayMeta } from '../components/MapExplorer';
import { fetchJson, fetchMapMeta, sampleMapPixel } from '../api/client';
import { downloadChartAsPng } from '../utils/export';

interface ClasswiseV3Row {
  class_name: string;
  pixels: number;
  area_km2: number;
  mean_lst: number;
  sd_lst: number;
  median_lst: number;
  p5_p95: string;
  min_lst: number | null;
  max_lst: number | null;
}

interface LstApiResponse {
  all_valid_pixels_v3: {
    source_label: string;
    rows: ClasswiseV3Row[];
  };
}

export function LstAnalysisPage() {
  const [overlayMeta, setOverlayMeta] = useState<RasterOverlayMeta | undefined>(undefined);
  const [lstImageUrl, setLstImageUrl] = useState<string>('/api/map/overlay/lst.png');
  const [lstData, setLstData] = useState<LstApiResponse | null>(null);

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

    fetchJson<LstApiResponse>('/api/lst').then(setLstData).catch(() => {});
  }, []);

  const handleTempRangeChange = useCallback((min: number, max: number) => {
    setLstImageUrl(`/api/map/overlay/lst.png?min_temp=${min.toFixed(2)}&max_temp=${max.toFixed(2)}`);
  }, []);

  const rows = lstData?.all_valid_pixels_v3.rows ?? [];
  const totalValidLstPixels = rows.reduce((acc, r) => acc + r.pixels, 0);

  return (
    <div className="space-y-14">
      <PageHeader
        title="LST Analysis"
        description="Landsat 8/9 Land Surface Temperature (°C) map and all-valid-pixel class-wise comparison."
      />

      <section>
        <h2 className="mb-6 text-[32px] font-bold">Temperature Map</h2>
        <MapExplorer
          defaultLayer="lst"
          showTempFilter={true}
          showComparisonModes={true}
          overlayMeta={overlayMeta}
          landCoverImageUrl="/api/map/overlay/landcover.png"
          lstImageUrl={lstImageUrl}
          onTempRangeChange={handleTempRangeChange}
          onMapClickSample={sampleMapPixel}
        />
      </section>

      <section className="space-y-8 border-t border-black pt-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[32px] font-bold">Class-Wise Temperature (All Valid 30 m Pixels)</h2>
            <p className="mt-1 text-[16px] font-medium">
              Method: All valid 30 m pixels with valid LST ({totalValidLstPixels.toLocaleString()} pixels; distinct from uniform-cell analysis).
              Mean/Median/SD/P5–P95 from Mysuru_V3_Classwise_LST.csv; Min/Max computed from V3 rasters.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() =>
                downloadChartAsPng('lst-classwise-chart', 'lst_classwise_all_valid_pixels.png')
              }
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black hover:bg-black hover:text-white disabled:opacity-40"
            >
              Download Chart PNG
            </button>
            <a
              href="/api/downloads/figure/Figure_5_2_LST.png"
              download="Figure_5_2_LST.png"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download Figure_5_2_LST.png
            </a>
            <a
              href="/api/downloads/figure/Figure_5_4_Classwise_LST.png"
              download="Figure_5_4_Classwise_LST.png"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download Figure_5_4_Classwise_LST.png
            </a>
          </div>
        </div>

        <div id="lst-classwise-chart" className="h-[420px] w-full border border-black bg-white p-6">
          {rows.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 16, right: 24, left: 12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d4d4d4" />
                <XAxis
                  dataKey="class_name"
                  tick={{ fill: '#000000', fontSize: 16, fontWeight: 600 }}
                />
                <YAxis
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
                />
                <Legend wrapperStyle={{ fontSize: '16px', fontWeight: 600 }} />
                <Bar dataKey="mean_lst" name="Mean LST (°C)" fill="#2563EB" />
                <Bar dataKey="median_lst" name="Median LST (°C)" fill="#16A34A" />
                <Bar dataKey="min_lst" name="Min LST (°C)" fill="#67A9CF" />
                <Bar dataKey="max_lst" name="Max LST (°C)" fill="#DC2626" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-[18px] font-medium">
              Data not available
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-[18px]">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black px-4 py-4 font-bold">Class</th>
                <th className="border-r border-black px-4 py-4 font-bold">Valid LST Pixels (30 m)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Area (km²)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Mean (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Median (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Min (°C, V3 Raster)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Max (°C, V3 Raster)</th>
                <th className="px-4 py-4 font-bold">P5–P95 (°C)</th>
              </tr>
            </thead>
            <tbody>
              {rows.length > 0 ? (
                rows.map((r) => (
                  <tr key={r.class_name} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-4 py-4 font-bold">{r.class_name}</td>
                    <td className="border-r border-black px-4 py-4">{r.pixels.toLocaleString()}</td>
                    <td className="border-r border-black px-4 py-4">{r.area_km2.toFixed(1)}</td>
                    <td className="border-r border-black px-4 py-4">{r.mean_lst.toFixed(2)}</td>
                    <td className="border-r border-black px-4 py-4">{r.median_lst.toFixed(2)}</td>
                    <td className="border-r border-black px-4 py-4">
                      {r.min_lst !== null ? r.min_lst.toFixed(2) : 'Data not available'}
                    </td>
                    <td className="border-r border-black px-4 py-4">
                      {r.max_lst !== null ? r.max_lst.toFixed(2) : 'Data not available'}
                    </td>
                    <td className="px-4 py-4">{r.p5_p95}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-4 py-4">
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
