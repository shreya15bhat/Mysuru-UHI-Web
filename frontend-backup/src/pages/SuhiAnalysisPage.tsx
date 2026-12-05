import { useEffect, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { fetchJson } from '../api/client';

interface SuhiRow {
  cells: string;
  urban_mean_lst: number;
  rural_mean_lst: number;
  suhi_c: number;
  urban_cells: number;
  rural_cells: number;
  urban_area_km2: number;
  rural_area_km2: number;
  interpretation: string;
}

interface CompositionRow {
  zone: string;
  land_cover: string;
  cells: number;
  area_km2: number;
  mean_lst: number;
}

interface DistanceRow {
  distance: string;
  land_cover: string;
  pixels: number;
  area_km2: number;
  mean_lst: number;
  median_lst: number;
  mean_elevation_m: number;
}

interface SuhiApiResponse {
  suhi_summary: {
    available: boolean;
    source_label: string;
    rows: SuhiRow[];
  };
  urban_rural_composition: {
    available: boolean;
    source_label: string;
    rows: CompositionRow[];
  };
  rural_distance_analysis: {
    available: boolean;
    source_label: string;
    rows: DistanceRow[];
  };
}

export function SuhiAnalysisPage() {
  const [data, setData] = useState<SuhiApiResponse | null>(null);

  useEffect(() => {
    fetchJson<SuhiApiResponse>('/api/suhi').then(setData).catch(() => {});
  }, []);

  const suhiRows = data?.suhi_summary.rows ?? [];
  const compRows = data?.urban_rural_composition.rows ?? [];
  const distRows = data?.rural_distance_analysis.rows ?? [];

  return (
    <div className="space-y-14">
      <PageHeader
        title="SUHI Analysis"
        description="Urban-rural Surface Urban Heat Island comparison from Mysuru_V3_SUHI.csv, land-cover composition, and rural buffer distance analysis."
      />

      <section className="border-b border-black pb-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[32px] font-bold">SUHI Summary</h2>
            <p className="mt-1 text-[16px] font-medium">
              Source: {data?.suhi_summary.source_label ?? 'Mysuru_V3_SUHI.csv (only pixels with valid LST)'}. Negative SUHI values indicate a Surface Urban Cool Island.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="/api/downloads/csv/Mysuru_V3_SUHI.csv"
              download="Mysuru_V3_SUHI.csv"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download Mysuru_V3_SUHI.csv
            </a>
            <a
              href="/api/downloads/csv/Urban_Rural_Composition.csv"
              download="Urban_Rural_Composition.csv"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download Urban_Rural_Composition.csv
            </a>
            <a
              href="/api/downloads/csv/Mysuru_V3_Rural_Distance_Analysis.csv"
              download="Mysuru_V3_Rural_Distance_Analysis.csv"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download Mysuru_V3_Rural_Distance_Analysis.csv
            </a>
            <a
              href="/api/downloads/figure/Mysuru_V3_SUHI_zones.png"
              download="Mysuru_V3_SUHI_zones.png"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download Mysuru_V3_SUHI_zones.png
            </a>
            <a
              href="/api/downloads/figure/Figure_5_6_SUHI_Results.png"
              download="Figure_5_6_SUHI_Results.png"
              className="border border-black bg-white px-5 py-3 text-[16px] font-bold text-black no-underline hover:bg-black hover:text-white"
            >
              Download Figure_5_6_SUHI_Results.png
            </a>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-[18px]">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black px-4 py-4 font-bold">Cells</th>
                <th className="border-r border-black px-4 py-4 font-bold">Urban Mean LST (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Rural Mean LST (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">SUHI (°C)</th>
                <th className="border-r border-black px-4 py-4 font-bold">Urban Cells / Area</th>
                <th className="border-r border-black px-4 py-4 font-bold">Rural Cells / Area</th>
                <th className="px-4 py-4 font-bold">Effect</th>
              </tr>
            </thead>
            <tbody>
              {suhiRows.length > 0 ? (
                suhiRows.map((r) => (
                  <tr key={r.cells} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-4 py-4 font-bold">{r.cells}</td>
                    <td className="border-r border-black px-4 py-4">{r.urban_mean_lst}</td>
                    <td className="border-r border-black px-4 py-4">{r.rural_mean_lst}</td>
                    <td className="border-r border-black px-4 py-4 font-bold">{r.suhi_c}</td>
                    <td className="border-r border-black px-4 py-4">
                      {r.urban_cells.toLocaleString()} ({r.urban_area_km2} km²)
                    </td>
                    <td className="border-r border-black px-4 py-4">
                      {r.rural_cells.toLocaleString()} ({r.rural_area_km2} km²)
                    </td>
                    <td className="px-4 py-4 font-bold">{r.interpretation}</td>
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

      <section className="border-b border-black pb-12">
        <div className="mb-6">
          <h2 className="text-[32px] font-bold">Urban and Rural Composition</h2>
          <p className="mt-1 text-[16px] font-medium">
            Source: {data?.urban_rural_composition.source_label ?? 'Urban_Rural_Composition.csv (only pixels with valid LST)'}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-[18px]">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black px-5 py-4 font-bold">Zone</th>
                <th className="border-r border-black px-5 py-4 font-bold">Land Cover</th>
                <th className="border-r border-black px-5 py-4 font-bold">Valid LST Cells</th>
                <th className="border-r border-black px-5 py-4 font-bold">Area (km²)</th>
                <th className="px-5 py-4 font-bold">Mean LST (°C)</th>
              </tr>
            </thead>
            <tbody>
              {compRows.length > 0 ? (
                compRows.map((r, i) => (
                  <tr key={`${r.zone}-${r.land_cover}-${i}`} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-5 py-4 font-bold">{r.zone}</td>
                    <td className="border-r border-black px-5 py-4">{r.land_cover}</td>
                    <td className="border-r border-black px-5 py-4">{r.cells.toLocaleString()}</td>
                    <td className="border-r border-black px-5 py-4">{r.area_km2.toFixed(2)}</td>
                    <td className="px-5 py-4">{r.mean_lst.toFixed(2)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-4">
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
          <h2 className="text-[32px] font-bold">Rural Buffer Distance Analysis</h2>
          <p className="mt-1 text-[16px] font-medium">
            Source: {data?.rural_distance_analysis.source_label ?? 'Mysuru_V3_Rural_Distance_Analysis.csv (only pixels with valid LST)'}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-black text-left text-[18px]">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black px-5 py-4 font-bold">Distance Buffer</th>
                <th className="border-r border-black px-5 py-4 font-bold">Land Cover</th>
                <th className="border-r border-black px-5 py-4 font-bold">Valid LST Pixels</th>
                <th className="border-r border-black px-5 py-4 font-bold">Area (km²)</th>
                <th className="border-r border-black px-5 py-4 font-bold">Mean LST (°C)</th>
                <th className="border-r border-black px-5 py-4 font-bold">Median LST (°C)</th>
                <th className="px-5 py-4 font-bold">Mean Elevation (m)</th>
              </tr>
            </thead>
            <tbody>
              {distRows.length > 0 ? (
                distRows.map((r, i) => (
                  <tr key={`${r.distance}-${r.land_cover}-${i}`} className="border-b border-black last:border-b-0">
                    <td className="border-r border-black px-5 py-4 font-bold">{r.distance}</td>
                    <td className="border-r border-black px-5 py-4">{r.land_cover}</td>
                    <td className="border-r border-black px-5 py-4">{r.pixels.toLocaleString()}</td>
                    <td className="border-r border-black px-5 py-4">{r.area_km2.toFixed(2)}</td>
                    <td className="border-r border-black px-5 py-4">{r.mean_lst.toFixed(2)}</td>
                    <td className="border-r border-black px-5 py-4">{r.median_lst.toFixed(2)}</td>
                    <td className="px-5 py-4">{r.mean_elevation_m.toFixed(2)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-4">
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
