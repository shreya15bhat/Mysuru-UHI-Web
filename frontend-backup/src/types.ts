export type LandCoverClass = 'Water' | 'Vegetation' | 'Built-up' | 'Bare Soil';

export interface ClassAreaRow {
  class_name: LandCoverClass;
  class_code: number;
  pixels_30m: number | null;
  area_km2: number | null;
  percentage: number | null;
}

export interface ClasswiseLstRow {
  class_name: LandCoverClass;
  pixels: number | null;
  area_km2: number | null;
  mean_lst: number | null;
  median_lst: number | null;
  min_lst: number | null;
  max_lst: number | null;
  sd_lst: number | null;
}

export interface UniformCellStatsRow {
  class_name: LandCoverClass;
  sample_count: number;
  area_km2: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  min: number;
  max: number;
}

export interface PixelSample {
  latitude: number;
  longitude: number;
  lst_celsius: number | null;
  land_cover: LandCoverClass | null;
  ndvi: number | null;
  ndbi: number | null;
  ndwi: number | null;
  is_nodata: boolean;
}

export interface ConfusionMatrixData {
  labels: string[];
  matrix: number[][];
}

export interface ValidationMetrics {
  accuracy: number;
  macro_f1: number;
  kappa: number;
  sample_count: number;
  source_label: string;
  confusion_matrix: ConfusionMatrixData;
}
