import type {
  DownloadsResponse,
  MapMetadata,
  ModelEvaluationResponse,
  PixelData,
  SuhiAnalysisResponse,
  TemperatureAnalysisResponse,
  UniformCellsResponse,
} from "../types/api";

const API_BASE = "/api";

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function getMapMetadata(): Promise<MapMetadata> {
  return fetchJson<MapMetadata>("/map/metadata");
}

export function getMapBoundary(): Promise<GeoJSON.FeatureCollection> {
  return fetchJson<GeoJSON.FeatureCollection>("/map/boundary");
}

export function getPixelData(lat: number, lon: number): Promise<PixelData> {
  return fetchJson<PixelData>(
    `/map/pixel?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`
  );
}

export function getPixelCsvUrl(lat: number, lon: number): string {
  return `${API_BASE}/map/pixel/csv?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
}

export function getLstOverlayUrl(minLst: number, maxLst: number): string {
  return `${API_BASE}/map/overlay/lst.png?min_lst=${encodeURIComponent(minLst)}&max_lst=${encodeURIComponent(maxLst)}`;
}

export function getLandCoverOverlayUrl(): string {
  return `${API_BASE}/map/overlay/landcover.png`;
}

export function getTemperatureAnalysis(): Promise<TemperatureAnalysisResponse> {
  return fetchJson<TemperatureAnalysisResponse>("/analysis/temperature");
}

export function getUniformCellsAnalysis(): Promise<UniformCellsResponse> {
  return fetchJson<UniformCellsResponse>("/analysis/uniform-cells");
}

export function getModelEvaluation(): Promise<ModelEvaluationResponse> {
  return fetchJson<ModelEvaluationResponse>("/analysis/model-evaluation");
}

export function getSuhiAnalysis(): Promise<SuhiAnalysisResponse> {
  return fetchJson<SuhiAnalysisResponse>("/analysis/suhi");
}

export function getDownloadsCatalog(): Promise<DownloadsResponse> {
  return fetchJson<DownloadsResponse>("/downloads");
}
