// The plan view of one piece of counter, to scale, drawn the way a shop
// drawing is: hatched walls, dimension lines with ticks, centrelines through
// sinks, and the counter filled with the chosen stone.
//
// The SVG works in inches. Strokes use non-scaling-stroke and text sizes are
// derived from the rendered size, so labels stay a constant pixel size
// whether the counter is a 4′ vanity or a 20′ U.
//
// When interactive, edges, outside corners and cutouts are buttons: click (or
// Tab + Enter/Space) to toggle an edge between finished and wall, round a
// corner, or edit a cutout.

import { type KeyboardEvent, useId, useMemo, useRef } from 'react';
import { CUTOUT_NAMES, FRONT_SETBACK } from '../design/checks';
import { canRadiusCorner, type Corner, type Edge, edgeState, type Geometry, type Point } from '../design/geometry';
import type { Material } from '../design/materials';
import type { Seam } from '../design/seams';
import type { Cutout, Piece } from '../design/types';
import { formatFeetInches, formatInches } from '../design/units';
import { formatSqFt } from '../lib/format';
import { useElementSize } from '../lib/useElementSize';
import { StonePattern } from '../ui/StoneTexture';

export type DrawingItem = { kind: 'edge'; key: string } | { kind: 'corner'; key: string } | { kind: 'cutout'; id: string };

/** Things to emphasise, e.g. while a quote line is hovered. */
export interface Emphasis {
  edges?: string[];
  corners?: string[];
  cutouts?: string[];
  seams?: boolean;
}

interface CounterDrawingProps {
  piece: Piece;
  geometry: Geometry;
  material: Material;
  /** Leg to emphasise, e.g. while its row in the editor is hovered. */
  highlightLeg?: number | null;
  seams?: Seam[];
  emphasis?: Emphasis | null;
  /** The item under the pointer or keyboard focus, drawn highlighted. */
  activeItem?: DrawingItem | null;
  /** Cutouts with a problem, drawn in the warning colour. */
  problemCutouts?: Set<string>;
  onItemHover?: (item: DrawingItem | null) => void;
  onToggleEdge?: (edge: Edge) => void;
  onToggleCorner?: (corner: Corner) => void;
  onEditCutout?: (id: string) => void;
}

/** Thickness of the hatched wall band, in inches. */
const WALL = 3;
/** Radius drawn for a rounded corner (a common 1½–3″ "radius corner"). */
const CORNER_RADIUS = 3;
/** Backsplash thickness drawn on the wall side (exaggerated slightly so it reads). */
const SPLASH = { '4in': 1.5, full: 2.25 } as const;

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
export const sameItem = (a: DrawingItem | null | undefined, b: DrawingItem) =>
  !!a && a.kind === b.kind && (a.kind === 'cutout' ? a.id === (b as { id: string }).id : a.key === (b as { key: string }).key);

/** "Front edge of leg 1", "Far end", … */
export function describeEdge(edge: Edge) {
  if (edge.kind === 'end') return edge.key === 'start.end' ? 'Start end' : 'Far end';
  return `${edge.kind === 'back' ? 'Back edge' : 'Front edge'} of leg ${edge.legIndex + 1}`;
}

/** Activate on Enter or Space, like a button. */
const onActivate = (action: () => void) => (event: KeyboardEvent) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    action();
  }
};

export function CounterDrawing({
  piece, geometry, material, highlightLeg = null, seams = [], emphasis = null, activeItem = null,
  problemCutouts, onItemHover, onToggleEdge, onToggleCorner, onEditCutout,
}: CounterDrawingProps) {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const size = useElementSize(svgRef);
  const interactive = !!onToggleEdge;
  const hasIssues = geometry.issues.length > 0;
  const badLegs = new Set(geometry.issues.map((i) => i.legIndex).filter((i): i is number => i !== undefined));

  // Inches per pixel at the current size. Starts with a guess, settles after the first measure.
  const { minX, minY, maxX, maxY } = geometry.bounds;
  const spanX = Math.max(maxX - minX, 24);
  const spanY = Math.max(maxY - minY, 24);
  const pad = (k: number) => 52 * k + WALL;
  let k = Math.max(spanX, spanY) / 500;
  if (size.width > 0 && size.height > 0) {
    for (let i = 0; i < 2; i++) k = Math.max((spanX + 2 * pad(k)) / size.width, (spanY + 2 * pad(k)) / size.height);
  }
  const p = pad(k);
  const viewBox = [minX - p - (spanX - (maxX - minX)) / 2, minY - p - (spanY - (maxY - minY)) / 2, spanX + 2 * p, spanY + 2 * p];
  const px = (n: number) => n * k;

  const edges = geometry.edges.map((edge) => ({ edge, state: edgeState(piece, edge) }));
  const legDirs = geometry.back.slice(0, -1).map((b, i) => unit(sub(geometry.back[i + 1], b)));
  const legStrip = (i: number) => [geometry.back[i], geometry.back[i + 1], geometry.front[i + 1], geometry.front[i]];

  // Rounded corners: the outline and the two edges are trimmed by the radius at each one.
  const rounded = new Set(
    geometry.corners.filter((c) => piece.corners[c.key] === 'radius' && canRadiusCorner(piece, geometry, c)).map((c) => c.key),
  );
  const n = geometry.outline.length;
  const cornerEnds = (i: number) => {
    const v = geometry.outline[i];
    const prev = geometry.outline[(i - 1 + n) % n];
    const next = geometry.outline[(i + 1) % n];
    return { v, a: add(v, scale(unit(sub(prev, v)), CORNER_RADIUS)), b: add(v, scale(unit(sub(next, v)), CORNER_RADIUS)) };
  };
  const outlinePath =
    n === 0
      ? ''
      : geometry.outline
          .map((v, i) => {
            const cmd = i === 0 ? 'M' : 'L';
            if (!rounded.has(geometry.corners[i].key)) return `${cmd} ${v.x} ${v.y}`;
            const { a, b } = cornerEnds(i);
            return `${cmd} ${a.x} ${a.y} Q ${v.x} ${v.y} ${b.x} ${b.y}`;
          })
          .join(' ') + ' Z';

  const trimmed = (edge: Edge) => {
    const d = unit(sub(edge.b, edge.a));
    const start = geometry.corners.find((c) => c.edgeKeys[1] === edge.key);
    const end = geometry.corners.find((c) => c.edgeKeys[0] === edge.key);
    return {
      a: start && rounded.has(start.key) ? add(edge.a, scale(d, CORNER_RADIUS)) : edge.a,
      b: end && rounded.has(end.key) ? sub(edge.b, scale(d, CORNER_RADIUS)) : edge.b,
    };
  };

  const emphasisedEdges = new Set(emphasis?.edges ?? []);
  const emphasisedCutouts = new Set(emphasis?.cutouts ?? []);
  const emphasisedCorners = new Set(emphasis?.corners ?? []);

  const summary = useMemo(
    () =>
      `Plan of a ${piece.legs.length === 1 ? 'straight' : `${piece.legs.length}-leg`} counter in ${material.name}, ` +
      `${formatSqFt(geometry.area)}. ` +
      piece.legs.map((leg, i) => `Leg ${i + 1}: ${formatFeetInches(leg.length)} by ${formatInches(leg.depth)}.`).join(' '),
    [piece.legs, material.name, geometry.area],
  );
  const hover = (item: DrawingItem | null) => onItemHover?.(item);
  const hoverProps = (item: DrawingItem) => ({
    onMouseEnter: () => hover(item),
    onMouseLeave: () => hover(null),
    onFocus: () => hover(item),
    onBlur: () => hover(null),
  });

  return (
    <svg
      ref={svgRef}
      className={['drawing-svg', interactive ? 'drawing-interactive' : ''].join(' ')}
      viewBox={viewBox.join(' ')}
      preserveAspectRatio="xMidYMid meet"
      role={interactive ? 'group' : 'img'}
      aria-label={summary}
    >
      <defs>
        {/* Veined stones get a bigger tile so the veins don't visibly repeat. */}
        <StonePattern id={`stone-${uid}`} material={material} size={material.stone === 'granite' || (material.stone === 'quartz' && material.group === 1) ? 48 : 132} strength={0.7} grain={0.45 * (material.stone === 'granite' || material.group === 1 ? 1 : 48 / 132)} />
        <pattern id={`hatch-${uid}`} width={2.2} height={2.2} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={2.2} height={2.2} fill="var(--surface-sunken)" />
          <line x1={0} y1={0} x2={0} y2={2.2} stroke="var(--wall)" strokeWidth={0.7} />
        </pattern>
        <pattern id={`grid-${uid}`} width={12} height={12} patternUnits="userSpaceOnUse" x={geometry.back[0]?.x ?? 0} y={geometry.back[0]?.y ?? 0}>
          {[[0, 0], [12, 0], [0, 12], [12, 12]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={px(1.1)} fill="var(--border-strong)" />)}
        </pattern>
        <filter id={`shadow-${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx={0} dy={px(1.5)} stdDeviation={px(2.5)} floodColor="#1d1c1a" floodOpacity={0.16} />
        </filter>
      </defs>

      <rect x={viewBox[0]} y={viewBox[1]} width={viewBox[2]} height={viewBox[3]} fill={`url(#grid-${uid})`} />

      {/* Walls: a hatched band behind every edge that sits against a wall. */}
      {edges.filter(({ state }) => state === 'wall').map(({ edge }) => {
        const d = unit(sub(edge.b, edge.a));
        const a = sub(edge.a, scale(d, WALL));
        const b = add(edge.b, scale(d, WALL));
        return <polygon key={`wall-${edge.key}`} points={pts([a, b, add(b, scale(edge.outward, WALL)), add(a, scale(edge.outward, WALL))])} fill={`url(#hatch-${uid})`} />;
      })}

      {/* Backsplash: a strip of the same stone standing against the wall. */}
      {edges.filter(({ edge, state }) => state === 'wall' && (piece.backsplash[edge.key] ?? 'none') !== 'none').map(({ edge }) => {
        const t = SPLASH[piece.backsplash[edge.key] as '4in' | 'full'];
        const on = emphasisedEdges.has(edge.key);
        return (
          <polygon
            key={`splash-${edge.key}`}
            points={pts([edge.a, edge.b, add(edge.b, scale(edge.outward, t)), add(edge.a, scale(edge.outward, t))])}
            fill={`url(#stone-${uid})`}
            stroke={on ? 'var(--accent)' : 'var(--edge-wall)'}
            strokeWidth={on ? 2 : 1}
            vectorEffect="non-scaling-stroke"
          />
        );
      })}

      {/* The counter itself. */}
      <path d={outlinePath} fill={`url(#stone-${uid})`} filter={`url(#shadow-${uid})`} />

      {[...badLegs].map((i) => i < piece.legs.length && <polygon key={`bad-${i}`} points={pts(legStrip(i))} fill="var(--danger)" opacity={0.14} />)}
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
        const item: DrawingItem = { kind: 'cutout', id: cutout.id };
        const active = sameItem(activeItem, item) || emphasisedCutouts.has(cutout.id);
        return (
          <g
            key={cutout.id}
            className={interactive ? 'hit-cutout' : undefined}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={interactive ? `${CUTOUT_NAMES[cutout.type]}, centred ${formatFeetInches(cutout.offset)} along leg ${cutout.legIndex + 1}. Press to edit.` : undefined}
            onClick={interactive ? () => onEditCutout?.(cutout.id) : undefined}
            onKeyDown={interactive ? onActivate(() => onEditCutout?.(cutout.id)) : undefined}
            {...(interactive ? hoverProps(item) : {})}
          >
            <line
              x1={onWall.x} y1={onWall.y} x2={onWall.x + normal.x * leg.depth} y2={onWall.y + normal.y * leg.depth}
              stroke="var(--dim)" strokeWidth={1} strokeDasharray="6 3 1.5 3" vectorEffect="non-scaling-stroke" opacity={0.7}
            />
            <g transform={`translate(${centre.x} ${centre.y}) rotate(${angleOf(dir)})`}>
              <CutoutShape cutout={cutout} k={k} active={active} problem={problemCutouts?.has(cutout.id)} />
            </g>
          </g>
        );
      })}

      {/* Estimated seams. */}
      {seams.map((seam, i) => (
        <line
          key={`seam-${i}`} x1={seam.a.x} y1={seam.a.y} x2={seam.b.x} y2={seam.b.y}
          stroke="var(--seam)" strokeWidth={emphasis?.seams ? 3 : 1.5} strokeDasharray="5 3" vectorEffect="non-scaling-stroke" pointerEvents="none"
        />
      ))}

      {/* Edges: bold where finished, fine where they meet a wall. */}
      {edges.map(({ edge, state }) => {
        const { a, b } = trimmed(edge);
        const on = sameItem(activeItem, { kind: 'edge', key: edge.key }) || emphasisedEdges.has(edge.key);
        return (
          <g key={edge.key} pointerEvents="none">
            {on && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--accent)" strokeOpacity={0.25} strokeWidth={10} strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
            <line
              x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke={on ? 'var(--accent)' : state === 'finished' ? 'var(--edge-finished)' : 'var(--edge-wall)'}
              strokeWidth={state === 'finished' ? 2.25 : 1.25} strokeLinecap="round" vectorEffect="non-scaling-stroke"
            />
          </g>
        );
      })}
      {geometry.corners.map((corner, i) => {
        if (!rounded.has(corner.key)) return null;
        const { v, a, b } = cornerEnds(i);
        const on = sameItem(activeItem, { kind: 'corner', key: corner.key }) || emphasisedCorners.has(corner.key);
        return (
          <path
            key={`arc-${corner.key}`} d={`M ${a.x} ${a.y} Q ${v.x} ${v.y} ${b.x} ${b.y}`} pointerEvents="none"
            fill="none" stroke={on ? 'var(--accent)' : 'var(--edge-finished)'} strokeWidth={on ? 3 : 2.25} strokeLinecap="round" vectorEffect="non-scaling-stroke"
          />
        );
      })}
      {hasIssues && <path d={outlinePath} fill="none" stroke="var(--danger)" strokeWidth={1.5} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" pointerEvents="none" />}

      {/* Dimensions: wall lengths outside, front lengths and depths along the open sides. */}
      {edges.map(({ edge, state }) => {
        if (edge.length < 0.5) return null;
        const outsideWall = edge.kind === 'back' || state === 'wall';
        return (
          <Dimension
            key={`dim-${edge.key}`} edge={edge} offset={(outsideWall ? WALL : 0) + px(18)} k={k}
            label={edge.kind === 'end' ? formatInches(edge.length) : formatFeetInches(edge.length)}
            muted={edge.kind !== 'back'}
          />
        );
      })}

      {/* Leg numbers, matching the rows in the editor. */}
      {piece.legs.map((leg, i) => {
        const f0 = geometry.front[i];
        const f1 = geometry.front[i + 1];
        const dir = legDirs[i];
        if (!f0 || !f1 || !dir) return null;
        // Try a few spots along the leg and use the first that doesn't sit on a cutout.
        const normal = { x: -dir.y, y: dir.x };
        const candidates = [0.12, 0.2, 0.5, 0.85, 0.35, 0.7].map((t) => sub(add(f0, scale(sub(f1, f0), t)), scale(normal, leg.depth / 2)));
        const clear = (q: Point) =>
          piece.cutouts.every((c) => {
            if (c.legIndex !== i) return true;
            const along = (q.x - geometry.back[i].x) * dir.x + (q.y - geometry.back[i].y) * dir.y;
            return Math.abs(along - c.offset) > c.width / 2 + px(14);
          });
        const centre = candidates.find(clear) ?? candidates[0];
        const on = highlightLeg === i;
        return (
          <g key={`leg-${leg.id}`} transform={`translate(${centre.x} ${centre.y})`} pointerEvents="none">
            <circle r={px(10)} fill={badLegs.has(i) ? 'var(--danger)' : on ? 'var(--accent)' : 'var(--surface)'} stroke={on || badLegs.has(i) ? 'none' : 'var(--border-strong)'} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <text y={px(0.5)} fontSize={px(11)} textAnchor="middle" dominantBaseline="middle" fontWeight={600} fill={on || badLegs.has(i) ? '#fff' : 'var(--text-muted)'}>{i + 1}</text>
          </g>
        );
      })}

      {/* Hit areas on top: generous invisible strokes so edges are easy to click. */}
      {interactive && edges.map(({ edge, state }) => (
        <line
          key={`hit-${edge.key}`} className="hit-edge"
          x1={edge.a.x} y1={edge.a.y} x2={edge.b.x} y2={edge.b.y}
          stroke="transparent" strokeWidth={16} vectorEffect="non-scaling-stroke"
          role="button" tabIndex={0}
          aria-label={`${describeEdge(edge)}, ${formatFeetInches(edge.length)}, ${state === 'finished' ? 'finished' : 'against a wall'}. Press to mark as ${state === 'finished' ? 'against a wall' : 'finished'}.`}
          onClick={() => onToggleEdge?.(edge)}
          onKeyDown={onActivate(() => onToggleEdge?.(edge))}
          {...hoverProps({ kind: 'edge', key: edge.key })}
        />
      ))}
      {interactive && geometry.corners.filter((c) => canRadiusCorner(piece, geometry, c)).map((corner) => {
        const isRound = rounded.has(corner.key);
        const on = sameItem(activeItem, { kind: 'corner', key: corner.key });
        return (
          <g
            key={`corner-${corner.key}`} className="hit-corner"
            transform={`translate(${corner.point.x} ${corner.point.y})`}
            role="button" tabIndex={0}
            aria-label={`Outside corner, ${isRound ? 'rounded' : 'square'}. Press to make it ${isRound ? 'square' : 'rounded'}.`}
            onClick={() => onToggleCorner?.(corner)}
            onKeyDown={onActivate(() => onToggleCorner?.(corner))}
            {...hoverProps({ kind: 'corner', key: corner.key })}
          >
            <circle r={px(11)} fill="transparent" />
            <circle r={px(on ? 5.5 : 4)} fill={isRound ? 'var(--accent)' : 'var(--surface)'} stroke={on ? 'var(--accent)' : 'var(--edge-finished)'} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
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
  const width = (label.length * 6.6 + 12) * k;
  const height = 18 * k;
  const line = { stroke: muted ? 'var(--text-subtle)' : 'var(--dim)', strokeWidth: 0.75, vectorEffect: 'non-scaling-stroke' as const };
  return (
    <g className="dimension" pointerEvents="none">
      <line x1={edge.a.x + n.x * 2 * k} y1={edge.a.y + n.y * 2 * k} x2={a.x + n.x * 4 * k} y2={a.y + n.y * 4 * k} {...line} />
      <line x1={edge.b.x + n.x * 2 * k} y1={edge.b.y + n.y * 2 * k} x2={b.x + n.x * 4 * k} y2={b.y + n.y * 4 * k} {...line} />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...line} />
      {[a, b].map((q, i) => <line key={i} x1={q.x - tick.x} y1={q.y - tick.y} x2={q.x + tick.x} y2={q.y + tick.y} {...line} strokeWidth={1.25} />)}
      <g transform={`translate(${mid.x} ${mid.y}) rotate(${readable(angleOf(d))})`}>
        <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={height / 2} fill="var(--surface)" stroke="var(--border)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <text y={0.5 * k} fontSize={11.5 * k} textAnchor="middle" dominantBaseline="middle" fill={muted ? 'var(--text-muted)' : 'var(--text)'} fontWeight={muted ? 500 : 600}>{label}</text>
      </g>
    </g>
  );
}

/** A cutout drawn centred on the origin, x along the leg, y towards the front. */
function CutoutShape({ cutout, k, active, problem }: { cutout: Cutout; k: number; active?: boolean; problem?: boolean }) {
  const w = cutout.width;
  const h = cutout.depth;
  const colour = problem ? 'var(--warning)' : active ? 'var(--accent)' : 'var(--edge-finished)';
  const stroke = { stroke: colour, strokeWidth: active || problem ? 2 : 1.25, vectorEffect: 'non-scaling-stroke' as const };
  const holes = Array.from({ length: cutout.faucetHoles }, (_, i) => (i - (cutout.faucetHoles - 1) / 2) * 2.75);
  const halo = (active || problem) && (
    <rect x={-w / 2 - 1.5} y={-h / 2 - 1.5} width={w + 3} height={h + 3} rx={3.5} fill={problem ? 'var(--warning-soft)' : 'var(--accent-soft)'} />
  );
  if (cutout.type === 'cooktop') {
    return (
      <g>
        {halo}
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={1.5} fill="#34322f" {...stroke} />
        {[[-w / 4, -h / 4, 3.6], [w / 4, -h / 4, 3], [-w / 4, h / 4, 3], [w / 4, h / 4, 3.6]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="none" stroke="#8d877e" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    );
  }
  if (cutout.type === 'outlet') {
    return <g>{halo}<rect x={-w / 2} y={-h / 2} width={w} height={h} rx={0.5} fill="var(--cutout)" {...stroke} /></g>;
  }
  const rim = cutout.type === 'dropin-sink' ? 1.75 : 0;
  const round = cutout.type === 'vanity-sink';
  return (
    <g>
      {halo}
      {rim > 0 && <rect x={-w / 2 - rim} y={-h / 2 - rim} width={w + 2 * rim} height={h + 2 * rim} rx={3} fill="var(--surface-2)" {...stroke} />}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={round ? h / 2 : 2.5} fill="var(--cutout)" {...stroke} />
      <rect x={-w / 2 + 1.75} y={-h / 2 + 1.75} width={w - 3.5} height={h - 3.5} rx={round ? (h - 3.5) / 2 : 1.75} fill="none" stroke="var(--border-strong)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <circle r={Math.max(0.9, 3 * k)} fill="none" stroke="var(--text-subtle)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {holes.map((x, i) => <circle key={i} cx={x} cy={-h / 2 - rim - 2.4} r={0.8} fill="var(--surface)" stroke={colour} strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
    </g>
  );
}
