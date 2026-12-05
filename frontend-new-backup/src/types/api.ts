export interface LandCoverClass {
  id: number;
  name: string;
}

export interface MapMetadata {
  bounds_4326: [[number, number], [number, number]];
  lst_min: number;
  lst_max: number;
  lst_min_exact: number;
  lst_max_exact: number;
  valid_pixel_count: number;
  landcover_classes: LandCoverClass[];
}

export interface PixelData {
  latitude: number;
  longitude: number;
  lst_celsius: number | string;
  land_cover_class: string;
  land_cover_id: number | null;
  ndvi: string;
  ndbi: string;
  ndwi: string;
}

export interface ClassLstStats {
  class_id: number;
  class_name: string;
  count: number;
  area_km2: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  q1: number | null;
  q3: number | null;
  p5: number | null;
  p95: number | null;
  std: number | null;
}

export interface TemperatureAnalysisResponse {
  label: string;
  total_valid_pixels: number;
  classes: ClassLstStats[];
}

export interface UniformCellsResponse {
  label: string;
  purity_threshold: number;
  total_uniform_pixels: number;
  classes: ClassLstStats[];
}

export interface PerClassValidationMetric {
  class_name: string;
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

export interface V3ValidationMetrics {
  label: string;
  total_points: number;
  overall_accuracy: number;
  overall_accuracy_pct: number;
  macro_f1: number;
  kappa: number;
  classes: string[];
  confusion_matrix: number[][];
  per_class: PerClassValidationMetric[];
}

export interface V2TestModelResult {
  model: string;
  overall_accuracy_pct: number;
  kappa: number;
  macro_f1: number;
}

export interface ModelEvaluationResponse {
  v3_validation: V3ValidationMetrics;
  v3_test_metrics: unknown | null;
  v3_test_note: string;
  v2_test_results: V2TestModelResult[];
}

export interface SuhiScopeMetrics {
  cells_scope: string;
  urban_mean_lst: number;
  rural_mean_lst: number;
  difference_lst: number;
  regime: string;
  urban_cells: number;
  rural_cells: number;
  urban_area_km2: number;
  rural_area_km2: number;
}

export interface SuhiCompositionRow {
  zone: string;
  land_cover: string;
  cells: number;
  area_km2: number;
  mean_lst: number;
}

export interface SuhiDistanceRow {
  distance: string;
  land_cover: string;
  pixels: number;
  area_km2: number;
  mean_lst: number;
  median_lst: number;
  mean_elevation_m: number;
}

export interface SuhiAnalysisResponse extends SuhiScopeMetrics {
  high_purity: SuhiScopeMetrics | null;
  composition: SuhiCompositionRow[];
  rural_distance: SuhiDistanceRow[];
  zones_image_available: boolean;
  zones_image_url: string;
}

export interface DownloadItem {
  id: string;
  label: string;
  category: string;
  size_bytes: number;
  url: string;
}

export interface DownloadsResponse {
  items: DownloadItem[];
}
