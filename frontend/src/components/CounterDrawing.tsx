// The plan view of one piece of counter, to scale, drawn the way a shop
// drawing is: hatched walls, dimension lines with ticks, centrelines through
// sinks, and the counter filled with the chosen stone.
//
// The SVG works in inches. Strokes use non-scaling-stroke and text sizes are
// derived from the rendered size, so labels stay a constant pixel size
// whether the counter is a 4′ vanity or a 20′ U.

import { useId, useMemo, useRef } from 'react';
import { type Edge, edgeState, type Geometry, type Point } from '../design/geometry';
import type { Material } from '../design/materials';
import type { Seam } from '../design/seams';
import type { Cutout, Piece } from '../design/types';
import { formatFeetInches, formatInches } from '../design/units';
import { formatSqFt } from '../lib/format';
import { useElementSize } from '../lib/useElementSize';
import { StonePattern } from '../ui/StoneTexture';

interface CounterDrawingProps {
  piece: Piece;
  geometry: Geometry;
  material: Material;
  /** Leg to emphasise, e.g. while its row in the editor is hovered. */
  highlightLeg?: number | null;
  /** Estimated seams to show as dashed lines. */
  seams?: Seam[];
}

/** Thickness of the hatched wall band, in inches. */
const WALL = 3;
/** How far in front of a cutout's front edge it sits from the counter's front edge. */
const FRONT_SETBACK: Record<Cutout['type'], number> = {
  'undermount-sink': 3,
  'dropin-sink': 2.5,
  'farmhouse-sink': 0,
  'vanity-sink': 3.5,
  cooktop: 3,
  outlet: 0,
};

const add = (p: Point, q: Point): Point => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
const scale = (p: Point, k: number): Point => ({ x: p.x * k, y: p.y * k });
const unit = (p: Point): Point => {
  const length = Math.hypot(p.x, p.y) || 1;
  return { x: p.x / length, y: p.y / length };
};
const pts = (points: Point[]) => points.map((p) => `${p.x},${p.y}`).join(' ');
const angleOf = (d: Point) => (Math.atan2(d.y, d.x) * 180) / Math.PI;
/** Keep text upright: flip anything that would read upside down. */
const readable = (degrees: number) => (degrees > 90.5 || degrees < -89.5 ? degrees + 180 : degrees);

export function CounterDrawing({ piece, geometry, material, highlightLeg = null, seams = [] }: CounterDrawingProps) {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const size = useElementSize(svgRef);
  const hasIssues = geometry.issues.length > 0;
  const badLegs = new Set(geometry.issues.map((i) => i.legIndex).filter((i): i is number => i !== undefined));

  // Inches per pixel at the current size. Starts with a guess, settles after the first measure.
  const { minX, minY, maxX, maxY } = geometry.bounds;
  const spanX = Math.max(maxX - minX, 24);
  const spanY = Math.max(maxY - minY, 24);
  const firstGuess = Math.max(spanX, spanY) / 500;
  const pad = (k: number) => 52 * k + WALL;
  let k = firstGuess;
  if (size.width > 0 && size.height > 0) {
    // Solve for the scale with the padding included (two passes is plenty).
    for (let i = 0; i < 2; i++) k = Math.max((spanX + 2 * pad(k)) / size.width, (spanY + 2 * pad(k)) / size.height);
  }
  const p = pad(k);
  const viewBox = [minX - p - (spanX - (maxX - minX)) / 2, minY - p - (spanY - (maxY - minY)) / 2, spanX + 2 * p, spanY + 2 * p];
  const px = (n: number) => n * k; // pixels → inches

  const edges = geometry.edges.map((edge) => ({ edge, state: edgeState(piece, edge) }));
  const legDirs = geometry.back.slice(0, -1).map((b, i) => unit(sub(geometry.back[i + 1], b)));

  const legStrip = (i: number) => [geometry.back[i], geometry.back[i + 1], geometry.front[i + 1], geometry.front[i]];

  const summary = useMemo(
    () =>
      `Plan of a ${piece.legs.length === 1 ? 'straight' : `${piece.legs.length}-leg`} counter in ${material.name}, ` +
      `${formatSqFt(geometry.area)}. ` +
      piece.legs.map((leg, i) => `Leg ${i + 1}: ${formatFeetInches(leg.length)} by ${formatInches(leg.depth)}.`).join(' '),
    [piece.legs, material.name, geometry.area],
  );

  return (
    <svg
      ref={svgRef}
      className="drawing-svg"
      viewBox={viewBox.join(' ')}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={summary}
    >
      <defs>
        <StonePattern id={`stone-${uid}`} material={material} size={48} strength={0.7} grain={0.45} />
        <pattern id={`hatch-${uid}`} width={2.2} height={2.2} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={2.2} height={2.2} fill="var(--surface-sunken)" />
          <line x1={0} y1={0} x2={0} y2={2.2} stroke="var(--wall)" strokeWidth={0.7} />
        </pattern>
        <pattern id={`grid-${uid}`} width={12} height={12} patternUnits="userSpaceOnUse" x={geometry.back[0]?.x ?? 0} y={geometry.back[0]?.y ?? 0}>
          <circle cx={0} cy={0} r={px(1.1)} fill="var(--border-strong)" />
          <circle cx={12} cy={0} r={px(1.1)} fill="var(--border-strong)" />
          <circle cx={0} cy={12} r={px(1.1)} fill="var(--border-strong)" />
          <circle cx={12} cy={12} r={px(1.1)} fill="var(--border-strong)" />
        </pattern>
        <filter id={`shadow-${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx={0} dy={px(1.5)} stdDeviation={px(2.5)} floodColor="#1d1c1a" floodOpacity={0.16} />
        </filter>
      </defs>

      <rect x={viewBox[0]} y={viewBox[1]} width={viewBox[2]} height={viewBox[3]} fill={`url(#grid-${uid})`} />

      {/* Walls: a hatched band behind every edge that sits against a wall. */}
      {edges
        .filter(({ state }) => state === 'wall')
        .map(({ edge }) => {
          const d = unit(sub(edge.b, edge.a));
          const a = sub(edge.a, scale(d, WALL));
          const b = add(edge.b, scale(d, WALL));
          return (
            <polygon
              key={`wall-${edge.key}`}
              points={pts([a, b, add(b, scale(edge.outward, WALL)), add(a, scale(edge.outward, WALL))])}
              fill={`url(#hatch-${uid})`}
            />
          );
        })}

      {/* The counter itself. */}
      <polygon points={pts(geometry.outline)} fill={`url(#stone-${uid})`} filter={`url(#shadow-${uid})`} />

      {/* Problem legs and the highlighted leg. */}
      {[...badLegs].map((i) => i < piece.legs.length && (
        <polygon key={`bad-${i}`} points={pts(legStrip(i))} fill="var(--danger)" opacity={0.14} />
      ))}
      {highlightLeg !== null && highlightLeg < piece.legs.length && !badLegs.has(highlightLeg) && (
        <polygon points={pts(legStrip(highlightLeg))} fill="var(--accent)" opacity={0.12} />
      )}

      {/* Cutouts. */}
      {piece.cutouts.map((cutout) => {
        const leg = piece.legs[cutout.legIndex];
        const dir = legDirs[cutout.legIndex];
        if (!leg || !dir) return null;
        const normal = { x: -dir.y, y: dir.x };
        const across = Math.max(cutout.depth / 2 + 0.5, leg.depth - FRONT_SETBACK[cutout.type] - cutout.depth / 2);
        const onWall = add(geometry.back[cutout.legIndex], scale(dir, cutout.offset));
        const centre = add(onWall, scale(normal, across));
        return (
          <g key={cutout.id}>
            <line
              x1={onWall.x} y1={onWall.y}
              x2={onWall.x + normal.x * leg.depth} y2={onWall.y + normal.y * leg.depth}
              stroke="var(--dim)" strokeWidth={1} strokeDasharray="6 3 1.5 3" vectorEffect="non-scaling-stroke" opacity={0.7}
            />
            <g transform={`translate(${centre.x} ${centre.y}) rotate(${angleOf(dir)})`}>
              <CutoutShape cutout={cutout} k={k} />
            </g>
          </g>
        );
      })}

      {/* Estimated seams. */}
      {seams.map((seam, i) => (
        <line
          key={`seam-${i}`}
          x1={seam.a.x} y1={seam.a.y} x2={seam.b.x} y2={seam.b.y}
          stroke="var(--seam)" strokeWidth={1.5} strokeDasharray="5 3" vectorEffect="non-scaling-stroke"
        >
          <title>Estimated seam</title>
        </line>
      ))}

      {/* Edges: bold where finished, fine where they meet a wall. */}
      {edges.map(({ edge, state }) => (
        <line
          key={edge.key}
          x1={edge.a.x} y1={edge.a.y} x2={edge.b.x} y2={edge.b.y}
          stroke={state === 'finished' ? 'var(--edge-finished)' : 'var(--edge-wall)'}
          strokeWidth={state === 'finished' ? 2.25 : 1}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {hasIssues && (
        <polygon points={pts(geometry.outline)} fill="none" stroke="var(--danger)" strokeWidth={1.5} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
      )}

      {/* Dimensions: wall lengths outside, front lengths and depths along the open sides. */}
      {edges.map(({ edge }) => {
        if (edge.length < 0.5) return null;
        const gap = edge.kind === 'back' ? WALL + px(18) : px(18);
        return <Dimension key={`dim-${edge.key}`} edge={edge} offset={gap} k={k} label={edge.kind === 'end' ? formatInches(edge.length) : formatFeetInches(edge.length)} muted={edge.kind !== 'back'} />;
      })}

      {/* Leg numbers, matching the rows in the editor. */}
      {piece.legs.map((leg, i) => {
        const f0 = geometry.front[i];
        const f1 = geometry.front[i + 1];
        const dir = legDirs[i];
        if (!f0 || !f1 || !dir) return null;
        const along = add(f0, scale(sub(f1, f0), piece.legs.length === 1 ? 0.12 : 0.2));
        const centre = sub(along, scale({ x: -dir.y, y: dir.x }, leg.depth / 2));
        const active = highlightLeg === i;
        return (
          <g key={`leg-${leg.id}`} transform={`translate(${centre.x} ${centre.y})`} className="leg-badge">
            <circle r={px(10)} fill={badLegs.has(i) ? 'var(--danger)' : active ? 'var(--accent)' : 'var(--surface)'} stroke={active || badLegs.has(i) ? 'none' : 'var(--border-strong)'} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <text y={px(0.5)} fontSize={px(11)} textAnchor="middle" dominantBaseline="middle" fontWeight={600} fill={active || badLegs.has(i) ? '#fff' : 'var(--text-muted)'}>
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** A dimension line parallel to an edge, with extension lines, ticks and a label on a pill. */
function Dimension({ edge, offset, k, label, muted }: { edge: Edge; offset: number; k: number; label: string; muted?: boolean }) {
  const n = edge.outward;
  const d = unit(sub(edge.b, edge.a));
  const a = add(edge.a, scale(n, offset));
  const b = add(edge.b, scale(n, offset));
  const tick = scale(unit(add(d, n)), 5 * k);
  const mid = scale(add(a, b), 0.5);
  const fontSize = 11.5 * k;
  const width = (label.length * 6.6 + 12) * k;
  const height = 18 * k;
  const colour = muted ? 'var(--text-subtle)' : 'var(--dim)';
  return (
    <g className="dimension">
      <line x1={edge.a.x + n.x * 2 * k} y1={edge.a.y + n.y * 2 * k} x2={a.x + n.x * 4 * k} y2={a.y + n.y * 4 * k} stroke={colour} strokeWidth={0.75} vectorEffect="non-scaling-stroke" />
      <line x1={edge.b.x + n.x * 2 * k} y1={edge.b.y + n.y * 2 * k} x2={b.x + n.x * 4 * k} y2={b.y + n.y * 4 * k} stroke={colour} strokeWidth={0.75} vectorEffect="non-scaling-stroke" />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={colour} strokeWidth={0.75} vectorEffect="non-scaling-stroke" />
      {[a, b].map((p, i) => (
        <line key={i} x1={p.x - tick.x} y1={p.y - tick.y} x2={p.x + tick.x} y2={p.y + tick.y} stroke={colour} strokeWidth={1.25} vectorEffect="non-scaling-stroke" />
      ))}
      <g transform={`translate(${mid.x} ${mid.y}) rotate(${readable(angleOf(d))})`}>
        <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={height / 2} fill="var(--surface)" stroke="var(--border)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <text y={0.5 * k} fontSize={fontSize} textAnchor="middle" dominantBaseline="middle" fill={muted ? 'var(--text-muted)' : 'var(--text)'} fontWeight={muted ? 500 : 600} className="num">
          {label}
        </text>
      </g>
    </g>
  );
}

/** A cutout drawn centred on the origin, x along the leg, y towards the front. */
function CutoutShape({ cutout, k }: { cutout: Cutout; k: number }) {
  const w = cutout.width;
  const h = cutout.depth;
  const stroke = { stroke: 'var(--edge-finished)', strokeWidth: 1.25, vectorEffect: 'non-scaling-stroke' as const };
  const holes = Array.from({ length: cutout.faucetHoles }, (_, i) => (i - (cutout.faucetHoles - 1) / 2) * 2.75);

  if (cutout.type === 'cooktop') {
    return (
      <g>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={1.5} fill="#34322f" {...stroke} />
        {[[-w / 4, -h / 4, 3.6], [w / 4, -h / 4, 3], [-w / 4, h / 4, 3], [w / 4, h / 4, 3.6]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="none" stroke="#8d877e" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    );
  }
  if (cutout.type === 'outlet') {
    return <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={0.5} fill="var(--cutout)" {...stroke} />;
  }
  const rim = cutout.type === 'dropin-sink' ? 1.75 : 0;
  return (
    <g>
      {rim > 0 && <rect x={-w / 2 - rim} y={-h / 2 - rim} width={w + 2 * rim} height={h + 2 * rim} rx={3} fill="var(--surface-2)" {...stroke} />}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={cutout.type === 'vanity-sink' ? h / 2 : 2.5} fill="var(--cutout)" {...stroke} />
      <rect
        x={-w / 2 + 1.75} y={-h / 2 + 1.75} width={w - 3.5} height={h - 3.5}
        rx={cutout.type === 'vanity-sink' ? (h - 3.5) / 2 : 1.75}
        fill="none" stroke="var(--border-strong)" strokeWidth={1} vectorEffect="non-scaling-stroke"
      />
      <circle r={Math.max(0.9, 3 * k)} fill="none" stroke="var(--text-subtle)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {holes.map((x, i) => (
        <circle key={i} cx={x} cy={-h / 2 - rim - 2.4} r={0.8} fill="var(--surface)" {...stroke} strokeWidth={1} />
      ))}
    </g>
  );
}
