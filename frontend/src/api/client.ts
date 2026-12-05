import type { PixelSample } from '../types';

export async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Request failed (${res.status}): ${url}`);
  }
  return res.json() as Promise<T>;
}

export interface MapMetaResponse {
  available: boolean;
  bounds: [[number, number], [number, number]] | null;
  lst_min: number | null;
  lst_max: number | null;
  boundary_label: string;
  boundary_geojson: GeoJSON.GeoJsonObject | null;
}

export async function fetchMapMeta(): Promise<MapMetaResponse> {
  return fetchJson<MapMetaResponse>('/api/map/meta');
}

export async function sampleMapPixel(lat: number, lng: number): Promise<PixelSample> {
  return fetchJson<PixelSample>(`/api/map/sample?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
}
