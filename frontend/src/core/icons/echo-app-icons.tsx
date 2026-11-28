import { memo, useId, type ReactNode } from "react";
import { ECHO_GLASS_TONE_PALETTES } from "./echo-entity-icon-spec.generated";
import type { EchoGlassIconId, EchoGlassTone } from "./echo-glass-icons";

/**
 * Echo OS Original Liquid Glass Icon Suite (4K Pure-Vector Edition).
 *
 * Design guarantees:
 * 1. 100% original Echo OS iconography — zero Apple first-party icon clones
 *    (no Safari compass, no Photos rainbow pinwheel, no App Store crossed "A",
 *    no Shortcuts stacked diamonds, no 3-spoke Settings wheel, no Dynamic Island).
 * 2. 100% pure hardware vector geometry (`<path>`, `<linearGradient>`,
 *    `<radialGradient>`, `<clipPath>`) with ZERO SVG `<filter>` /
 *    `<feGaussianBlur>` tags, ensuring infinite native 4K / 8K rasterization
 *    sharpness at every DPI and Dock magnification factor without bitmap blur.
 * 3. Supports `variant="square"` (`100x100`) for desktop surfaces and
 *    `variant="tv"` (`160x96`, 5:3) with three independent parallax planes
 *    (`.tv-layer-back`, `.tv-layer-mid`, `.tv-layer-front`).
 */

import {
  PEARL_GLASS,
  type IconSpec,
  type ShapeLayer,
  type Stops,
} from "./echo-app-icon-primitives";
import { ICONS_A } from "./echo-app-icon-specs-a";
import { ICONS_B } from "./echo-app-icon-specs-b";

const ICONS: Record<EchoGlassIconId, IconSpec> = {
  ...ICONS_A,
  ...ICONS_B,
};

function gradientStops(stops: Stops) {
  return stops.map((color, i) => (
    <stop
      key={i}
      offset={`${(i / (stops.length - 1)) * 100}%`}
      stopColor={color}
    />
  ));
}

export interface EchoAppIconProps {
  icon: EchoGlassIconId;
  tone?: EchoGlassTone;
  variant?: "square" | "tv";
  className?: string;
}

export const EchoAppIcon = memo(function EchoAppIcon({
  icon,
  tone,
  variant = "square",
  className,
}: EchoAppIconProps) {
  const uid = useId().replace(/:/g, "");
  const spec = ICONS[icon];
  const isTV = variant === "tv";
  const vbW = isTV ? 160 : 100;
  const vbH = isTV ? 96 : 100;
  const tonePalette = tone ? ECHO_GLASS_TONE_PALETTES[tone] : undefined;
  const bgStops =
    tonePalette && spec.bg
      ? tonePalette.stops
      : (isTV && spec.tvBg) || spec.bg;
  const shadowColor =
    tonePalette && spec.bg
      ? tonePalette.shadow
      : (spec.shadow ?? bgStops?.at(-1) ?? "#07152B");
  const ambientColor =
    tonePalette && spec.bg ? tonePalette.stops[0] : spec.ambient;

  const rimLight = `${uid}-rl`;
  const rimEdge = `${uid}-re`;
  const domeSheen = `${uid}-dome`;
  const bottomBounce = `${uid}-bounce`;

  const renderShape = (layer: ShapeLayer, i: number, keyPrefix = "l"): ReactNode => {
    const id = `${uid}-${keyPrefix}${i}`;
    const body = `${id}-g`;
    const clip = `${id}-c`;
    const extClip = `${id}-xc`;
    const haloId = `${id}-h`;
    const stops = layer.colors ?? PEARL_GLASS;
    const glassy = layer.kind !== "flat";
    const isStroke = layer.stroke !== undefined;
    const paint = (fill: string) =>
      isStroke
        ? {
            fill: "none",
            stroke: fill,
            strokeWidth: layer.stroke,
            strokeLinecap: "round" as const,
            strokeLinejoin: "round" as const,
          }
        : { fill };

    const geometry = (
      <>
        {/* Pure-vector multi-step colored contact elevation (zero SVG <filter> blur!) */}
        {glassy && (
          <>
            <use
              href={`#${id}`}
              {...paint(shadowColor)}
              opacity={0.09}
              transform="translate(0 3.2)"
            />
            <use
              href={`#${id}`}
              {...paint(shadowColor)}
              opacity={0.16}
              transform="translate(0 1.4)"
            />
          </>
        )}
        <use href={`#${id}`} {...paint(`url(#${body})`)} />
        {glassy && !isStroke && (
          <g clipPath={`url(#${clip})`}>
            <use href={`#${id}`} fill={`url(#${domeSheen})`} />
            {ambientColor && (
              <use href={`#${id}`} fill={`url(#${bottomBounce})`} />
            )}
            <use
              href={`#${id}`}
              fill="none"
              stroke={`url(#${rimLight})`}
              strokeWidth={1.9}
            />
          </g>
        )}
      </>
    );

    return (
      <g key={id} opacity={layer.opacity} transform={layer.transform}>
        <defs>
          <path
            id={id}
            d={layer.d}
            fillRule={layer.evenodd ? "evenodd" : undefined}
            clipRule={layer.evenodd ? "evenodd" : undefined}
          />
          {isStroke ? (
            <linearGradient
              id={body}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="14"
              x2="0"
              y2="86"
            >
              {gradientStops(stops)}
            </linearGradient>
          ) : (
            <linearGradient
              id={body}
              gradientUnits="objectBoundingBox"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              {gradientStops(stops)}
            </linearGradient>
          )}
          {glassy && !isStroke && (
            <clipPath id={clip}>
              <use href={`#${id}`} />
            </clipPath>
          )}
          {layer.clipTo && (
            <clipPath id={extClip}>
              <path d={layer.clipTo} />
            </clipPath>
          )}
          {layer.halo && (
            <radialGradient id={haloId} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor={layer.halo[3]} stopOpacity="0.48" />
              <stop offset="55%" stopColor={layer.halo[3]} stopOpacity="0.14" />
              <stop offset="100%" stopColor={layer.halo[3]} stopOpacity="0" />
            </radialGradient>
          )}
        </defs>
        {layer.halo && (
          <circle
            cx={layer.halo[0]}
            cy={layer.halo[1]}
            r={layer.halo[2]}
            fill={`url(#${haloId})`}
          />
        )}
        {layer.clipTo ? (
          <g clipPath={`url(#${extClip})`}>{geometry}</g>
        ) : (
          geometry
        )}
      </g>
    );
  };

  let bodyNodes: ReactNode;
  if (isTV) {
    const center = "translate(32 0) scale(0.96)";
    const backdropNodes = (spec.tvBackdrop ?? []).map((l, i) =>
      renderShape(l, i, "b"),
    );
    const backNodes = spec.layers
      .map((l, i) =>
        (l.depth ?? "front") === "back" ? renderShape(l, i) : null,
      )
      .filter(Boolean);
    const midNodes = spec.layers
      .map((l, i) =>
        (l.depth ?? "front") === "mid" ? renderShape(l, i) : null,
      )
      .filter(Boolean);
    const frontNodes = spec.layers
      .map((l, i) =>
        (l.depth ?? "front") === "front" ? renderShape(l, i) : null,
      )
      .filter(Boolean);

    bodyNodes = (
      <>
        <g className="tv-layer-back">
          {ambientColor && (
            <ellipse
              cx="80"
              cy="78"
              rx="64"
              ry="34"
              fill={`url(#${uid}-amb)`}
            />
          )}
          {backdropNodes}
          <g transform={center}>{backNodes}</g>
        </g>
        <g className="tv-layer-mid">
          <g transform={center}>{midNodes}</g>
        </g>
        <g className="tv-layer-front">
          <g transform={center}>{frontNodes}</g>
        </g>
      </>
    );
  } else {
    const rendered = spec.layers.map((l, i) => renderShape(l, i));
    const grouped = spec.group
      ? [
          ...rendered.slice(0, spec.group.from),
          <g key="group" className={spec.group.className}>
            {rendered.slice(spec.group.from, spec.group.to)}
          </g>,
          ...rendered.slice(spec.group.to),
        ]
      : rendered;

    bodyNodes = bgStops ? (
      grouped
    ) : (
      <g transform="translate(50 54) scale(1.16) translate(-50 -54)">
        {grouped}
      </g>
    );
  }

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      data-plate={bgStops ? "squircle" : "object"}
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={rimLight}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="14"
          x2="0"
          y2="86"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="38%" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="78%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.38" />
        </linearGradient>
        <linearGradient id={domeSheen} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="46%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        {ambientColor && (
          <linearGradient id={bottomBounce} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="68%" stopColor={ambientColor} stopOpacity="0" />
            <stop offset="100%" stopColor={ambientColor} stopOpacity="0.2" />
          </linearGradient>
        )}
        {bgStops && (
          <>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
              {gradientStops(bgStops)}
            </linearGradient>
            <radialGradient
              id={`${uid}-sheen`}
              cx={isTV ? "0.5" : "0.32"}
              cy="0"
              r={isTV ? "0.95" : "0.88"}
            >
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={rimEdge} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
              <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.14" />
              <stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.45" />
            </linearGradient>
          </>
        )}
        {ambientColor && (
          <radialGradient id={`${uid}-amb`} cx="0.5" cy="0.65" r="0.55">
            <stop offset="0%" stopColor={ambientColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={ambientColor} stopOpacity="0" />
          </radialGradient>
        )}
      </defs>

      {bgStops && (
        <>
          <rect
            x="-6"
            y="-6"
            width={vbW + 12}
            height={vbH + 12}
            fill={`url(#${uid}-bg)`}
          />
          <rect
            x="-6"
            y="-6"
            width={vbW + 12}
            height={vbH + 12}
            fill={`url(#${uid}-sheen)`}
          />
          {!isTV && ambientColor && (
            <circle cx="50" cy="82" r="42" fill={`url(#${uid}-amb)`} />
          )}
        </>
      )}

      {bodyNodes}

      {bgStops && !isTV && (
        <path
          d="M50 0.75C86 0.75 99.25 14 99.25 50C99.25 86 86 99.25 50 99.25C14 99.25 0.75 86 0.75 50C0.75 14 14 0.75 50 0.75Z"
          fill="none"
          stroke={`url(#${rimEdge})`}
          strokeWidth="1.5"
        />
      )}
    </svg>
  );
});
