import type { MapMetadata } from "../types/api";

export interface PhotonFeature {
  type: "Feature";
  geometry: {
    type: "Point";
    coordinates: [number, number]; // [lon, lat]
  };
  properties: {
    osm_id?: number;
    name?: string;
    street?: string;
    locality?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

export interface SearchSuggestion {
  id: string;
  label: string;
  lat: number;
  lon: number;
}

export function formatPhotonLabel(feature: PhotonFeature): string {
  const p = feature.properties;
  const parts = [
    p.name,
    p.street,
    p.locality,
    p.city || p.district || p.county,
    p.state,
  ].filter((v, idx, arr): v is string => Boolean(v && v.trim()) && arr.indexOf(v) === idx);
  return parts.length > 0 ? parts.join(", ") : "Unnamed location";
}

export async function searchPhotonSuggestions(
  query: string,
  metadata: MapMetadata | null
): Promise<SearchSuggestion[]> {
  const bounds = metadata?.bounds_4326;
  const south = bounds ? bounds[0][0] : 11.72;
  const west = bounds ? bounds[0][1] : 75.9;
  const north = bounds ? bounds[1][0] : 12.66;
  const east = bounds ? bounds[1][1] : 77.13;

  const centerLat = (south + north) / 2;
  const centerLon = (west + east) / 2;

  const url =
    `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}` +
    `&lang=en&limit=6&lat=${centerLat}&lon=${centerLon}` +
    `&bbox=${west},${south},${east},${north}`;

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error("Photon search failed");
  }
  const data = (await res.json()) as { features?: PhotonFeature[] };
  const features = data.features ?? [];

  return features.map((f, idx) => ({
    id: `${f.properties.osm_id ?? idx}-${f.geometry.coordinates[0]}-${f.geometry.coordinates[1]}`,
    label: formatPhotonLabel(f),
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
  }));
}

export function parseLatLonInput(
  raw: string
): { lat: number; lon: number; valid: boolean } | null {
  const match = raw.match(
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/
  );
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  const valid = lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
  return { lat, lon, valid };
}

function pointInRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 0.0) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygonCoords(
  lon: number,
  lat: number,
  rings: number[][][]
): boolean {
  if (rings.length === 0 || !pointInRing(lon, lat, rings[0])) {
    return false;
  }
  for (let i = 1; i < rings.length; i++) {
    if (pointInRing(lon, lat, rings[i])) {
      return false;
    }
  }
  return true;
}

/**
 * Check whether (lat, lon) falls inside the Mysuru GeoJSON boundary polygon(s).
 * Returns null if the boundary has not loaded yet.
 */
export function isPointInMysuruBoundary(
  lat: number,
  lon: number,
  boundary: GeoJSON.FeatureCollection | null
): boolean | null {
  if (!boundary || !boundary.features || boundary.features.length === 0) {
    return null;
  }
  for (const feature of boundary.features) {
    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === "Polygon") {
      if (pointInPolygonCoords(lon, lat, geom.coordinates)) {
        return true;
      }
    } else if (geom.type === "MultiPolygon") {
      for (const poly of geom.coordinates) {
        if (pointInPolygonCoords(lon, lat, poly)) {
          return true;
        }
      }
    }
  }
  return false;
}

export function getEnglishPlaceName(item: {
  display_name?: string;
  name?: string;
  namedetails?: Record<string, string>;
}): string | null {
  const nd = item.namedetails;
  if (nd) {
    if (nd["name:en"]) return nd["name:en"];
    if (nd["int_name"]) return nd["int_name"];
  }
  if (item.display_name && item.display_name.trim().length > 0) {
    return item.display_name;
  }
  if (item.name && item.name.trim().length > 0) {
    return item.name;
  }
  return null;
}

let lastReverseRequestMs = 0;

export async function reverseGeocodeNominatim(
  lat: number,
  lon: number,
  isStale: () => boolean
): Promise<string | null> {
  const now = Date.now();
  const waitMs = Math.max(0, 1000 - (now - lastReverseRequestMs));
  if (waitMs > 0) {
    await new Promise((resolve) => window.setTimeout(resolve, waitMs));
  }
  if (isStale()) return null;

  lastReverseRequestMs = Date.now();
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=en&namedetails=1&lat=${encodeURIComponent(
    lat
  )}&lon=${encodeURIComponent(lon)}`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "Accept-Language": "en",
    },
  });
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as {
    error?: string;
    display_name?: string;
    name?: string;
    namedetails?: Record<string, string>;
  };
  if (data.error) {
    return null;
  }
  return getEnglishPlaceName(data);
}
