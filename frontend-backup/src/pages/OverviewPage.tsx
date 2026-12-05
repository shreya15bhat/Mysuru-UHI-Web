import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GeoJSON, ImageOverlay, MapContainer, TileLayer } from 'react-leaflet';
import { fetchJson, fetchMapMeta, type MapMetaResponse } from '../api/client';
import { DownloadMenu, type DownloadItem } from '../components/DownloadMenu';
import { MethodsPanel } from '../components/MethodsPanel';
import { LandCoverLegend, LstLegend } from '../components/MapExplorer';

const MYSURU_CENTER: [number, number] = [12.18, 76.52];
const DEFAULT_ZOOM = 9;

const WORKFLOW_STEPS = [
  { num: '01', label: 'Cloud Masking' },
  { num: '02', label: 'Spectral Indices' },
  { num: '03', label: 'XGBoost Classification' },
  { num: '04', label: 'LST Estimation' },
  { num: '05', label: 'SUHI Analysis' },
  { num: '06', label: 'Uniform 30 m Cells' },
];

interface OverviewData {
  lst_min_c: number | null;
  lst_max_c: number | null;
  suhi_all_cells_c: number | null;
  suhi_interpretation: string;
}

interface ModelEvalSummary {
  independent_validation: {
    available: boolean;
    accuracy_pct?: number;
  };
}

interface DownloadsList {
  report_figures: string[];
}

export function OverviewPage() {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [valAccuracy, setValAccuracy] = useState<number | null>(null);
  const [mapMeta, setMapMeta] = useState<MapMetaResponse | null>(null);
  const [heroLayer, setHeroLayer] = useState<'landcover' | 'lst'>('landcover');
  const [downloadItems, setDownloadItems] = useState<DownloadItem[]>([]);

  useEffect(() => {
    fetchJson<OverviewData>('/api/overview').then(setOverview).catch(() => {});
    fetchJson<ModelEvalSummary>('/api/model-evaluation')
      .then((me) => {
        if (me.independent_validation.available && me.independent_validation.accuracy_pct !== undefined) {
          setValAccuracy(me.independent_validation.accuracy_pct);
        }
      })
      .catch(() => {});
    fetchMapMeta().then(setMapMeta).catch(() => {});
    fetchJson<DownloadsList>('/api/downloads/list')
      .then((d) => {
        const items: DownloadItem[] = d.report_figures.map((fig) => ({
          label: fig.replace('.png', '').replace(/_/g, ' '),
          href: `/api/downloads/figure/${encodeURIComponent(fig)}`,
          filename: fig,
        }));
        setDownloadItems(items);
      })
      .catch(() => {});
  }, []);

  const suhiDisplay =
    overview?.suhi_all_cells_c !== null && overview?.suhi_all_cells_c !== undefined
      ? `${overview.suhi_all_cells_c} °C`
      : 'Data not available';

  const accuracyDisplay = valAccuracy !== null ? `${valAccuracy.toFixed(1)}%` : 'Data not available';

  const tempRangeDisplay =
    overview?.lst_min_c !== null &&
    overview?.lst_min_c !== undefined &&
    overview?.lst_max_c !== null &&
    overview?.lst_max_c !== undefined
      ? `${overview.lst_min_c.toFixed(1)} – ${overview.lst_max_c.toFixed(1)} °C`
      : 'Data not available';

  return (
    <div className="w-full">
      {/* First Screen: Hero + Interactive Map */}
      <section className="w-full border-b border-black bg-white px-6 py-10 md:px-12 md:py-14 lg:px-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <h1 className="text-[48px] font-bold leading-[1.04] tracking-tight text-black md:text-[56px]">
              Mysuru Urban Heat Island
            </h1>
            <p className="text-[20px] font-medium leading-snug text-black md:text-[22px]">
              Thermal-Optical Remote Sensing for Urban Heat Island (UHI) Identification using XGBoost
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/land-cover"
                className="border border-black bg-black px-7 py-4 text-[18px] font-bold text-white no-underline transition-colors hover:bg-white hover:text-black"
              >
                Explore Interactive Map
              </Link>
              <DownloadMenu items={downloadItems} variant="light" />
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-black bg-white p-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHeroLayer('landcover')}
                  className={`cursor-pointer border border-black px-4 py-2 text-[16px] font-bold transition-colors ${
                    heroLayer === 'landcover'
                      ? 'bg-black text-white'
                      : 'bg-white text-black hover:bg-black hover:text-white'
                  }`}
                >
                  Land Cover
                </button>
                <button
                  type="button"
                  onClick={() => setHeroLayer('lst')}
                  className={`cursor-pointer border border-black px-4 py-2 text-[16px] font-bold transition-colors ${
                    heroLayer === 'lst'
                      ? 'bg-black text-white'
                      : 'bg-white text-black hover:bg-black hover:text-white'
                  }`}
                >
                  LST (°C)
                </button>
              </div>
              <Link
                to="/lst-analysis"
                className="text-[16px] font-bold text-black underline hover:no-underline"
              >
                Open Full LST Explorer →
              </Link>
            </div>

            <div className="h-[420px] w-full border border-black md:h-[480px]">
              <MapContainer center={MYSURU_CENTER} zoom={DEFAULT_ZOOM} className="h-full w-full">
                <TileLayer
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  attribution="Tiles &copy; Esri"
                />
                {heroLayer === 'landcover' && mapMeta?.bounds && (
                  <ImageOverlay
                    url="/api/map/overlay/landcover.png"
                    bounds={mapMeta.bounds}
                    opacity={0.85}
                  />
                )}
                {heroLayer === 'lst' && mapMeta?.bounds && (
                  <ImageOverlay
                    url="/api/map/overlay/lst.png"
                    bounds={mapMeta.bounds}
                    opacity={0.85}
                  />
                )}
                {mapMeta?.boundary_geojson && (
                  <GeoJSON
                    data={mapMeta.boundary_geojson}
                    style={{ color: '#000000', weight: 2, fillOpacity: 0 }}
                  />
                )}
              </MapContainer>
            </div>

            {heroLayer === 'landcover' ? (
              <LandCoverLegend />
            ) : (
              <LstLegend min={mapMeta?.lst_min ?? null} max={mapMeta?.lst_max ?? null} />
            )}
          </div>
        </div>
      </section>

      {/* Black Section: 3 Large Numbers */}
      <section className="w-full bg-black px-6 py-14 text-white md:px-12 md:py-20 lg:px-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-12">
          <div className="border-t-2 border-white pt-6">
            <div className="text-[18px] font-bold uppercase tracking-wide">
              Cool Island Intensity
            </div>
            <div className="mt-3 text-[48px] font-bold leading-none md:text-[60px]">
              {suhiDisplay}
            </div>
            <div className="mt-3 text-[18px] font-medium">
              All valid pixels · Cool Island
            </div>
          </div>

          <div className="border-t-2 border-white pt-6">
            <div className="text-[18px] font-bold uppercase tracking-wide">
              Independent Validation Accuracy
            </div>
            <div className="mt-3 text-[48px] font-bold leading-none md:text-[60px]">
              {accuracyDisplay}
            </div>
            <div className="mt-3 text-[18px] font-medium">200 validation points</div>
          </div>

          <div className="border-t-2 border-white pt-6">
            <div className="text-[18px] font-bold uppercase tracking-wide">
              Temperature Range
            </div>
            <div className="mt-3 text-[48px] font-bold leading-none md:text-[60px]">
              {tempRangeDisplay}
            </div>
            <div className="mt-3 text-[18px] font-medium">All valid pixels</div>
          </div>
        </div>
      </section>

      {/* White Section: Horizontal Workflow Step Line (Vertical on Mobile) */}
      <section className="w-full bg-white px-6 py-14 text-black md:px-12 md:py-20 lg:px-16">
        <h2 className="mb-12 text-[32px] font-bold md:text-[36px]">Analysis Workflow</h2>

        <div className="relative flex flex-col gap-8 md:flex-row md:items-start md:justify-between md:gap-4">
          {/* Horizontal connector line on desktop */}
          <div
            className="hidden md:absolute md:top-7 md:right-8 md:left-8 md:block md:h-[2px] md:bg-black"
            aria-hidden="true"
          />
          {/* Vertical connector line on mobile */}
          <div
            className="absolute top-6 bottom-6 left-7 block w-[2px] bg-black md:hidden"
            aria-hidden="true"
          />

          {WORKFLOW_STEPS.map((step) => (
            <div
              key={step.num}
              className="relative z-10 flex items-center gap-5 md:flex-1 md:flex-col md:items-center md:text-center"
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center border-2 border-black bg-white text-[18px] font-bold text-black">
                {step.num}
              </div>
              <div className="text-[18px] font-bold leading-snug text-black md:mt-2">
                {step.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Closed Methods and Sources Panel */}
      <MethodsPanel
        items={[
          {
            heading: 'Study Area & Imagery',
            detail:
              'Mysuru, Karnataka, India (2024). Sentinel-2 optical imagery and Landsat 8/9 thermal imagery.',
          },
          {
            heading: 'District Boundary',
            detail: 'Derived from the 30 m valid-pixel raster footprint.',
          },
          {
            heading: 'Cool Island Intensity',
            detail:
              'Urban minus Rural mean LST from all valid 30 m cells (-3.26 °C), indicating a Surface Urban Cool Island.',
          },
          {
            heading: 'Independent Validation',
            detail:
              'Accuracy (73.5%) computed from 200 independent validation points with in-memory case normalization.',
          },
        ]}
      />
    </div>
  );
}
