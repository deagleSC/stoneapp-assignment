// Turns a design into an itemised quote, the way a fabricator prices a job:
//
//   installed price per sq ft (by material group; includes template, fabrication,
//   install and a standard edge)  +  add-ons (premium edge per linear foot,
//   cutouts, faucet holes, radius corners, seams, backsplash, tear-out)
//   with a minimum charge for small jobs.
//
// Area is the finished top, corners counted once, cutouts NOT deducted (the
// stone still comes off the slab), rounded up to the next whole sq ft.
//
// Rates are illustrative defaults for a mid-priced US market, chosen from the
// ranges in the sources below. A real shop would enter its own.
//   Installed price by level: homeserve.com/en-us/blog/cost-guide/countertop-granite-grade,
//     slabwise.com/guides/average-cost-of-granite-countertops
//   Edges: angi.com/articles/miter-edge-countertop.htm, slabwise.com/guides/cost-to-install-countertop-and-sink
//   Cutouts: slabwise.com/guides/cost-to-install-countertop-and-sink
//   Radius corners: slabwise.com/guides/what-is-a-radius-countertop-and-what-does-it-cost-to-fabricate
//   Minimum job: slabwise.com/guides/how-to-set-minimum-job-size-for-countertop-fabrication

import { checkCutouts, checkOverhangs } from './checks';
import { canRadiusCorner, computeGeometry, edgeState } from './geometry';
import { findMaterial } from './materials';
import { estimateSeams } from './seams';
import type { CutoutType, Design, Quote, QuoteLine } from './types';

export interface EdgeProfile {
  id: string;
  name: string;
  /** Extra per linear foot of finished edge; 0 means included in the installed price. */
  rate: number;
  description: string;
}

export const EDGE_PROFILES: EdgeProfile[] = [
  { id: 'eased', name: 'Eased', rate: 0, description: 'Square with softened corners. Included.' },
  { id: 'bevel', name: 'Bevel', rate: 0, description: '45° chamfer on the top corner. Included.' },
  { id: 'half-bullnose', name: 'Half bullnose', rate: 10, description: 'Rounded top, square bottom.' },
  { id: 'full-bullnose', name: 'Full bullnose', rate: 16, description: 'Fully rounded front.' },
  { id: 'ogee', name: 'Ogee', rate: 25, description: 'Classic S-curve.' },
  { id: 'dupont', name: 'Dupont', rate: 30, description: 'Step down into a rounded edge.' },
  { id: 'mitered', name: 'Mitered', rate: 40, description: 'A strip mitered on to look 2–3″ thick.' },
];

export const CUTOUT_LABELS: Record<CutoutType, string> = {
  'undermount-sink': 'Undermount sink',
  'dropin-sink': 'Drop-in sink',
  'farmhouse-sink': 'Farmhouse sink',
  'vanity-sink': 'Vanity sink',
  cooktop: 'Cooktop',
  outlet: 'Outlet',
};

export const PRICE_SHEET = {
  /** Installed $/sq ft, 3 cm, standard edge included. */
  installed: {
    'granite-1': 45,
    'granite-2': 60,
    'quartz-1': 55,
    'quartz-2': 75,
    marble: 90,
    quartzite: 100,
  } as Record<string, number>,
  /** 2 cm stone is a little cheaper per sq ft (and usually wants a laminated or mitered edge). */
  thinStoneDiscount: 5,
  cutouts: {
    'undermount-sink': 250, // polished rim, sink epoxied and clipped
    'dropin-sink': 150,
    'farmhouse-sink': 250,
    'vanity-sink': 150,
    cooktop: 150,
    outlet: 40,
  } as Record<CutoutType, number>,
  faucetHole: 35,
  radiusCorner: 75,
  seam: 150,
  backsplash4inPerLinFt: 25,
  /** Full-height splash is priced as extra stone at the installed rate. */
  fullSplashHeight: 18,
  tearOutPerSqFt: 10,
  minimumJob: 650,
};

export type PriceSheet = typeof PRICE_SHEET;

const round2 = (n: number) => Math.round(n * 100) / 100;
const ceilTo = (n: number, step: number) => Math.ceil(n / step - 1e-9) * step;

export function findEdgeProfile(id: string): EdgeProfile {
  return EDGE_PROFILES.find((p) => p.id === id) ?? EDGE_PROFILES[0];
}

export function quote(design: Design, sheet: PriceSheet = PRICE_SHEET): Quote {
  const material = findMaterial(design.materialId);
  const profile = findEdgeProfile(design.edgeProfileId);
  const lines: QuoteLine[] = [];
  const warnings: string[] = [];

  let netArea = 0;
  let finishedEdge = 0;
  let splash4in = 0;
  let splashFull = 0;
  let radiusCorners = 0;
  let seams = 0;
  const cutoutCounts = new Map<CutoutType, number>();
  let faucetHoles = 0;

  for (const piece of design.pieces) {
    const geometry = computeGeometry(piece.legs, piece.rotation);
    if (geometry.issues.length > 0) warnings.push(`${piece.name}: ${geometry.issues[0].message}`);
    netArea += geometry.area;

    for (const edge of geometry.edges) {
      if (edgeState(piece, edge) === 'finished') finishedEdge += edge.length;
      else if (piece.backsplash[edge.key] === '4in') splash4in += edge.length;
      else if (piece.backsplash[edge.key] === 'full') splashFull += edge.length;
    }
    radiusCorners += geometry.corners.filter(
      (c) => piece.corners[c.key] === 'radius' && canRadiusCorner(piece, geometry, c),
    ).length;

    const pieceSeams = estimateSeams(piece, geometry, material);
    seams += pieceSeams.length;
    const runSeams = pieceSeams.filter((s) => s.kind === 'run');
    for (const legIndex of new Set(runSeams.map((s) => s.legIndex)))
      warnings.push(
        `Leg ${legIndex + 1} is longer than one ${material.stone} slab, so it needs ${runSeams.filter((s) => s.legIndex === legIndex).length === 1 ? 'a seam' : 'seams'}.`,
      );

    warnings.push(...checkCutouts(piece).map((p) => p.message), ...checkOverhangs(piece));

    for (const cutout of piece.cutouts) {
      cutoutCounts.set(cutout.type, (cutoutCounts.get(cutout.type) ?? 0) + 1);
      faucetHoles += cutout.faucetHoles;
    }
  }

  const netSqFt = netArea / 144;
  const billableSqFt = netArea > 0 ? ceilTo(netSqFt, 1) : 0;
  const thin = design.thickness === '2cm';
  const installedRate = (sheet.installed[material.id] ?? 0) - (thin ? sheet.thinStoneDiscount : 0);

  lines.push({
    key: 'countertop',
    label: `${material.name}, ${design.thickness}`,
    qty: billableSqFt,
    unit: 'sq ft',
    rate: installedRate,
    amount: round2(billableSqFt * installedRate),
    note: 'Installed: template, fabrication, delivery and install',
  });

  const edgeLinFt = ceilTo(finishedEdge / 12, 1);
  lines.push({
    key: 'edge',
    label: `${profile.name} edge`,
    qty: edgeLinFt,
    unit: 'lin ft',
    rate: profile.rate,
    amount: round2(edgeLinFt * profile.rate),
    note: profile.rate === 0 ? 'Included' : 'Finished edges only',
  });
  if (thin && profile.id !== 'mitered')
    warnings.push('2 cm stone is usually given a laminated or mitered edge so it looks thicker and is better supported.');

  if (radiusCorners > 0)
    lines.push({ key: 'radius', label: 'Radius corners', qty: radiusCorners, unit: 'each', rate: sheet.radiusCorner, amount: radiusCorners * sheet.radiusCorner });

  for (const [type, count] of cutoutCounts)
    lines.push({
      key: `cutout-${type}`,
      label: `${CUTOUT_LABELS[type]} cutout`,
      qty: count,
      unit: 'each',
      rate: sheet.cutouts[type],
      amount: count * sheet.cutouts[type],
      note: type === 'undermount-sink' ? 'Polished rim, sink mounted' : undefined,
    });

  if (faucetHoles > 0)
    lines.push({ key: 'faucet', label: 'Faucet holes', qty: faucetHoles, unit: 'each', rate: sheet.faucetHole, amount: faucetHoles * sheet.faucetHole });

  if (seams > 0)
    lines.push({
      key: 'seams',
      label: 'Seams',
      qty: seams,
      unit: 'each',
      rate: sheet.seam,
      amount: seams * sheet.seam,
      note: 'Estimated; set when the slabs are laid out',
    });

  if (splash4in > 0) {
    const qty = ceilTo(splash4in / 12, 1);
    lines.push({ key: 'splash-4in', label: '4″ backsplash', qty, unit: 'lin ft', rate: sheet.backsplash4inPerLinFt, amount: qty * sheet.backsplash4inPerLinFt });
  }
  if (splashFull > 0) {
    const qty = ceilTo((splashFull * sheet.fullSplashHeight) / 144, 1);
    lines.push({
      key: 'splash-full',
      label: 'Full-height backsplash',
      qty,
      unit: 'sq ft',
      rate: installedRate,
      amount: round2(qty * installedRate),
      note: `${sheet.fullSplashHeight}″ high, same stone`,
    });
  }

  if (design.options.tearOut)
    lines.push({
      key: 'tear-out',
      label: 'Remove old countertops',
      qty: billableSqFt,
      unit: 'sq ft',
      rate: sheet.tearOutPerSqFt,
      amount: billableSqFt * sheet.tearOutPerSqFt,
      note: 'Tear-out and disposal',
    });

  const subtotal = round2(lines.reduce((sum, line) => sum + line.amount, 0));
  if (subtotal > 0 && subtotal < sheet.minimumJob)
    lines.push({
      key: 'minimum',
      label: 'Minimum job charge',
      qty: 1,
      unit: 'job',
      rate: round2(sheet.minimumJob - subtotal),
      amount: round2(sheet.minimumJob - subtotal),
      note: `Jobs under $${sheet.minimumJob} cover the fixed template and install visit`,
    });

  const total = round2(lines.reduce((sum, line) => sum + line.amount, 0));
  return { lines, netSqFt: round2(netSqFt), billableSqFt, subtotal, total, warnings };
}
