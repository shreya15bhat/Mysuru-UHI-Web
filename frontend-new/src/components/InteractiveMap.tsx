import { useEffect, useMemo, useRef, useState } from "react";
import {
  getLandCoverOverlayUrl,
  getLstOverlayUrl,
  getMapBoundary,
  getMapMetadata,
  getPixelCsvUrl,
  getPixelData,
} from "../api/client";
import type { MapMetadata, PixelData } from "../types/api";
import {
  isPointInMysuruBoundary,
  reverseGeocodeNominatim,
} from "../utils/locationSearch";
import { LocationFinder } from "./LocationFinder";
import { type ActiveLayer, MapCanvas } from "./MapCanvas";
import { MapLayerControls } from "./MapLayerControls";
import type { ExploreIntent } from "./Overview";

export function InteractiveMap({
  initialIntent,
}: {
  initialIntent?: ExploreIntent | null;
}) {
  const [metadata, setMetadata] = useState<MapMetadata | null>(null);
  const [boundary, setBoundary] = useState<GeoJSON.FeatureCollection | null>(null);
  const [mapLoading, setMapLoading] = useState<boolean>(true);
  const [activeLayer, setActiveLayer] = useState<ActiveLayer>(
    initialIntent?.layer ?? "map"
  );
  const [showBoundary, setShowBoundary] = useState<boolean>(true);
  const [layerOpacity, setLayerOpacity] = useState<number>(60);
  const [fitTrigger, setFitTrigger] = useState<number>(0);

  const [lstRange, setLstRange] = useState<[number, number] | null>(null);
  const [debouncedRange, setDebouncedRange] = useState<[number, number] | null>(null);

  const [focusPoint, setFocusPoint] = useState<{
    lat: number;
    lon: number;
    seq: number;
  } | null>(null);

  const [selectedCoords, setSelectedCoords] = useState<[number, number] | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [nameLoading, setNameLoading] = useState<boolean>(false);
  const [pixelData, setPixelData] = useState<PixelData | null>(null);
  const [pixelLoading, setPixelLoading] = useState<boolean>(false);
  const [pixelError, setPixelError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestSeqRef = useRef<number>(0);
  const selectedSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setMapLoading(true);
    Promise.all([getMapMetadata(), getMapBoundary()])
      .then(([meta, bnd]) => {
        if (cancelled) return;
        setMetadata(meta);
        setBoundary(bnd);
        setLstRange([meta.lst_min, meta.lst_max]);
        setDebouncedRange([meta.lst_min, meta.lst_max]);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load Mysuru map layers. Please ensure the data service is running.");
        }
      })
      .finally(() => {
        if (!cancelled) setMapLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!lstRange) return;
    const timer = window.setTimeout(() => {
      setDebouncedRange(lstRange);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [lstRange]);

  const queryLocation = (
    lat: number,
    lon: number,
    moveMap: boolean,
    providedName?: string | null
  ) => {
    const seq = ++requestSeqRef.current;

    // Immediately clear old values and show Selected Location
    setSelectedCoords([lat, lon]);
    setPixelData(null);
    setPixelError(null);
    setPixelLoading(true);
    setSelectedName(providedName ?? null);
    setNameLoading(!providedName);

    if (moveMap) {
      setFocusPoint((prev) => ({ lat, lon, seq: (prev?.seq ?? 0) + 1 }));
    }

    window.setTimeout(() => {
      selectedSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 20);

    getPixelData(lat, lon)
      .then((data) => {
        if (requestSeqRef.current !== seq) return;
        setPixelData(data);
      })
      .catch(() => {
        if (requestSeqRef.current !== seq) return;
        setPixelData(null);
        setPixelError("Unable to read this location. Please try another point.");
      })
      .finally(() => {
        if (requestSeqRef.current !== seq) return;
        setPixelLoading(false);
      });

    if (!providedName) {
      reverseGeocodeNominatim(lat, lon, () => requestSeqRef.current !== seq)
        .then((resolvedName) => {
          if (requestSeqRef.current !== seq) return;
          setSelectedName(resolvedName ?? "Place name unavailable");
        })
        .catch(() => {
          if (requestSeqRef.current !== seq) return;
          setSelectedName("Place name unavailable");
        })
        .finally(() => {
          if (requestSeqRef.current !== seq) return;
          setNameLoading(false);
        });
    }
  };

  useEffect(() => {
    if (
      initialIntent &&
      typeof initialIntent.lat === "number" &&
      typeof initialIntent.lon === "number"
    ) {
      queryLocation(
        initialIntent.lat,
        initialIntent.lon,
        true,
        initialIntent.name ?? null
      );
    }
    if (initialIntent?.layer) {
      setActiveLayer(initialIntent.layer);
    }
  }, [initialIntent]);

  const overlayUrl = useMemo(() => {
    if (!metadata || !debouncedRange) return null;
    if (activeLayer === "lst") {
      return getLstOverlayUrl(debouncedRange[0], debouncedRange[1]);
    }
    if (activeLayer === "landcover") {
      return getLandCoverOverlayUrl();
    }
    return null;
  }, [activeLayer, debouncedRange, metadata]);

  const inDistrict = selectedCoords
    ? isPointInMysuruBoundary(selectedCoords[0], selectedCoords[1], boundary)
    : null;
  const isOutsideDistrict = inDistrict === false;
  const hasNoTempAtPoint =
    inDistrict === true &&
    pixelData !== null &&
    pixelData.lst_celsius === "Data unavailable";

  const displayLat = pixelData ? pixelData.latitude : selectedCoords?.[0].toFixed(6);
  const displayLon = pixelData ? pixelData.longitude : selectedCoords?.[1].toFixed(6);

  return (
    <div className="w-full flex-1 flex flex-col lg:flex-row lg:overflow-hidden bg-[#faf5ec]">
      <MapCanvas
        metadata={metadata}
        boundary={boundary}
        mapLoading={mapLoading}
        error={error}
        activeLayer={activeLayer}
        overlayUrl={overlayUrl}
        layerOpacity={layerOpacity}
        showBoundary={showBoundary}
        fitTrigger={fitTrigger}
        focusPoint={focusPoint}
        markers={
          selectedCoords
            ? [{ lat: selectedCoords[0], lon: selectedCoords[1] }]
            : []
        }
        onMapClick={(lat, lon) => queryLocation(lat, lon, false, null)}
      />

      <aside className="w-full lg:w-1/2 lg:h-full lg:overflow-y-auto bg-[#efe5d3] divide-y-2 divide-[#d8c9ae]">
        <div className="p-5">
          <LocationFinder
            metadata={metadata}
            onResetView={() => setFitTrigger((n) => n + 1)}
            onSelectLocation={(lat, lon, opts) =>
              queryLocation(lat, lon, true, opts.name ?? null)
            }
          />
        </div>

        {selectedCoords && (
          <div ref={selectedSectionRef} className="p-5 space-y-3">
            <h2 className="text-base font-black uppercase tracking-wider text-[#2f2a24]">
              Selected Location
            </h2>

            {nameLoading ? (
              <p className="text-lg font-bold text-[#2f2a24]">
                Finding place name...
              </p>
            ) : (
              selectedName && (
                <p className="text-xl font-extrabold text-[#2f2a24] leading-snug">
                  {selectedName}
                </p>
              )
            )}

            {isOutsideDistrict && (
              <p className="text-base font-bold border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec] p-3 text-[#2f2a24]">
                Outside Mysuru district
              </p>
            )}

            {hasNoTempAtPoint && (
              <p className="text-base font-bold border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec] p-3 text-[#2f2a24]">
                No temperature data at this point
              </p>
            )}

            {pixelError && (
              <p className="text-base font-bold text-[#2f2a24]">{pixelError}</p>
            )}

            <dl className="divide-y divide-[#d8c9ae] text-base">
              <div className="py-2 flex justify-between items-baseline gap-4">
                <dt className="font-semibold text-[#2f2a24]">Latitude</dt>
                <dd className="text-lg font-extrabold text-[#2f2a24] tabular-nums">
                  {displayLat}
                </dd>
              </div>
              <div className="py-2 flex justify-between items-baseline gap-4">
                <dt className="font-semibold text-[#2f2a24]">Longitude</dt>
                <dd className="text-lg font-extrabold text-[#2f2a24] tabular-nums">
                  {displayLon}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between items-baseline gap-4">
                <dt className="font-semibold text-[#2f2a24]">Surface temperature</dt>
                <dd className="text-2xl font-black text-[#2f2a24] tabular-nums">
                  {pixelLoading
                    ? "Loading..."
                    : pixelData
                    ? typeof pixelData.lst_celsius === "number"
                      ? `${pixelData.lst_celsius} °C`
                      : pixelData.lst_celsius
                    : "Data unavailable"}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between items-baseline gap-4">
                <dt className="font-semibold text-[#2f2a24]">Estimated land cover</dt>
                <dd className="text-xl font-black text-[#2f2a24]">
                  {pixelLoading
                    ? "Loading..."
                    : pixelData
                    ? pixelData.land_cover_class
                    : "Data unavailable"}
                </dd>
              </div>
            </dl>

            <p className="text-base text-[#2f2a24]">
              Daytime land surface temperature, not air temperature. Estimated land cover. Built-up and bare soil are sometimes confused.
            </p>

            {pixelData && (
              <a
                href={getPixelCsvUrl(pixelData.latitude, pixelData.longitude)}
                download
                className="block w-full text-center bg-[#b4451f] text-white text-base font-black uppercase tracking-wide py-2.5 px-4 rounded-[14px] border-2 border-[#b4451f] hover:opacity-90 transition-opacity"
              >
                Download Location CSV
              </a>
            )}
          </div>
        )}

        <MapLayerControls
          metadata={metadata}
          activeLayer={activeLayer}
          onChangeLayer={setActiveLayer}
          layerOpacity={layerOpacity}
          onChangeOpacity={setLayerOpacity}
          showBoundary={showBoundary}
          onChangeBoundary={setShowBoundary}
          lstRange={lstRange}
          onChangeLstRange={setLstRange}
        />
      </aside>
    </div>
  );
}
