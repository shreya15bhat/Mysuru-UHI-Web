import { useEffect, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { MapExplorer, type RasterOverlayMeta } from '../components/MapExplorer';
import { fetchJson, fetchMapMeta, sampleMapPixel } from '../api/client';

interface LandCoverRow {
  class_code: number;
  class_name: string;
  pixels_30m: number;
  area_km2: number;
  percentage: number;
}

interface LandCoverResponse {
  available: boolean;
  source_label: string;
  total_pixels: number;
  total_area_km2: number;
  rows: LandCoverRow[];
}

export function LandCoverPage() {
  const [overlayMeta, setOverlayMeta] = useState<RasterOverlayMeta | undefined>(undefined);
  const [summary, setSummary] = useState<LandCoverResponse | null>(null);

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

    fetchJson<LandCoverResponse>('/api/landcover').then(setSummary).catch(() => {});
  }, []);

  return (
    <div className="space-y-14">
      <PageHeader
        title="Land Cover"
        description="XGBoost V3 30 m classification into Water, Vegetation, Built-up, and Bare Soil."
      />

      <section>
        <h2 className="mb-6 text-[32px] font-bold">Classification Map</h2>
        <MapExplorer
          defaultLayer="landcover"
          showTempFilter={false}
          showComparisonModes={true}
          overlayMeta={overlayMeta}
          landCoverImageUrl="/api/map/overlay/landcover.png"
          lstImageUrl="/api/map/overlay/lst.png"
          onMapClickSample={sampleMapPixel}
        />
      </section>

      <section className="border-t border-black pt-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[32px] font-bold">Class Area and Percentage (30 m)</h2>
            <p className="mt-1 text-[16px] font-medium">
              Includes all valid land-cover pixels in Mysuru_V3_LandCover_30m.tif (
              {summary?.available ? `${summary.total_pixels.toLocaleString()} pixels, ${summary.total_area_km2.toLocaleString()} km²` : 'Data not available'}
              ; includes pixels without valid LST).
            </p>
          </div>
          <a
            href="/api/downloads/figure/Figure_5_1_LandCover.png"
            download="Figure_5_1_LandCover.png"
            className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
          >
            Download Figure_5_1_LandCover.png
          </a>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-[18px]">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black px-5 py-4 font-bold">Class</th>
                <th className="border-r border-black px-5 py-4 font-bold">30 m Pixels (All Land Cover)</th>
                <th className="border-r border-black px-5 py-4 font-bold">Area (km²)</th>
                <th className="px-5 py-4 font-bold">Share (%)</th>
              </tr>
            </thead>
            <tbody>
              {summary?.available ? (
                summary.rows.map((row) => (
                  <tr key={row.class_name} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-5 py-4 font-bold">{row.class_name}</td>
                    <td className="border-r border-black px-5 py-4">{row.pixels_30m.toLocaleString()}</td>
                    <td className="border-r border-black px-5 py-4">{row.area_km2.toFixed(2)}</td>
                    <td className="px-5 py-4">{row.percentage.toFixed(2)}%</td>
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
    </div>
  );
}
