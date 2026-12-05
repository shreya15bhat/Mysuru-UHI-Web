import { useState, useEffect, useCallback } from 'react';
import {
  MapContainer,
  TileLayer,
  ImageOverlay,
  GeoJSON,
  Marker,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import type { PixelSample } from '../types';
import { downloadCsvFromRows } from '../utils/export';

const MYSURU_CENTER: [number, number] = [12.15, 76.52];
const DEFAULT_ZOOM = 10;

// Clean square black marker icon (no external PNG asset issues in Vite)
const SQUARE_MARKER_ICON = L.divIcon({
  className: '',
  html: '<div style="width:14px;height:14px;background:#000000;border:2px solid #ffffff;"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

export type ActiveLayer = 'landcover' | 'lst' | 'satellite';
export type ViewMode = 'single' | 'side-by-side' | 'swipe';

export interface RasterOverlayMeta {
  bounds: [[number, number], [number, number]] | null;
  lstMin: number | null;
  lstMax: number | null;
  boundaryGeoJson: GeoJSON.GeoJsonObject | null;
}

interface MapExplorerProps {
  defaultLayer?: ActiveLayer;
  showTempFilter?: boolean;
  showComparisonModes?: boolean;
  overlayMeta?: RasterOverlayMeta;
  landCoverImageUrl?: string | null;
  lstImageUrl?: string | null;
  onTempRangeChange?: (min: number, max: number) => void;
  onMapClickSample?: (lat: number, lng: number) => Promise<PixelSample | null>;
  onLocationSelect?: (sample: PixelSample | null) => void;
}

function MapClickHandler({
  onClick,
}: {
  onClick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function SyncedMapController({
  center,
  zoom,
  onMove,
}: {
  center: [number, number];
  zoom: number;
  onMove: (c: [number, number], z: number) => void;
}) {
  const map = useMap();

  useEffect(() => {
    const current = map.getCenter();
    const curZoom = map.getZoom();
    if (
      Math.abs(current.lat - center[0]) > 1e-5 ||
      Math.abs(current.lng - center[1]) > 1e-5 ||
      curZoom !== zoom
    ) {
      map.setView(center, zoom, { animate: false });
    }
  }, [center, zoom, map]);

  useMapEvents({
    moveend() {
      const c = map.getCenter();
      onMove([c.lat, c.lng], map.getZoom());
    },
    zoomend() {
      const c = map.getCenter();
      onMove([c.lat, c.lng], map.getZoom());
    },
  });

  return null;
}

export function LandCoverLegend() {
  const items = [
    { label: 'Water', color: '#1D4ED8' },
    { label: 'Vegetation', color: '#15803D' },
    { label: 'Built-up', color: '#DC2626' },
    { label: 'Bare Soil', color: '#D2B48C' },
  ];
  return (
    <div className="border border-black bg-white p-4">
      <div className="mb-2 text-[16px] font-bold">Land Cover Legend</div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {items.map((it) => (
          <div key={it.label} className="flex items-center gap-2 text-[16px] font-medium">
            <span
              className="inline-block h-4 w-4 border border-black"
              style={{ backgroundColor: it.color }}
            />
            <span>{it.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LstLegend({
  min,
  max,
}: {
  min: number | null;
  max: number | null;
}) {
  return (
    <div className="border border-black bg-white p-4">
      <div className="mb-2 text-[16px] font-bold">LST Scale (°C)</div>
      <div
        className="h-4 w-full border border-black"
        style={{
          background:
            'linear-gradient(to right, #2166AC, #67A9CF, #F7F7F7, #EF8A62, #B2182B)',
        }}
      />
      <div className="mt-2 flex justify-between text-[16px] font-medium">
        <span>{min !== null ? `${min.toFixed(2)} °C` : 'Data not available'}</span>
        <span>{max !== null ? `${max.toFixed(2)} °C` : 'Data not available'}</span>
      </div>
    </div>
  );
}

export function MapExplorer({
  defaultLayer = 'landcover',
  showTempFilter = false,
  showComparisonModes = true,
  overlayMeta,
  landCoverImageUrl = null,
  lstImageUrl = null,
  onTempRangeChange,
  onMapClickSample,
  onLocationSelect,
}: MapExplorerProps) {
  const [activeLayer, setActiveLayer] = useState<ActiveLayer>(defaultLayer);
  const [viewMode, setViewMode] = useState<ViewMode>('single');
  const [showBoundary, setShowBoundary] = useState(true);
  const [swipePercent, setSwipePercent] = useState(50);

  const [syncCenter, setSyncCenter] = useState<[number, number]>(MYSURU_CENTER);
  const [syncZoom, setSyncZoom] = useState<number>(DEFAULT_ZOOM);

  const rasterMin = overlayMeta?.lstMin ?? null;
  const rasterMax = overlayMeta?.lstMax ?? null;
  const [filterMin, setFilterMin] = useState<number | null>(rasterMin);
  const [filterMax, setFilterMax] = useState<number | null>(rasterMax);

  useEffect(() => {
    setFilterMin(rasterMin);
    setFilterMax(rasterMax);
  }, [rasterMin, rasterMax]);

  const [markerPos, setMarkerPos] = useState<[number, number] | null>(null);
  const [pixelSample, setPixelSample] = useState<PixelSample | null>(null);
  const [sampling, setSampling] = useState(false);

  const handleSyncMove = useCallback((c: [number, number], z: number) => {
    setSyncCenter(c);
    setSyncZoom(z);
  }, []);

  const handleMapClick = async (lat: number, lng: number) => {
    setMarkerPos([lat, lng]);
    if (onMapClickSample) {
      setSampling(true);
      try {
        const res = await onMapClickSample(lat, lng);
        setPixelSample(res);
        onLocationSelect?.(res);
      } finally {
        setSampling(false);
      }
    } else {
      const fallback: PixelSample = {
        latitude: lat,
        longitude: lng,
        lst_celsius: null,
        land_cover: null,
        ndvi: null,
        ndbi: null,
        ndwi: null,
        is_nodata: false,
      };
      setPixelSample(fallback);
      onLocationSelect?.(fallback);
    }
  };

  const handleDownloadLocationCsv = () => {
    if (!pixelSample) return;
    downloadCsvFromRows(
      'selected_location.csv',
      ['latitude', 'longitude', 'lst_celsius', 'land_cover', 'ndvi', 'ndbi', 'ndwi', 'is_nodata'],
      [
        [
          pixelSample.latitude.toFixed(6),
          pixelSample.longitude.toFixed(6),
          pixelSample.lst_celsius !== null ? pixelSample.lst_celsius.toFixed(2) : 'Data unavailable',
          pixelSample.land_cover ?? 'Data unavailable',
          pixelSample.ndvi !== null ? pixelSample.ndvi : 'Data unavailable',
          pixelSample.ndbi !== null ? pixelSample.ndbi : 'Data unavailable',
          pixelSample.ndwi !== null ? pixelSample.ndwi : 'Data unavailable',
          String(pixelSample.is_nodata),
        ],
      ]
    );
  };

  const bounds = overlayMeta?.bounds ?? null;
  const boundary = overlayMeta?.boundaryGeoJson ?? null;

  const satelliteTiles = (
    <TileLayer
      url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      attribution="Tiles &copy; Esri"
    />
  );

  return (
    <div className="space-y-6">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-black bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-2 text-[16px] font-bold">Layer:</span>
          {(['landcover', 'lst', 'satellite'] as ActiveLayer[]).map((layer) => (
            <button
              key={layer}
              type="button"
              onClick={() => {
                setViewMode('single');
                setActiveLayer(layer);
              }}
              className={`border border-black px-4 py-2 text-[16px] font-bold ${
                viewMode === 'single' && activeLayer === layer
                  ? 'bg-black text-white'
                  : 'bg-white text-black'
              }`}
            >
              {layer === 'landcover'
                ? 'Land Cover'
                : layer === 'lst'
                ? 'LST (°C)'
                : 'Satellite Basemap'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {showComparisonModes && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[16px] font-bold">Compare:</span>
              {(['side-by-side', 'swipe'] as ViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode((prev) => (prev === mode ? 'single' : mode))}
                  className={`border border-black px-4 py-2 text-[16px] font-bold ${
                    viewMode === mode ? 'bg-black text-white' : 'bg-white text-black'
                  }`}
                >
                  {mode === 'side-by-side' ? 'Side-by-Side' : 'Swipe Slider'}
                </button>
              ))}
            </div>
          )}

          <label className="flex cursor-pointer items-center gap-2 text-[16px] font-bold">
            <input
              type="checkbox"
              checked={showBoundary}
              onChange={(e) => setShowBoundary(e.target.checked)}
              className="h-4 w-4 accent-black"
            />
            <span>Mysuru Boundary</span>
          </label>
        </div>
      </div>

      {/* Temperature Range Filter */}
      {showTempFilter && (
        <div className="border border-black bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
            <span className="text-[18px] font-bold">Temperature Filter (°C)</span>
            <span className="text-[16px] font-medium">
              {rasterMin !== null && rasterMax !== null
                ? `Raster range: ${rasterMin.toFixed(2)} °C to ${rasterMax.toFixed(2)} °C`
                : 'Raster min/max: Data not available'}
            </span>
          </div>
          {rasterMin !== null && rasterMax !== null && filterMin !== null && filterMax !== null ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="flex flex-col gap-1 text-[16px] font-medium">
                <span>Minimum: {filterMin.toFixed(1)} °C</span>
                <input
                  type="range"
                  min={rasterMin}
                  max={rasterMax}
                  step={0.1}
                  value={filterMin}
                  onChange={(e) => {
                    const val = Math.min(Number(e.target.value), filterMax);
                    setFilterMin(val);
                    onTempRangeChange?.(val, filterMax);
                  }}
                  className="w-full accent-black"
                />
              </label>
              <label className="flex flex-col gap-1 text-[16px] font-medium">
                <span>Maximum: {filterMax.toFixed(1)} °C</span>
                <input
                  type="range"
                  min={rasterMin}
                  max={rasterMax}
                  step={0.1}
                  value={filterMax}
                  onChange={(e) => {
                    const val = Math.max(Number(e.target.value), filterMin);
                    setFilterMax(val);
                    onTempRangeChange?.(filterMin, val);
                  }}
                  className="w-full accent-black"
                />
              </label>
            </div>
          ) : (
            <p className="text-[16px] font-medium">
              Temperature range slider will activate when connected to the LST raster backend.
            </p>
          )}
        </div>
      )}

      {/* Map Viewport */}
      {viewMode === 'single' && (
        <div className="space-y-4">
          <div className="relative h-[74vh] min-h-[540px] w-full border border-black">
            <MapContainer center={MYSURU_CENTER} zoom={DEFAULT_ZOOM} className="h-full w-full">
              {satelliteTiles}
              {activeLayer === 'landcover' && landCoverImageUrl && bounds && (
                <ImageOverlay url={landCoverImageUrl} bounds={bounds} opacity={0.85} />
              )}
              {activeLayer === 'lst' && lstImageUrl && bounds && (
                <ImageOverlay url={lstImageUrl} bounds={bounds} opacity={0.85} />
              )}
              {showBoundary && boundary && (
                <GeoJSON
                  data={boundary}
                  style={{ color: '#000000', weight: 2, fillOpacity: 0 }}
                />
              )}
              {markerPos && <Marker position={markerPos} icon={SQUARE_MARKER_ICON} />}
              <MapClickHandler onClick={handleMapClick} />
            </MapContainer>
          </div>
          {activeLayer === 'landcover' && <LandCoverLegend />}
          {activeLayer === 'lst' && <LstLegend min={rasterMin} max={rasterMax} />}
        </div>
      )}

      {viewMode === 'side-by-side' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="text-[20px] font-bold">Land Cover (30 m XGBoost V3)</div>
            <div className="h-[480px] w-full border border-black">
              <MapContainer center={syncCenter} zoom={syncZoom} className="h-full w-full">
                {satelliteTiles}
                {landCoverImageUrl && bounds && (
                  <ImageOverlay url={landCoverImageUrl} bounds={bounds} opacity={0.85} />
                )}
                {showBoundary && boundary && (
                  <GeoJSON
                    data={boundary}
                    style={{ color: '#000000', weight: 2, fillOpacity: 0 }}
                  />
                )}
                {markerPos && <Marker position={markerPos} icon={SQUARE_MARKER_ICON} />}
                <SyncedMapController center={syncCenter} zoom={syncZoom} onMove={handleSyncMove} />
                <MapClickHandler onClick={handleMapClick} />
              </MapContainer>
            </div>
            <LandCoverLegend />
          </div>

          <div className="space-y-4">
            <div className="text-[20px] font-bold">Land Surface Temperature (°C)</div>
            <div className="h-[480px] w-full border border-black">
              <MapContainer center={syncCenter} zoom={syncZoom} className="h-full w-full">
                {satelliteTiles}
                {lstImageUrl && bounds && (
                  <ImageOverlay url={lstImageUrl} bounds={bounds} opacity={0.85} />
                )}
                {showBoundary && boundary && (
                  <GeoJSON
                    data={boundary}
                    style={{ color: '#000000', weight: 2, fillOpacity: 0 }}
                  />
                )}
                {markerPos && <Marker position={markerPos} icon={SQUARE_MARKER_ICON} />}
                <SyncedMapController center={syncCenter} zoom={syncZoom} onMove={handleSyncMove} />
                <MapClickHandler onClick={handleMapClick} />
              </MapContainer>
            </div>
            <LstLegend min={rasterMin} max={rasterMax} />
          </div>
        </div>
      )}

      {viewMode === 'swipe' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border border-black p-4">
            <span className="text-[16px] font-bold">
              Swipe Position: {swipePercent}% (Left: Land Cover | Right: LST)
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={swipePercent}
              onChange={(e) => setSwipePercent(Number(e.target.value))}
              className="w-full max-w-md accent-black"
            />
          </div>
          <div className="relative h-[560px] w-full overflow-hidden border border-black md:h-[640px]">
            <div className="absolute inset-0">
              <MapContainer center={syncCenter} zoom={syncZoom} className="h-full w-full">
                {satelliteTiles}
                {lstImageUrl && bounds && (
                  <ImageOverlay url={lstImageUrl} bounds={bounds} opacity={0.85} />
                )}
                {showBoundary && boundary && (
                  <GeoJSON
                    data={boundary}
                    style={{ color: '#000000', weight: 2, fillOpacity: 0 }}
                  />
                )}
                <SyncedMapController center={syncCenter} zoom={syncZoom} onMove={handleSyncMove} />
                <MapClickHandler onClick={handleMapClick} />
              </MapContainer>
            </div>
            <div
              className="pointer-events-none absolute inset-0"
              style={{ clipPath: `inset(0 ${100 - swipePercent}% 0 0)` }}
            >
              <MapContainer
                center={syncCenter}
                zoom={syncZoom}
                zoomControl={false}
                attributionControl={false}
                className="h-full w-full"
              >
                {satelliteTiles}
                {landCoverImageUrl && bounds && (
                  <ImageOverlay url={landCoverImageUrl} bounds={bounds} opacity={0.85} />
                )}
                {showBoundary && boundary && (
                  <GeoJSON
                    data={boundary}
                    style={{ color: '#000000', weight: 2, fillOpacity: 0 }}
                  />
                )}
                <SyncedMapController center={syncCenter} zoom={syncZoom} onMove={handleSyncMove} />
              </MapContainer>
            </div>
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-[1000] w-[2px] bg-black"
              style={{ left: `${swipePercent}%` }}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <LandCoverLegend />
            <LstLegend min={rasterMin} max={rasterMax} />
          </div>
        </div>
      )}

      {/* Location Click Panel */}
      <div className="border border-black bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-[24px] font-bold">Selected Location</h3>
          <button
            type="button"
            disabled={!pixelSample}
            onClick={handleDownloadLocationCsv}
            className="border border-black px-4 py-2 text-[16px] font-bold disabled:opacity-40"
          >
            Download Location CSV
          </button>
        </div>

        {!pixelSample ? (
          <p className="text-[18px] font-medium">
            Click any point on the map to inspect its coordinates, land-cover class, LST, and spectral indices.
          </p>
        ) : sampling ? (
          <p className="text-[18px] font-medium">Sampling pixel...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-black text-left text-[18px]">
              <thead>
                <tr className="border-b border-black">
                  <th className="border-r border-black px-4 py-3 font-bold">Latitude</th>
                  <th className="border-r border-black px-4 py-3 font-bold">Longitude</th>
                  <th className="border-r border-black px-4 py-3 font-bold">Land Cover</th>
                  <th className="border-r border-black px-4 py-3 font-bold">LST (°C)</th>
                  <th className="border-r border-black px-4 py-3 font-bold">NDVI</th>
                  <th className="border-r border-black px-4 py-3 font-bold">NDBI</th>
                  <th className="px-4 py-3 font-bold">NDWI</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border-r border-black px-4 py-3">{pixelSample.latitude.toFixed(6)}</td>
                  <td className="border-r border-black px-4 py-3">{pixelSample.longitude.toFixed(6)}</td>
                  <td className="border-r border-black px-4 py-3">
                    {pixelSample.is_nodata
                      ? 'Data unavailable'
                      : pixelSample.land_cover ?? 'Data unavailable'}
                  </td>
                  <td className="border-r border-black px-4 py-3">
                    {pixelSample.is_nodata
                      ? 'Data unavailable'
                      : pixelSample.lst_celsius !== null
                      ? pixelSample.lst_celsius.toFixed(2)
                      : 'Data unavailable'}
                  </td>
                  <td className="border-r border-black px-4 py-3">
                    {pixelSample.ndvi !== null ? pixelSample.ndvi.toFixed(4) : 'Data unavailable'}
                  </td>
                  <td className="border-r border-black px-4 py-3">
                    {pixelSample.ndbi !== null ? pixelSample.ndbi.toFixed(4) : 'Data unavailable'}
                  </td>
                  <td className="px-4 py-3">
                    {pixelSample.ndwi !== null ? pixelSample.ndwi.toFixed(4) : 'Data unavailable'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
