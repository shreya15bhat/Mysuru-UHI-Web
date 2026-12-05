import { useEffect, useRef } from "react";
import L from "leaflet";
import {
  GeoJSON,
  ImageOverlay,
  MapContainer,
  Marker,
  Pane,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import type { MapMetadata } from "../types/api";

export type ActiveLayer = "map" | "lst" | "landcover" | "satellite";

export interface MapMarkerItem {
  lat: number;
  lon: number;
  label?: string;
}

function createPinIcon(label?: string) {
  if (label) {
    return L.divIcon({
      className: "",
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#b4451f;color:#ffffff;border:2px solid #faf5ec;box-shadow:0 0 0 2px #2f2a24;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;transform:translate(-14px,-14px);">${label}</div>`,
      iconSize: [0, 0],
    });
  }
  return L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#b4451f;border:3px solid #faf5ec;box-shadow:0 0 0 2px #2f2a24;transform:translate(-9px,-9px);"></div>`,
    iconSize: [0, 0],
  });
}

const DEFAULT_PIN = createPinIcon();

function MapClickHandler({
  onSelectPoint,
}: {
  onSelectPoint: (lat: number, lon: number) => void;
}) {
  const callbackRef = useRef(onSelectPoint);
  callbackRef.current = onSelectPoint;

  useMapEvents({
    click(e) {
      callbackRef.current(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function MapViewportController({
  bounds,
  fitTrigger,
  focusPoint,
}: {
  bounds: [[number, number], [number, number]] | null;
  fitTrigger: number;
  focusPoint: { lat: number; lon: number; seq: number } | null;
}) {
  const map = useMap();
  const fittedRef = useRef(false);

  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (bounds && (!fittedRef.current || fitTrigger > 0)) {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [20, 20] });
      fittedRef.current = true;
    }
  }, [bounds, fitTrigger, map]);

  useEffect(() => {
    if (focusPoint) {
      map.setView([focusPoint.lat, focusPoint.lon], Math.max(map.getZoom(), 13));
    }
  }, [focusPoint, map]);

  return null;
}

interface MapCanvasProps {
  metadata: MapMetadata | null;
  boundary: GeoJSON.FeatureCollection | null;
  mapLoading: boolean;
  error: string | null;
  activeLayer: ActiveLayer;
  overlayUrl: string | null;
  layerOpacity: number;
  showBoundary: boolean;
  fitTrigger: number;
  focusPoint: { lat: number; lon: number; seq: number } | null;
  markers: MapMarkerItem[];
  onMapClick: (lat: number, lon: number) => void;
}

export function MapCanvas({
  metadata,
  boundary,
  mapLoading,
  error,
  activeLayer,
  overlayUrl,
  layerOpacity,
  showBoundary,
  fitTrigger,
  focusPoint,
  markers,
  onMapClick,
}: MapCanvasProps) {
  return (
    <div className="w-full lg:w-1/2 h-[52vh] min-h-[340px] lg:h-full relative border-b-2 lg:border-b-0 lg:border-r-2 border-[#d8c9ae]">
      {mapLoading && (
        <div className="absolute inset-0 z-[500] bg-[#faf5ec] flex items-center justify-center text-base font-bold text-[#2f2a24]">
          Loading Mysuru map layers…
        </div>
      )}

      {error && (
        <div className="absolute top-4 left-16 z-[600] border-2 border-[#d8c9ae] rounded-[14px] bg-[#efe5d3] px-4 py-3 text-base font-bold text-[#2f2a24]">
          {error}
        </div>
      )}

      <MapContainer
        center={[12.25, 76.55]}
        zoom={10}
        className="w-full h-full"
        zoomControl={true}
      >
        {activeLayer === "satellite" ? (
          <TileLayer
            attribution="Tiles &copy; Esri"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          />
        ) : (
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        )}

        <MapViewportController
          bounds={metadata?.bounds_4326 ?? null}
          fitTrigger={fitTrigger}
          focusPoint={focusPoint}
        />
        <MapClickHandler onSelectPoint={onMapClick} />

        {metadata && overlayUrl && (
          <ImageOverlay
            key={overlayUrl}
            url={overlayUrl}
            bounds={metadata.bounds_4326}
            opacity={layerOpacity / 100}
          />
        )}

        {showBoundary && boundary && (
          <GeoJSON
            data={boundary}
            interactive={false}
            style={{
              color: "#2f2a24",
              weight: 2.5,
              fillOpacity: 0,
            }}
          />
        )}

        {activeLayer !== "map" && (
          <Pane
            name="esri-reference-labels"
            style={{ zIndex: 450, pointerEvents: "none" }}
          >
            <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}" />
            <TileLayer
              attribution="Labels &copy; Esri"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
            />
          </Pane>
        )}

        {markers.map((m, idx) => (
          <Marker
            key={`${m.label ?? "pin"}-${idx}`}
            position={[m.lat, m.lon]}
            icon={m.label ? createPinIcon(m.label) : DEFAULT_PIN}
          />
        ))}
      </MapContainer>
    </div>
  );
}
