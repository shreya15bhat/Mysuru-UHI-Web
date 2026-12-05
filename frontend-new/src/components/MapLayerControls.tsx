import type { MapMetadata } from "../types/api";
import type { ActiveLayer } from "./MapCanvas";

const LANDCOVER_LEGEND = [
  { name: "Water", color: "#2563eb" },
  { name: "Vegetation", color: "#16a34a" },
  { name: "Built-up", color: "#dc2626" },
  { name: "Bare Soil", color: "#d97706" },
];

interface MapLayerControlsProps {
  metadata: MapMetadata | null;
  activeLayer: ActiveLayer;
  onChangeLayer: (layer: ActiveLayer) => void;
  layerOpacity: number;
  onChangeOpacity: (opacity: number) => void;
  showBoundary: boolean;
  onChangeBoundary: (show: boolean) => void;
  lstRange?: [number, number] | null;
  onChangeLstRange?: (range: [number, number]) => void;
}

export function MapLayerControls({
  metadata,
  activeLayer,
  onChangeLayer,
  layerOpacity,
  onChangeOpacity,
  showBoundary,
  onChangeBoundary,
  lstRange,
  onChangeLstRange,
}: MapLayerControlsProps) {
  const minVal = metadata?.lst_min ?? null;
  const maxVal = metadata?.lst_max ?? null;
  const midVal =
    minVal !== null && maxVal !== null
      ? Number(((minVal + maxVal) / 2).toFixed(2))
      : null;

  const isFiltered =
    metadata !== null &&
    lstRange !== null &&
    lstRange !== undefined &&
    (Math.abs(lstRange[0] - metadata.lst_min) > 0.05 ||
      Math.abs(lstRange[1] - metadata.lst_max) > 0.05);

  return (
    <>
      <div className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-black uppercase tracking-wider text-[#2f2a24] mb-3">
            Map Layer
          </h2>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "map", label: "Map" },
                { id: "lst", label: "Temperature" },
                { id: "landcover", label: "Land Cover" },
                { id: "satellite", label: "Satellite" },
              ] as const
            ).map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => onChangeLayer(layer.id)}
                className={`py-2.5 px-4 text-base font-bold rounded-[14px] border-2 cursor-pointer transition-colors ${
                  activeLayer === layer.id
                    ? "bg-[#b4451f] text-white border-[#b4451f]"
                    : "bg-[#faf5ec] text-[#2f2a24] border-[#d8c9ae] hover:bg-[#efe5d3]"
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>
        </div>

        {(activeLayer === "lst" || activeLayer === "landcover") && (
          <div>
            <div className="flex justify-between text-base font-bold text-[#2f2a24] mb-1">
              <span>Layer opacity</span>
              <span className="tabular-nums">{layerOpacity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={layerOpacity}
              onChange={(e) => onChangeOpacity(Number(e.target.value))}
              className="bw-slider"
              aria-label="Map layer opacity"
            />
          </div>
        )}

        <label className="flex items-center gap-3 text-base cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showBoundary}
            onChange={(e) => onChangeBoundary(e.target.checked)}
            className="w-5 h-5 accent-[#b4451f] cursor-pointer"
          />
          <span className="font-bold text-[#2f2a24]">
            Mysuru study boundary
          </span>
        </label>
      </div>

      {activeLayer === "lst" && metadata && lstRange && onChangeLstRange && (
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black uppercase tracking-wider text-[#2f2a24]">
              Temperature Filter
            </h2>
            {isFiltered && (
              <button
                type="button"
                onClick={() => onChangeLstRange([metadata.lst_min, metadata.lst_max])}
                className="text-base font-bold text-[#b4451f] underline underline-offset-4 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-base font-bold text-[#2f2a24] mb-1">
                <span>Minimum</span>
                <span className="tabular-nums">{lstRange[0].toFixed(2)} °C</span>
              </div>
              <input
                type="range"
                min={metadata.lst_min}
                max={metadata.lst_max}
                step={0.1}
                value={lstRange[0]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  onChangeLstRange([Math.min(v, lstRange[1]), lstRange[1]]);
                }}
                className="bw-slider"
                aria-label="Minimum surface temperature"
              />
            </div>

            <div>
              <div className="flex justify-between text-base font-bold text-[#2f2a24] mb-1">
                <span>Maximum</span>
                <span className="tabular-nums">{lstRange[1].toFixed(2)} °C</span>
              </div>
              <input
                type="range"
                min={metadata.lst_min}
                max={metadata.lst_max}
                step={0.1}
                value={lstRange[1]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  onChangeLstRange([lstRange[0], Math.max(v, lstRange[0])]);
                }}
                className="bw-slider"
                aria-label="Maximum surface temperature"
              />
            </div>
          </div>
        </div>
      )}

      {(activeLayer === "lst" || activeLayer === "landcover") && (
        <div className="p-5">
          <h2 className="text-base font-black uppercase tracking-wider text-[#2f2a24] mb-2">
            Legend
          </h2>

          {activeLayer === "lst" && minVal !== null && maxVal !== null && midVal !== null && (
            <div>
              <div
                className="h-4 w-full border border-[#d8c9ae] rounded-[14px]"
                style={{
                  background:
                    "linear-gradient(90deg, #2563eb 0%, #06b6d4 25%, #facc15 50%, #f97316 75%, #b91c1c 100%)",
                }}
              />
              <div className="flex justify-between text-base font-bold tabular-nums text-[#2f2a24] mt-1.5">
                <span>{minVal.toFixed(1)} °C</span>
                <span>{midVal.toFixed(1)} °C</span>
                <span>{maxVal.toFixed(1)} °C</span>
              </div>
              <p className="text-base text-[#2f2a24] mt-2">
                Daytime land surface temperature, not air temperature.
              </p>
            </div>
          )}

          {activeLayer === "landcover" && (
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {LANDCOVER_LEGEND.map((item) => (
                  <div key={item.name} className="flex items-center gap-2">
                    <span
                      className="w-5 h-5 border border-[#d8c9ae] shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-base font-bold text-[#2f2a24]">
                      {item.name}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-base text-[#2f2a24] mt-2">
                Estimated land cover. Built-up and bare soil are sometimes confused.
              </p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
