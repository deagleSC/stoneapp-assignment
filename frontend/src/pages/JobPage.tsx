import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CounterDrawing, describeEdge, type DrawingItem, type Emphasis } from '../components/CounterDrawing';
import { CutoutDialog, CutoutsEditor } from '../components/CutoutsEditor';
import { EdgePicker, ExtrasPanel, MaterialPicker } from '../components/OptionsPanel';
import { LegsEditor } from '../components/LegsEditor';
import { QuotePanel } from '../components/QuotePanel';
import { CUTOUT_NAMES, checkCutouts, freeSpot } from '../design/checks';
import { canRadiusCorner, computeGeometry, edgeState } from '../design/geometry';
import { findMaterial } from '../design/materials';
import { CUTOUT_SIZES, makeCutout, type PresetId } from '../design/presets';
import type { CutoutType } from '../design/types';
import { formatFeetInches } from '../design/units';
import { quote as priceDesign } from '../design/pricing';
import { estimateSeams } from '../design/seams';
import { type DesignAction, designReducer, shapeOf } from '../design/reducer';
import { formatDate, formatMoney, formatRelative } from '../lib/format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Dialog } from '../ui/Dialog';
import { EmptyState } from '../ui/EmptyState';
import { Icon, LogoMark } from '../ui/Icon';
import { Segmented } from '../ui/Segmented';
import { Skeleton } from '../ui/Spinner';
import { Swatch } from '../ui/Swatch';
import { getJob, type Job, lastUpdated, parseDesign, updateJob } from '../api';

export function JobPage() {
  const id = Number(useParams().id);
  const { data: job, error } = useQuery({ queryKey: ['jobs', id], queryFn: () => getJob(id) });

  return (
    job && !error ? (
      <Editor key={job.id} job={job} />
    ) : (
      <div className="scroll-area">
        <div className="container page">
          <Link to="/" className="back-link"><Icon name="arrowLeft" /> All jobs</Link>
          {error ? (
            <Card>
              <EmptyState tone="danger" icon="alert" title="Couldn't open this job">{error.message}</EmptyState>
            </Card>
          ) : (
            <div className="stack">
              <Skeleton width={260} height={30} />
              <Skeleton width={200} />
              <Skeleton height={420} />
            </div>
          )}
        </div>
      </div>
    )
  );
}

type ShapeChoice = 'rect' | 'l' | 'u';

function Editor({ job }: { job: Job }) {
  const queryClient = useQueryClient();
  // Parse once: a job from before the editor gets a generated design with
  // random ids, so parsing twice would never compare equal.
  const [initial] = useState(() => parseDesign(job));
  const [design, dispatch] = useReducer(designReducer, initial);
  const [savedJob, setSavedJob] = useState(job);
  const savedJson = useRef(JSON.stringify(initial));
  const dirty = JSON.stringify(design) !== savedJson.current;
  const [edited, setEdited] = useState(false);
  const [hoverLeg, setHoverLeg] = useState<number | null>(null);
  const [pendingShape, setPendingShape] = useState<ShapeChoice | null>(null);
  const [activeItem, setActiveItem] = useState<DrawingItem | null>(null);
  const [hoverLine, setHoverLine] = useState<string | null>(null);
  const [editingCutout, setEditingCutout] = useState<string | null>(null);

  const act = (action: DesignAction) => {
    setEdited(action.type !== 'applyPreset');
    dispatch(action);
  };

  const piece = design.pieces[0];
  const material = findMaterial(design.materialId);
  const geometry = useMemo(() => computeGeometry(piece.legs, piece.rotation), [piece.legs, piece.rotation]);
  const shape = shapeOf(piece);

  const seams = useMemo(() => estimateSeams(piece, geometry, material), [piece, geometry, material]);
  const quote = useMemo(() => priceDesign(design), [design]);
  const valid = geometry.issues.length === 0;
  const [tab, setTab] = useState<'drawing' | 'options' | 'quote'>('drawing');
  const problems = useMemo(() => checkCutouts(piece), [piece]);
  const problemIds = useMemo(() => new Set(problems.map((p) => p.cutoutId)), [problems]);
  const wallEdgeKeys = geometry.edges.filter((e) => edgeState(piece, e) === 'wall').map((e) => e.key);
  const emphasis = useMemo(() => emphasisFor(hoverLine, piece, geometry, seams.length > 0), [hoverLine, piece, geometry, seams]);

  const save = useMutation({
    mutationFn: () => {
      const designJson = JSON.stringify(design);
      return updateJob({ ...savedJob, material: material.name, designJson, quoteTotal: quote.total, areaSqFt: quote.netSqFt }).then((saved) => ({ saved, designJson }));
    },
    onSuccess: ({ saved, designJson }) => {
      savedJson.current = designJson;
      setSavedJob(saved);
      queryClient.setQueryData(['jobs', saved.id], saved);
      queryClient.invalidateQueries({ queryKey: ['jobs'], exact: true });
    },
  });
  const saveNow = useCallback(() => {
    if (!save.isPending) save.mutate();
  }, [save]);

  // Cmd/Ctrl+S saves; leaving with unsaved changes asks first.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveNow();
      }
    };
    const onUnload = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [dirty, saveNow]);

  // A saved quote is a snapshot. If today's prices give a different total, say so.
  const priceChanged = !dirty && savedJob.quoteTotal > 0 && Math.abs(savedJob.quoteTotal - quote.total) > 0.005;

  const addCutout = (type: CutoutType) => {
    const spot = freeSpot(piece, CUTOUT_SIZES[type].width);
    const cutout = makeCutout(type, spot.legIndex, spot.offset);
    act({ type: 'addCutout', cutout });
    setEditingCutout(cutout.id);
  };

  const chooseShape = (next: ShapeChoice) => {
    if (next === shape) return;
    if (edited) setPendingShape(next);
    else act({ type: 'applyPreset', preset: next as PresetId });
  };

  return (
    <div className="workspace" data-tab={tab}>
      <div className="job-bar">
        <Link to="/" className="icon-btn" aria-label="All jobs" title="All jobs"><Icon name="arrowLeft" /></Link>
        <div className="job-bar-title">
          <h1 className="truncate">{job.customerName}</h1>
          <div className="job-bar-meta">
            <Swatch material={material} size={14} />
            <span className="truncate">{material.name}</span>
            <span className="subtle hide-mobile">·</span>
            <span className="subtle hide-mobile" title={`Created ${formatDate(savedJob.createdDate)}`}>Updated {formatRelative(lastUpdated(savedJob))}</span>
          </div>
        </div>
        <div className="page-actions">
          <Button variant="ghost" icon="print" onClick={() => window.print()} title="Print a customer quote" className="hide-mobile">
            Print
          </Button>
          <SaveStatus dirty={dirty} pending={save.isPending} error={save.error} saved={save.isSuccess} />
          <Button variant="primary" icon="save" onClick={saveNow} loading={save.isPending} disabled={!dirty && !save.isError} title="Save (⌘S)">
            Save
          </Button>
        </div>
      </div>
      {priceChanged && (
        <div className="alert alert-warning workspace-alert" role="status">
          <Icon name="info" /> Prices have changed since this quote was saved at {formatMoney(savedJob.quoteTotal)}. Save to update it to {formatMoney(quote.total)}.
        </div>
      )}

      {/* Only shown when printing: a customer-facing heading. */}
      <header className="print-only print-header">
        <div className="print-brand"><LogoMark size={22} /> Counter Quote</div>
        <h1>Countertop estimate</h1>
        <dl>
          <div><dt>Customer</dt><dd>{job.customerName}</dd></div>
          <div><dt>Material</dt><dd>{material.name}, {design.thickness}</dd></div>
          <div><dt>Date</dt><dd>{formatDate(new Date().toISOString())}</dd></div>
          <div><dt>Job</dt><dd>#{job.id}</dd></div>
        </dl>
      </header>

      <div className="workspace-tabs" role="tablist" aria-label="Editor panels">
        {([
          ['drawing', 'Drawing'],
          ['options', 'Options'],
          ['quote', `Quote · ${formatMoney(quote.total)}`],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls={`pane-${id}`} aria-selected={tab === id} className="workspace-tab" onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      <div className="workspace-columns">
        <div className="pane pane-options" id="pane-options" role="tabpanel" aria-labelledby="tab-options">
          <section className="panel-section">
            <h2>Shape</h2>
            <p className="panel-hint">Measure each run along the wall, the way you'd run a tape. Corners are counted once.</p>
            <LegsEditor legs={piece.legs} issues={geometry.issues} dispatch={act} onHoverLeg={setHoverLeg} />
          </section>
          <section className="panel-section">
            <h2>Material</h2>
            <p className="panel-hint">Priced per sq ft installed: template, fabrication, delivery and install.</p>
            <MaterialPicker design={design} dispatch={act} />
          </section>
          <section className="panel-section">
            <h2>Edge profile</h2>
            <p className="panel-hint">Applies to every finished edge. Click edges on the drawing to choose which are finished.</p>
            <EdgePicker design={design} dispatch={act} />
          </section>
          <section className="panel-section">
            <h2>Sinks &amp; cutouts</h2>
            <p className="panel-hint">Click one on the drawing to edit it.</p>
            <CutoutsEditor
              cutouts={piece.cutouts} legs={piece.legs} problems={problems} dispatch={act}
              onAdd={addCutout} onEdit={setEditingCutout}
              onHover={(id) => setActiveItem(id ? { kind: 'cutout', id } : null)}
            />
          </section>
          <section className="panel-section">
            <h2>Extras</h2>
            <ExtrasPanel design={design} dispatch={act} wallEdgeKeys={wallEdgeKeys} />
          </section>
        </div>

        <section className="pane pane-drawing drawing-card" id="pane-drawing" role="tabpanel" aria-labelledby="tab-drawing">
          <div className="drawing-toolbar">
            <Segmented
              label="Shape"
              value={shape === 'custom' ? ('custom' as ShapeChoice) : shape}
              onChange={chooseShape}
              options={[
                { value: 'rect', label: <><ShapeIcon shape="rect" /> Straight</> },
                { value: 'l', label: <><ShapeIcon shape="l" /> L-shape</> },
                { value: 'u', label: <><ShapeIcon shape="u" /> U-shape</> },
              ]}
            />
            <span className="toolbar-spacer" />
            <Button size="sm" variant="ghost" icon="rotate" onClick={() => act({ type: 'rotate', degrees: 90 })} aria-label="Rotate 90°" title="Rotate 90°">
              <span className="rotate-label">Rotate</span>
            </Button>
          </div>
          <div className="drawing-canvas">
            <CounterDrawing
              piece={piece}
              geometry={geometry}
              material={material}
              highlightLeg={hoverLeg}
              seams={seams}
              emphasis={emphasis}
              activeItem={activeItem}
              problemCutouts={problemIds}
              onItemHover={setActiveItem}
              onToggleEdge={(edge) => act({ type: 'setEdge', key: edge.key, state: edgeState(piece, edge) === 'finished' ? 'wall' : 'finished' })}
              onToggleCorner={(corner) => act({ type: 'toggleCorner', key: corner.key })}
              onEditCutout={setEditingCutout}
            />
          </div>
          <div className="drawing-info" aria-live="polite">
            <InfoText item={activeItem} piece={piece} geometry={geometry} />
          </div>
          <div className="drawing-footer">
            <span className="legend-item"><span className="legend-line legend-finished" /> Finished edge</span>
            <span className="legend-item"><span className="legend-wall" /> Wall</span>
            <span className="legend-item"><span className="legend-line legend-centre" /> Sink centreline</span>
            {seams.length > 0 && <span className="legend-item"><span className="legend-line legend-seam" /> Seam (estimated)</span>}
            <span className="legend-item subtle">Grid: 1 ft</span>
          </div>
        </section>

        <div className="pane pane-quote" id="pane-quote" role="tabpanel" aria-labelledby="tab-quote">
          <QuotePanel quote={quote} material={material} valid={valid} onHoverLine={setHoverLine} />
          <p className="print-only print-footnote">
            This is an estimate based on the measurements above. Final dimensions, seam positions and price are confirmed when we
            template on site. Prices include template, fabrication, delivery and installation unless listed otherwise.
          </p>
        </div>
      </div>

      <CutoutDialog
        key={editingCutout ?? 'none'}
        cutout={piece.cutouts.find((c) => c.id === editingCutout) ?? null}
        legs={piece.legs}
        onClose={() => setEditingCutout(null)}
        onSave={({ id, ...patch }) => {
          act({ type: 'updateCutout', id, patch });
          setEditingCutout(null);
        }}
        onDelete={(id) => {
          act({ type: 'removeCutout', id });
          setEditingCutout(null);
        }}
      />

      <Dialog
        open={pendingShape !== null}
        onClose={() => setPendingShape(null)}
        title={`Switch to ${pendingShape === 'rect' ? 'a straight run' : pendingShape === 'l' ? 'an L-shape' : 'a U-shape'}?`}
        description="This replaces the current legs, edges and cutouts with the standard shape. You can't undo this yet."
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingShape(null)} data-autofocus>Keep editing</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (pendingShape) act({ type: 'applyPreset', preset: pendingShape });
                setPendingShape(null);
              }}
            >
              Switch shape
            </Button>
          </>
        }
      />
    </div>
  );
}

function SaveStatus({ dirty, pending, error, saved }: { dirty: boolean; pending: boolean; error: Error | null; saved: boolean }) {
  if (pending) return <span className="save-status">Saving…</span>;
  if (error && dirty) return <span className="save-status save-error" role="alert"><Icon name="alert" size={14} /> Couldn't save: {error.message}</span>;
  if (dirty) return <span className="save-status save-dirty"><span className="dot" /> Unsaved changes</span>;
  return <span className="save-status save-ok">{saved && <Icon name="check" size={14} />} {saved ? 'Saved' : 'All changes saved'}</span>;
}

/** What the hovered quote line charges for, to highlight on the drawing. */
function emphasisFor(key: string | null, piece: ReturnType<typeof designReducer>['pieces'][number], geometry: ReturnType<typeof computeGeometry>, hasSeams: boolean): Emphasis | null {
  if (!key) return null;
  const finished = geometry.edges.filter((e) => edgeState(piece, e) === 'finished').map((e) => e.key);
  if (key === 'edge') return { edges: finished };
  if (key === 'radius') return { corners: geometry.corners.filter((c) => piece.corners[c.key] === 'radius' && canRadiusCorner(piece, geometry, c)).map((c) => c.key) };
  if (key === 'seams') return hasSeams ? { seams: true } : null;
  if (key === 'faucet') return { cutouts: piece.cutouts.filter((c) => c.faucetHoles > 0).map((c) => c.id) };
  if (key.startsWith('cutout-')) return { cutouts: piece.cutouts.filter((c) => `cutout-${c.type}` === key).map((c) => c.id) };
  if (key.startsWith('splash-')) {
    const value = key === 'splash-4in' ? '4in' : 'full';
    return { edges: Object.entries(piece.backsplash).filter(([, v]) => v === value).map(([k]) => k) };
  }
  return null;
}

/** One line under the drawing describing what's under the pointer, or how to use it. */
function InfoText({ item, piece, geometry }: { item: DrawingItem | null; piece: ReturnType<typeof designReducer>['pieces'][number]; geometry: ReturnType<typeof computeGeometry> }) {
  if (item?.kind === 'edge') {
    const edge = geometry.edges.find((e) => e.key === item.key);
    if (edge) {
      const state = edgeState(piece, edge);
      return (
        <>
          <strong>{describeEdge(edge)}</strong> · {formatFeetInches(edge.length)} · {state === 'finished' ? 'finished' : 'against a wall'}
          <span className="subtle"> · Click to mark as {state === 'finished' ? 'against a wall' : 'finished'}</span>
        </>
      );
    }
  }
  if (item?.kind === 'corner') {
    const round = piece.corners[item.key] === 'radius';
    return <><strong>Outside corner</strong> · {round ? 'rounded' : 'square'}<span className="subtle"> · Click to make it {round ? 'square' : 'rounded'}</span></>;
  }
  if (item?.kind === 'cutout') {
    const c = piece.cutouts.find((x) => x.id === item.id);
    if (c) return <><strong>{CUTOUT_NAMES[c.type]}</strong> · leg {c.legIndex + 1}, centre at {formatFeetInches(c.offset)}<span className="subtle"> · Click to edit</span></>;
  }
  return <span className="subtle"><Icon name="info" size={13} /> Click an edge to switch it between finished and wall · click a dot to round a corner · click a sink to edit it</span>;
}

/** Tiny plan-view glyphs for the shape switcher. */
function ShapeIcon({ shape }: { shape: ShapeChoice }) {
  const d = { rect: 'M3 9h18v6H3z', l: 'M3 5h18v14h-5V10H3z', u: 'M3 19V5h18v14h-5v-9H8v9z' }[shape];
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path d={d} fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
