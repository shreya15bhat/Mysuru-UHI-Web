import { useEffect, useRef, useState } from "react";
import { ImageOverlay, MapContainer, TileLayer, useMap } from "react-leaflet";
import {
  getLstOverlayUrl,
  getMapMetadata,
} from "../api/client";
import type { AppRoute } from "../router";
import type { MapMetadata } from "../types/api";
import {
  parseLatLonInput,
  searchPhotonSuggestions,
  type SearchSuggestion,
} from "../utils/locationSearch";
import type { ActiveLayer } from "./MapCanvas";

export interface ExploreIntent {
  lat?: number;
  lon?: number;
  name?: string | null;
  accuracy?: number | null;
  layer?: ActiveLayer;
}

interface OverviewProps {
  onNavigate: (route: AppRoute, intent?: ExploreIntent) => void;
}

function BackgroundFitBounds({
  bounds,
}: {
  bounds: [[number, number], [number, number]] | null;
}) {
  const map = useMap();
  const fittedRef = useRef(false);

  useEffect(() => {
    if (bounds && !fittedRef.current) {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [10, 10] });
      fittedRef.current = true;
    }
  }, [bounds, map]);

  return null;
}

export function Overview({ onNavigate }: OverviewProps) {
  const [metadata, setMetadata] = useState<MapMetadata | null>(null);

  // Photon search state
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(0);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [geoLoading, setGeoLoading] = useState<boolean>(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const suggestSeqRef = useRef<number>(0);
  const userTypedRef = useRef<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    getMapMetadata()
      .then((meta) => {
        if (!cancelled) setMetadata(meta);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  // Close suggestions on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Photon live suggestions while typing (>= 3 chars, 400 ms debounce)
  useEffect(() => {
    if (!userTypedRef.current) return;

    const trimmed = searchQuery.trim();
    const parsed = parseLatLonInput(trimmed);
    if (trimmed.length < 3 || parsed !== null) {
      suggestSeqRef.current += 1;
      setSuggestions([]);
      setIsOpen(false);
      setSearchLoading(false);
      return;
    }

    const seq = ++suggestSeqRef.current;
    const timer = window.setTimeout(() => {
      setSearchLoading(true);
      setSearchError(null);
      searchPhotonSuggestions(trimmed, metadata)
        .then((items) => {
          if (suggestSeqRef.current !== seq) return;
          setSuggestions(items);
          setHighlightedIdx(0);
          setIsOpen(items.length > 0);
        })
        .catch(() => {
          if (suggestSeqRef.current !== seq) return;
          setSuggestions([]);
          setIsOpen(false);
        })
        .finally(() => {
          if (suggestSeqRef.current === seq) {
            setSearchLoading(false);
          }
        });
    }, 400);

    return () => window.clearTimeout(timer);
  }, [searchQuery, metadata]);

  const chooseSuggestion = (item: SearchSuggestion) => {
    userTypedRef.current = false;
    suggestSeqRef.current += 1;
    setIsOpen(false);
    setSuggestions([]);
    onNavigate("/explore", {
      lat: item.lat,
      lon: item.lon,
      name: item.label,
    });
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (!raw) return;

    setSearchError(null);
    setGeoError(null);

    const parsed = parseLatLonInput(raw);
    if (parsed) {
      userTypedRef.current = false;
      setIsOpen(false);
      setSuggestions([]);
      if (parsed.valid) {
        onNavigate("/explore", { lat: parsed.lat, lon: parsed.lon });
        return;
      }
      setSearchError(
        "Coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180)."
      );
      return;
    }

    if (isOpen && suggestions.length > 0) {
      const target = suggestions[highlightedIdx] ?? suggestions[0];
      chooseSuggestion(target);
      return;
    }

    userTypedRef.current = false;
    const seq = ++suggestSeqRef.current;
    setSearchLoading(true);
    try {
      const items = await searchPhotonSuggestions(raw, metadata);
      if (suggestSeqRef.current !== seq) return;
      if (items.length === 0) {
        setSearchError("Location not found in the Mysuru area.");
        setIsOpen(false);
      } else {
        chooseSuggestion(items[0]);
      }
    } catch {
      if (suggestSeqRef.current === seq) {
        setSearchError("Unable to search places right now. Please try again.");
      }
    } finally {
      if (suggestSeqRef.current === seq) {
        setSearchLoading(false);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      userTypedRef.current = false;
      setIsOpen(false);
      return;
    }
    if (!isOpen || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        prev === 0 ? suggestions.length - 1 : prev - 1
      );
    }
  };

  const handleUseCurrentLocation = () => {
    setGeoError(null);
    setSearchError(null);
    userTypedRef.current = false;
    setIsOpen(false);

    if (!navigator.geolocation) {
      setGeoError("Current location is not supported by this browser.");
      return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        onNavigate("/explore", {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        });
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError("Location permission denied.");
        } else {
          setGeoError("Unable to determine your current location.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const lstOverlayUrl = metadata
    ? getLstOverlayUrl(metadata.lst_min, metadata.lst_max)
    : null;

  return (
    <section className="relative flex-1 flex flex-col justify-center items-center overflow-hidden min-h-[600px] lg:h-full bg-[#2f2a24]">
      {/* Live Full-Screen Satellite + Temperature Map Background */}
      <div className="absolute inset-0 z-[1] pointer-events-none">
        <MapContainer
          center={[12.26, 76.62]}
          zoom={10}
          className="w-full h-full"
          zoomControl={false}
          attributionControl={false}
          dragging={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          boxZoom={false}
          keyboard={false}
        >
          <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" />
          <BackgroundFitBounds bounds={metadata?.bounds_4326 ?? null} />
          {metadata && lstOverlayUrl && (
            <ImageOverlay
              url={lstOverlayUrl}
              bounds={metadata.bounds_4326}
              opacity={0.78}
            />
          )}
        </MapContainer>
      </div>

      {/* Subtle Dark Scrim for Text Contrast */}
      <div
        className="absolute inset-0 z-[2] pointer-events-none"
        style={{ backgroundColor: "rgba(24, 20, 16, 0.45)" }}
      />

      {/* Centered Hero Content */}
      <div className="relative z-[10] w-full max-w-[980px] mx-auto px-4 sm:px-8 py-8 flex flex-col items-center text-center gap-5">
        <h1
          className="text-4xl sm:text-6xl lg:text-[76px] font-extrabold tracking-tight text-[#faf5ec] leading-[1.02]"
          style={{ textShadow: "0 2px 18px rgba(0, 0, 0, 0.45)" }}
        >
          Mysuru Urban Heat Explorer
        </h1>

        <h2
          className="text-xl sm:text-2xl font-bold text-[#efe5d3]"
          style={{ textShadow: "0 1px 10px rgba(0, 0, 0, 0.45)" }}
        >
          Check Surface Heat at Any Location
        </h2>

        {/* Pill Search Bar */}
        <div ref={searchContainerRef} className="relative w-full max-w-[740px]">
          <form
            onSubmit={handleSearchSubmit}
            className="w-full bg-[#faf5ec] rounded-full p-1.5 pl-6 flex items-center gap-2 border-2 border-[#d8c9ae]"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                userTypedRef.current = true;
                setSearchQuery(e.target.value);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Place name or latitude, longitude"
              aria-label="Search place name or latitude, longitude"
              autoComplete="off"
              className="flex-1 min-w-0 bg-transparent text-[#2f2a24] text-base sm:text-lg focus:outline-none"
            />
            <button
              type="submit"
              disabled={searchLoading}
              className="bg-[#b4451f] text-white text-base sm:text-lg font-extrabold px-6 sm:px-8 py-3 rounded-full hover:opacity-90 transition-opacity cursor-pointer shrink-0"
            >
              {searchLoading ? "Searching…" : "Search"}
            </button>
          </form>

          {isOpen && suggestions.length > 0 && (
            <ul
              role="listbox"
              className="absolute left-0 right-0 mt-2 z-[50] border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec] divide-y divide-[#d8c9ae] max-h-60 overflow-y-auto text-left"
            >
              {suggestions.map((item, idx) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      chooseSuggestion(item);
                    }}
                    className={`w-full text-left px-5 py-2.5 text-base text-[#2f2a24] cursor-pointer ${
                      idx === highlightedIdx
                        ? "bg-[#efe5d3] font-bold"
                        : "hover:bg-[#efe5d3]"
                    }`}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {searchError && (
          <p className="text-base font-bold text-[#2f2a24] bg-[#faf5ec] border-2 border-[#d8c9ae] rounded-[14px] px-4 py-2.5">
            {searchError}
          </p>
        )}

        {geoError && (
          <p className="text-base font-bold text-[#2f2a24] bg-[#faf5ec] border-2 border-[#d8c9ae] rounded-[14px] px-4 py-2.5">
            {geoError}
          </p>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={geoLoading}
            className="bg-[#faf5ec] text-[#2f2a24] text-base font-bold px-6 py-3 rounded-[14px] border-2 border-[#d8c9ae] hover:border-[#b4451f] transition-colors cursor-pointer"
          >
            {geoLoading ? "Locating…" : "Use My Current Location"}
          </button>

          <a
            href="/explore"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/explore");
            }}
            className="inline-block bg-[#b4451f] text-white text-base font-extrabold px-7 py-3 rounded-[14px] border-2 border-[#b4451f] hover:opacity-90 transition-opacity"
          >
            Explore Map
          </a>
        </div>
      </div>
    </section>
  );
}
