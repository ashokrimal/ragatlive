"use client";

import { getActiveCountryPack } from "@/data/countries";
import {
  districtMapPosition,
  mapViewBox,
  outlinePoints,
} from "@/shared/request-map";

/**
 * Real administrative map for the active country pack. Nepal uses district
 * outlines from OpenTechCommunity's map-of-nepal (CC BY 4.0); packs without
 * region data fall back to their country outline.
 */
function regionBounds(path: string) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pair of path.split(" ")) {
    const [x, y] = pair.split(",").map(Number);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

export function CountryMapSvg({
  selectedDistrict,
  marker = false,
  zoom = false,
  label,
}: {
  selectedDistrict?: string;
  marker?: boolean;
  zoom?: boolean;
  label?: string;
}) {
  const pack = getActiveCountryPack();
  const view = mapViewBox(pack);
  const regions = pack.map?.regions ?? [];
  const outline = outlinePoints(pack);
  const point = marker && selectedDistrict
    ? districtMapPosition(selectedDistrict, pack)
    : null;
  const selectedRegion = regions.find((region) => region.name === selectedDistrict);

  let box = { x: 0, y: 0, width: view.width, height: view.height };
  if (zoom && selectedRegion) {
    const bounds = regionBounds(selectedRegion.path);
    const aspect = view.height / view.width;
    const districtWidth = bounds.maxX - bounds.minX;
    const districtHeight = bounds.maxY - bounds.minY;
    let width = Math.max(districtWidth * 2.8, 110);
    if (width * aspect < districtHeight * 2) width = (districtHeight * 2) / aspect;
    width = Math.min(width, view.width);
    const height = Math.min(width * aspect, view.height);
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;
    box = {
      x: Math.max(0, Math.min(centerX - width / 2, view.width - width)),
      y: Math.max(0, Math.min(centerY - height / 2, view.height - height)),
      width,
      height,
    };
  }

  return (
    <svg
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {regions.length === 0 && (
        <polygon
          points={outline}
          fill="#eef4e9"
          stroke="#9aae94"
          strokeWidth="0.8"
          vectorEffect="non-scaling-stroke"
        />
      )}

      {regions.map((region) => {
        const selected = region.name === selectedDistrict;
        return (
          <path
            key={region.name}
            d={`M${region.path}Z`}
            fill={selected ? "#f6d7d3" : "#eef4e9"}
            stroke={selected ? "#b42318" : "#c2cebb"}
            strokeWidth={selected ? 1.4 : 0.6}
            vectorEffect="non-scaling-stroke"
          />
        );
      })}

      {point && (
        <>
          <circle
            cx={(point.left / 100) * view.width}
            cy={(point.top / 100) * view.height}
            r="13"
            fill="#b42318"
            fillOpacity="0.16"
          />
          <circle
            cx={(point.left / 100) * view.width}
            cy={(point.top / 100) * view.height}
            r="5"
            fill="#b42318"
            stroke="#ffffff"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </svg>
  );
}
