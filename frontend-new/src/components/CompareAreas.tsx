import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getLandCoverOverlayUrl,
  getLstOverlayUrl,
  getMapBoundary,
  getMapMetadata,
  getPixelData,
} from "../api/client";
import type { MapMetadata, PixelData } from "../types/api";
import {
  isPointInMysuruBoundary,
  reverseGeocodeNominatim,
} from "../utils/locationSearch";
import { LocationFinder } from "./LocationFinder";
import { type ActiveLayer, MapCanvas, type MapMarkerItem } from "./MapCanvas";
import { MapLayerControls } from "./MapLayerControls";

type Slot = "A" | "B";

export function CompareAreas() {
  const [metadata, setMetadata] = useState<MapMetadata | null>(null);
  const [boundary, setBoundary] = useState<GeoJSON.FeatureCollection | null>(null);
  const [mapLoading, setMapLoading] = useState<boolean>(true);
  const [activeLayer, setActiveLayer] = useState<ActiveLayer>("map");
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

  const [activeSlot, setActiveSlot] = useState<Slot>("A");
  const [coordsA, setCoordsA] = useState<[number, number] | null>(null);
  const [coordsB, setCoordsB] = useState<[number, number] | null>(null);
  const [nameA, setNameA] = useState<string | null>(null);
  const [nameB, setNameB] = useState<string | null>(null);
  const [nameLoadingA, setNameLoadingA] = useState<boolean>(false);
  const [nameLoadingB, setNameLoadingB] = useState<boolean>(false);
  const [pixelA, setPixelA] = useState<PixelData | null>(null);
  const [pixelB, setPixelB] = useState<PixelData | null>(null);
  const [loadingA, setLoadingA] = useState<boolean>(false);
  const [loadingB, setLoadingB] = useState<boolean>(false);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const seqRef = useRef<{ A: number; B: number }>({ A: 0, B: 0 });
  const resultsRef = useRef<HTMLDivElement | null>(null);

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

  const assignLocation = (
    lat: number,
    lon: number,
    moveMap: boolean,
    providedName?: string | null
  ) => {
    const targetSlot = activeSlot;
    const seq = ++seqRef.current[targetSlot];
    setSlotError(null);

    if (moveMap) {
      setFocusPoint((prev) => ({ lat, lon, seq: (prev?.seq ?? 0) + 1 }));
    }

    window.setTimeout(() => {
      resultsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 20);

    if (targetSlot === "A") {
      setCoordsA([lat, lon]);
      setPixelA(null);
      setLoadingA(true);
      setNameA(providedName ?? null);
      setNameLoadingA(!providedName);
      setActiveSlot("B");

      getPixelData(lat, lon)
        .then((data) => {
          if (seqRef.current.A !== seq) return;
          setPixelA(data);
        })
        .catch(() => {
          if (seqRef.current.A !== seq) return;
          setPixelA(null);
          setSlotError("Unable to read Location A. Please try another point.");
        })
        .finally(() => {
          if (seqRef.current.A !== seq) return;
          setLoadingA(false);
        });

      if (!providedName) {
        reverseGeocodeNominatim(lat, lon, () => seqRef.current.A !== seq)
          .then((resolved) => {
            if (seqRef.current.A !== seq) return;
            setNameA(resolved ?? "Place name unavailable");
          })
          .catch(() => {
            if (seqRef.current.A !== seq) return;
            setNameA("Place name unavailable");
          })
          .finally(() => {
            if (seqRef.current.A !== seq) return;
            setNameLoadingA(false);
          });
      }
    } else {
      setCoordsB([lat, lon]);
      setPixelB(null);
      setLoadingB(true);
      setNameB(providedName ?? null);
      setNameLoadingB(!providedName);
      setActiveSlot("A");

      getPixelData(lat, lon)
        .then((data) => {
          if (seqRef.current.B !== seq) return;
          setPixelB(data);
        })
        .catch(() => {
          if (seqRef.current.B !== seq) return;
          setPixelB(null);
          setSlotError("Unable to read Location B. Please try another point.");
        })
        .finally(() => {
          if (seqRef.current.B !== seq) return;
          setLoadingB(false);
        });

      if (!providedName) {
        reverseGeocodeNominatim(lat, lon, () => seqRef.current.B !== seq)
          .then((resolved) => {
            if (seqRef.current.B !== seq) return;
            setNameB(resolved ?? "Place name unavailable");
          })
          .catch(() => {
            if (seqRef.current.B !== seq) return;
            setNameB("Place name unavailable");
          })
          .finally(() => {
            if (seqRef.current.B !== seq) return;
            setNameLoadingB(false);
          });
      }
    }
  };

  const handleClear = () => {
    seqRef.current.A += 1;
    seqRef.current.B += 1;
    setCoordsA(null);
    setCoordsB(null);
    setNameA(null);
    setNameB(null);
    setNameLoadingA(false);
    setNameLoadingB(false);
    setPixelA(null);
    setPixelB(null);
    setLoadingA(false);
    setLoadingB(false);
    setActiveSlot("A");
    setSlotError(null);
  };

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

  const markers: MapMarkerItem[] = [];
  if (coordsA) markers.push({ lat: coordsA[0], lon: coordsA[1], label: "A" });
  if (coordsB) markers.push({ lat: coordsB[0], lon: coordsB[1], label: "B" });

  const tempA = typeof pixelA?.lst_celsius === "number" ? pixelA.lst_celsius : null;
  const tempB = typeof pixelB?.lst_celsius === "number" ? pixelB.lst_celsius : null;
  const diff = tempA !== null && tempB !== null ? Number((tempA - tempB).toFixed(2)) : null;

  const inDistrictA = coordsA
    ? isPointInMysuruBoundary(coordsA[0], coordsA[1], boundary)
    : null;
  const inDistrictB = coordsB
    ? isPointInMysuruBoundary(coordsB[0], coordsB[1], boundary)
    : null;

  const isOutsideA = inDistrictA === false;
  const isOutsideB = inDistrictB === false;
  const hasNoTempA =
    inDistrictA === true &&
    pixelA !== null &&
    pixelA.lst_celsius === "Data unavailable";
  const hasNoTempB =
    inDistrictB === true &&
    pixelB !== null &&
    pixelB.lst_celsius === "Data unavailable";

  const chartData =
    tempA !== null && tempB !== null
      ? [
          { name: "Location A", temp: tempA, color: "#2563eb" },
          { name: "Location B", temp: tempB, color: "#dc2626" },
        ]
      : [];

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
        markers={markers}
        onMapClick={(lat, lon) => assignLocation(lat, lon, false, null)}
      />

      <aside className="w-full lg:w-1/2 lg:h-full lg:overflow-y-auto bg-[#efe5d3] divide-y-2 divide-[#d8c9ae]">
        {/* Active Slot Selection & Clear */}
        <div className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-black text-[#2f2a24]">
                Compare Two Locations
              </h1>
              <p className="text-base font-bold text-[#b4451f]">
                Currently selecting: Location {activeSlot}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex border-2 border-[#d8c9ae] rounded-[14px] overflow-hidden bg-[#faf5ec]">
                <button
                  type="button"
                  onClick={() => setActiveSlot("A")}
                  className={`px-4 py-2 text-base font-bold cursor-pointer ${
                    activeSlot === "A"
                      ? "bg-[#b4451f] text-white"
                      : "bg-[#faf5ec] text-[#2f2a24]"
                  }`}
                >
                  Select A
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlot("B")}
                  className={`px-4 py-2 text-base font-bold border-l-2 border-[#d8c9ae] cursor-pointer ${
                    activeSlot === "B"
                      ? "bg-[#b4451f] text-white"
                      : "bg-[#faf5ec] text-[#2f2a24]"
                  }`}
                >
                  Select B
                </button>
              </div>

              <button
                type="button"
                onClick={handleClear}
                className="px-4 py-2 text-base font-bold rounded-[14px] border-2 border-[#d8c9ae] bg-[#faf5ec] text-[#2f2a24] hover:border-[#b4451f] cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <p className="text-base font-bold text-[#2f2a24]">
            Single-pixel comparison only (30 m × 30 m). Not area averages.
          </p>

          {slotError && (
            <p className="text-base font-bold text-[#2f2a24] bg-[#faf5ec] border-2 border-[#d8c9ae] rounded-[14px] p-3">
              {slotError}
            </p>
          )}
        </div>

        {/* Search & Geolocation for active slot */}
        <div className="p-5">
          <LocationFinder
            metadata={metadata}
            heading={`Find Location ${activeSlot}`}
            onResetView={() => setFitTrigger((n) => n + 1)}
            onSelectLocation={(lat, lon, opts) =>
              assignLocation(lat, lon, true, opts.name ?? null)
            }
          />
        </div>

        {/* Location A & B Comparison Results */}
        <div ref={resultsRef} className="p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Location A */}
            <div className="border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec] p-4 space-y-2">
              <h2 className="text-lg font-black text-[#2f2a24]">Location A</h2>
              {!coordsA ? (
                <p className="text-base text-[#2f2a24]">
                  Click map, search, or use current location.
                </p>
              ) : (
                <div className="space-y-2 text-base">
                  {nameLoadingA ? (
                    <p className="text-lg font-bold text-[#2f2a24]">Finding place name...</p>
                  ) : (
                    nameA && (
                      <p className="text-lg sm:text-xl font-extrabold text-[#2f2a24] leading-snug">
                        {nameA}
                      </p>
                    )
                  )}
                  {isOutsideA && (
                    <p className="font-bold text-[#b4451f]">
                      Outside Mysuru district
                    </p>
                  )}
                  {hasNoTempA && (
                    <p className="font-bold text-[#b4451f]">
                      No temperature data at this point
                    </p>
                  )}
                  <p className="text-lg font-bold tabular-nums text-[#2f2a24]">
                    {pixelA ? pixelA.latitude : coordsA[0].toFixed(6)},{" "}
                    {pixelA ? pixelA.longitude : coordsA[1].toFixed(6)}
                  </p>
                  <p className="text-2xl sm:text-3xl font-black tabular-nums text-[#2f2a24]">
                    {loadingA
                      ? "Loading..."
                      : pixelA
                      ? typeof pixelA.lst_celsius === "number"
                        ? `${pixelA.lst_celsius} °C`
                        : pixelA.lst_celsius
                      : "Data unavailable"}
                  </p>
                  <p className="text-xl font-extrabold text-[#2f2a24]">
                    {loadingA
                      ? "Loading..."
                      : pixelA
                      ? pixelA.land_cover_class
                      : "Data unavailable"}
                  </p>
                </div>
              )}
            </div>

            {/* Location B */}
            <div className="border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec] p-4 space-y-2">
              <h2 className="text-lg font-black text-[#2f2a24]">Location B</h2>
              {!coordsB ? (
                <p className="text-base text-[#2f2a24]">
                  Click map, search, or use current location.
                </p>
              ) : (
                <div className="space-y-2 text-base">
                  {nameLoadingB ? (
                    <p className="text-lg font-bold text-[#2f2a24]">Finding place name...</p>
                  ) : (
                    nameB && (
                      <p className="text-lg sm:text-xl font-extrabold text-[#2f2a24] leading-snug">
                        {nameB}
                      </p>
                    )
                  )}
                  {isOutsideB && (
                    <p className="font-bold text-[#b4451f]">
                      Outside Mysuru district
                    </p>
                  )}
                  {hasNoTempB && (
                    <p className="font-bold text-[#b4451f]">
                      No temperature data at this point
                    </p>
                  )}
                  <p className="text-lg font-bold tabular-nums text-[#2f2a24]">
                    {pixelB ? pixelB.latitude : coordsB[0].toFixed(6)},{" "}
                    {pixelB ? pixelB.longitude : coordsB[1].toFixed(6)}
                  </p>
                  <p className="text-2xl sm:text-3xl font-black tabular-nums text-[#2f2a24]">
                    {loadingB
                      ? "Loading..."
                      : pixelB
                      ? typeof pixelB.lst_celsius === "number"
                        ? `${pixelB.lst_celsius} °C`
                        : pixelB.lst_celsius
                      : "Data unavailable"}
                  </p>
                  <p className="text-xl font-extrabold text-[#2f2a24]">
                    {loadingB
                      ? "Loading..."
                      : pixelB
                      ? pixelB.land_cover_class
                      : "Data unavailable"}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Difference & Bar Chart */}
          <div className="space-y-3">
            <h2 className="text-base font-black uppercase tracking-wider text-[#2f2a24]">
              Temperature Difference
            </h2>

            {diff === null ? (
              <p className="text-base text-[#2f2a24]">
                {pixelA && pixelB
                  ? "Difference unavailable because one or both locations are outside valid Mysuru coverage."
                  : "Select both Location A and Location B to compare them."}
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-base font-bold text-[#2f2a24]">
                  {diff === 0
                    ? "Location A and Location B have the same surface temperature (0.00 °C difference)."
                    : diff > 0
                    ? `Location A is ${diff.toFixed(2)} °C warmer than Location B.`
                    : `Location B is ${Math.abs(diff).toFixed(2)} °C warmer than Location A.`}
                </p>

                <div className="h-52 w-full bg-[#faf5ec] border-2 border-[#d8c9ae] rounded-[14px] p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#d8c9ae" />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: "#2f2a24", fontSize: 16, fontWeight: 700 }}
                      />
                      <YAxis
                        domain={[20, "auto"]}
                        unit=" °C"
                        tick={{ fill: "#2f2a24", fontSize: 16 }}
                      />
                      <Tooltip
                        formatter={(val: number) => [`${val.toFixed(2)} °C`, "Surface Temp"]}
                      />
                      <Bar dataKey="temp" maxBarSize={64}>
                        {chartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>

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
