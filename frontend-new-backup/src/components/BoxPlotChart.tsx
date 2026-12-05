import { useState } from "react";
import type { ClassLstStats } from "../types/api";

const CLASS_COLORS: Record<string, { fill: string; stroke: string }> = {
  Water: { fill: "rgba(37, 99, 235, 0.25)", stroke: "#2563eb" },
  Vegetation: { fill: "rgba(22, 163, 74, 0.25)", stroke: "#16a34a" },
  "Built-up": { fill: "rgba(220, 38, 38, 0.25)", stroke: "#dc2626" },
  "Bare Soil": { fill: "rgba(217, 119, 6, 0.25)", stroke: "#d97706" },
};

function fmt(val: number | null): string {
  return val === null ? "Data unavailable" : `${val.toFixed(2)} °C`;
}

export function BoxPlotChart({
  classes,
  showP5P95 = false,
}: {
  classes: ClassLstStats[];
  showP5P95?: boolean;
}) {
  const [hovered, setHovered] = useState<ClassLstStats | null>(null);

  const validClasses = classes.filter(
    (c) =>
      c.min !== null &&
      c.max !== null &&
      c.q1 !== null &&
      c.median !== null &&
      c.q3 !== null
  );

  if (validClasses.length === 0) {
    return (
      <div className="p-6 text-base text-[#2f2a24] border-2 border-[#d8c9ae] rounded-[14px]">
        Distribution data unavailable.
      </div>
    );
  }

  const rawMin = Math.min(...validClasses.map((c) => c.min as number));
  const rawMax = Math.max(...validClasses.map((c) => c.max as number));
  const domainMin = Math.floor((rawMin - 2) / 5) * 5;
  const domainMax = Math.ceil((rawMax + 2) / 5) * 5;

  const width = 620;
  const height = 340;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 50;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yScale = (v: number) =>
    padTop + ((domainMax - v) / (domainMax - domainMin)) * plotH;

  const ticks: number[] = [];
  for (let t = domainMin; t <= domainMax; t += 5) {
    ticks.push(t);
  }

  const colW = plotW / classes.length;

  return (
    <div className="relative bg-[#faf5ec] border-2 border-[#d8c9ae] rounded-[14px] p-4">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label="Class-wise Land Surface Temperature Box Plot"
      >
        {ticks.map((t) => {
          const y = yScale(t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#d8c9ae"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 10}
                y={y + 6}
                textAnchor="end"
                className="fill-[#2f2a24] text-[18px] font-medium"
              >
                {t}°C
              </text>
            </g>
          );
        })}

        <line
          x1={padLeft}
          x2={padLeft}
          y1={padTop}
          y2={height - padBottom}
          stroke="#2f2a24"
          strokeWidth={1.5}
        />
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={height - padBottom}
          y2={height - padBottom}
          stroke="#2f2a24"
          strokeWidth={1.5}
        />

        {classes.map((c, idx) => {
          const cx = padLeft + colW * idx + colW / 2;
          const colors = CLASS_COLORS[c.class_name] ?? {
            fill: "rgba(47, 42, 36, 0.15)",
            stroke: "#2f2a24",
          };

          if (
            c.min === null ||
            c.max === null ||
            c.q1 === null ||
            c.median === null ||
            c.q3 === null
          ) {
            return (
              <g key={c.class_name}>
                <text
                  x={cx}
                  y={height - padBottom + 24}
                  textAnchor="middle"
                  className="fill-[#2f2a24] text-[18px] font-bold"
                >
                  {c.class_name}
                </text>
              </g>
            );
          }

          const yMin = yScale(c.min);
          const yMax = yScale(c.max);
          const yQ1 = yScale(c.q1);
          const yQ3 = yScale(c.q3);
          const yMed = yScale(c.median);
          const boxW = Math.min(48, colW * 0.48);

          return (
            <g
              key={c.class_name}
              className="cursor-pointer"
              onMouseEnter={() => setHovered(c)}
              onMouseLeave={() => setHovered(null)}
            >
              <rect
                x={padLeft + colW * idx}
                y={padTop}
                width={colW}
                height={plotH}
                fill="transparent"
              />

              <line x1={cx} x2={cx} y1={yMax} y2={yMin} stroke={colors.stroke} strokeWidth={2} />
              <line x1={cx - 10} x2={cx + 10} y1={yMax} y2={yMax} stroke={colors.stroke} strokeWidth={2} />
              <line x1={cx - 10} x2={cx + 10} y1={yMin} y2={yMin} stroke={colors.stroke} strokeWidth={2} />

              {showP5P95 && c.p5 !== null && c.p95 !== null && (
                <>
                  <line
                    x1={cx - 14}
                    x2={cx + 14}
                    y1={yScale(c.p95)}
                    y2={yScale(c.p95)}
                    stroke={colors.stroke}
                    strokeWidth={1.75}
                    strokeDasharray="3 2"
                  />
                  <line
                    x1={cx - 14}
                    x2={cx + 14}
                    y1={yScale(c.p5)}
                    y2={yScale(c.p5)}
                    stroke={colors.stroke}
                    strokeWidth={1.75}
                    strokeDasharray="3 2"
                  />
                </>
              )}

              <rect
                x={cx - boxW / 2}
                y={yQ3}
                width={boxW}
                height={Math.max(2, yQ1 - yQ3)}
                fill={colors.fill}
                stroke={colors.stroke}
                strokeWidth={2}
              />

              <line
                x1={cx - boxW / 2}
                x2={cx + boxW / 2}
                y1={yMed}
                y2={yMed}
                stroke="#2f2a24"
                strokeWidth={2.5}
              />

              {c.mean !== null && (
                <polygon
                  points={`${cx},${yScale(c.mean) - 5} ${cx + 5},${yScale(c.mean)} ${cx},${yScale(c.mean) + 5} ${cx - 5},${yScale(c.mean)}`}
                  fill="#2f2a24"
                />
              )}

              <text
                x={cx}
                y={height - padBottom + 24}
                textAnchor="middle"
                className="fill-[#2f2a24] text-[18px] font-bold"
              >
                {c.class_name}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-base text-[#2f2a24]">
        <span className="inline-flex items-center gap-2">
          <span className="w-4 h-4 border-2 border-[#2f2a24] bg-[#efe5d3] inline-block" />
          IQR (Q1–Q3)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 h-0.5 bg-[#2f2a24] inline-block" />
          Median
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rotate-45 bg-[#2f2a24] inline-block" />
          Mean
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 h-0.5 border-t-2 border-[#2f2a24] inline-block" />
          Min–Max
        </span>
        {showP5P95 && (
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-[#2f2a24] inline-block" />
            P5 / P95
          </span>
        )}
      </div>

      {hovered && (
        <div className="mt-3 border-2 border-[#d8c9ae] rounded-[14px] bg-[#efe5d3] px-4 py-3 text-base text-[#2f2a24] flex flex-wrap gap-x-5 gap-y-1">
          <span className="font-black">{hovered.class_name}</span>
          <span>Mean: {fmt(hovered.mean)}</span>
          <span>Median: {fmt(hovered.median)}</span>
          <span>Q1–Q3: {fmt(hovered.q1)} – {fmt(hovered.q3)}</span>
          {showP5P95 && (
            <span>P5–P95: {fmt(hovered.p5)} – {fmt(hovered.p95)}</span>
          )}
          <span>Min–Max: {fmt(hovered.min)} – {fmt(hovered.max)}</span>
        </div>
      )}
    </div>
  );
}
