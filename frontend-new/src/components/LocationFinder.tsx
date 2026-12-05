import { useEffect, useRef, useState } from "react";
import type { MapMetadata } from "../types/api";
import {
  parseLatLonInput,
  searchPhotonSuggestions,
  type SearchSuggestion,
} from "../utils/locationSearch";

interface LocationFinderProps {
  metadata: MapMetadata | null;
  onResetView?: () => void;
  onSelectLocation: (
    lat: number,
    lon: number,
    options: { name?: string; accuracy?: number | null }
  ) => void;
  heading?: string;
  showHeader?: boolean;
  geoVariant?: "filled" | "outline";
  extraAction?: React.ReactNode;
}

export function LocationFinder({
  metadata,
  onResetView,
  onSelectLocation,
  heading = "Find Location",
  showHeader = true,
  geoVariant = "filled",
  extraAction,
}: LocationFinderProps) {
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(0);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [geoLoading, setGeoLoading] = useState<boolean>(false);
  const [geoAccuracy, setGeoAccuracy] = useState<number | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const suggestSeqRef = useRef<number>(0);
  const userTypedRef = useRef<boolean>(false);

  // Close suggestions on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Photon live suggestions: only while typing, >= 3 chars, 400 ms debounce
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
    setSearchQuery(item.label);
    setSuggestions([]);
    setIsOpen(false);
    setSearchError(null);
    setGeoAccuracy(null);
    setGeoError(null);
    onSelectLocation(item.lat, item.lon, { name: item.label, accuracy: null });
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (!raw) return;

    setSearchError(null);
    setGeoAccuracy(null);
    setGeoError(null);

    // 1. Check coordinates "latitude, longitude"
    const parsed = parseLatLonInput(raw);
    if (parsed) {
      userTypedRef.current = false;
      setIsOpen(false);
      setSuggestions([]);
      if (parsed.valid) {
        onSelectLocation(parsed.lat, parsed.lon, { accuracy: null });
        return;
      }
      setSearchError(
        "Coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180)."
      );
      return;
    }

    // 2. If suggestions are open, select highlighted or first result
    if (isOpen && suggestions.length > 0) {
      const target = suggestions[highlightedIdx] ?? suggestions[0];
      chooseSuggestion(target);
      return;
    }

    // 3. Otherwise query Photon on submit and select first match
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
    setGeoAccuracy(null);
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
        const acc = Math.round(pos.coords.accuracy);
        setGeoAccuracy(acc);
        onSelectLocation(pos.coords.latitude, pos.coords.longitude, {
          accuracy: acc,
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

  return (
    <div ref={containerRef} className="space-y-4">
      {showHeader && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-black uppercase tracking-wider text-[#2f2a24]">
            {heading}
          </h2>
          {metadata && onResetView && (
            <button
              type="button"
              onClick={onResetView}
              className="text-base font-bold text-[#2f2a24] bg-[#faf5ec] border-2 border-[#d8c9ae] rounded-[14px] px-4 py-1.5 cursor-pointer hover:border-[#b4451f]"
            >
              Reset View
            </button>
          )}
        </div>
      )}

      <div className="relative">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-2">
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
            className="flex-1 min-w-[200px] bg-[#faf5ec] text-[#2f2a24] text-base px-4 py-2.5 rounded-[14px] border-2 border-[#d8c9ae] focus:outline-none focus:border-[#b4451f]"
          />
          <button
            type="submit"
            disabled={searchLoading}
            className="bg-[#b4451f] text-white text-base font-bold px-5 py-2.5 rounded-[14px] border-2 border-[#b4451f] hover:opacity-90 transition-opacity cursor-pointer"
          >
            {searchLoading ? "Searching…" : "Search"}
          </button>
        </form>

        {isOpen && suggestions.length > 0 && (
          <ul
            role="listbox"
            className="absolute left-0 right-0 mt-1.5 z-[700] border-2 border-[#d8c9ae] rounded-[14px] bg-[#faf5ec] divide-y divide-[#d8c9ae] max-h-64 overflow-y-auto"
          >
            {suggestions.map((item, idx) => (
              <li key={item.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    chooseSuggestion(item);
                  }}
                  className={`w-full text-left px-4 py-2.5 text-base text-[#2f2a24] cursor-pointer ${
                    idx === highlightedIdx ? "bg-[#efe5d3] font-bold" : "hover:bg-[#efe5d3]"
                  }`}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={geoLoading}
            className={`text-base font-bold px-5 py-2.5 rounded-[14px] border-2 transition-colors cursor-pointer ${
              geoVariant === "outline"
                ? "bg-[#faf5ec] text-[#2f2a24] border-[#d8c9ae] hover:border-[#b4451f]"
                : "bg-[#b4451f] text-white border-[#b4451f] hover:opacity-90"
            }`}
          >
            {geoLoading ? "Locating…" : "Use My Current Location"}
          </button>
          {extraAction}
        </div>
        <span className="text-base text-[#2f2a24]">
          Search by Photon (OpenStreetMap)
        </span>
      </div>

      {searchError && (
        <p className="text-base font-bold text-[#2f2a24] bg-[#faf5ec] border-2 border-[#d8c9ae] rounded-[14px] p-3">
          {searchError}
        </p>
      )}

      {geoError && (
        <p className="text-base font-bold text-[#2f2a24] bg-[#faf5ec] border-2 border-[#d8c9ae] rounded-[14px] p-3">
          {geoError}
        </p>
      )}

      {geoAccuracy !== null && (
        <p className="text-base font-bold text-[#2f2a24]">
          Reported location accuracy: ±{geoAccuracy} m
        </p>
      )}
    </div>
  );
}
