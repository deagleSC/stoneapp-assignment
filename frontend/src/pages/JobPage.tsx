import { useQuery } from '@tanstack/react-query';
import { useMemo, useReducer, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CounterDrawing } from '../components/CounterDrawing';
import { LegsEditor } from '../components/LegsEditor';
import { computeGeometry, edgeState } from '../design/geometry';
import { findMaterial, materialFromLegacyName } from '../design/materials';
import { makeDesign, type PresetId } from '../design/presets';
import { type DesignAction, designReducer, shapeOf } from '../design/reducer';
import { formatDate, formatLinFt, formatSqFt } from '../lib/format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Dialog } from '../ui/Dialog';
import { EmptyState } from '../ui/EmptyState';
import { Icon } from '../ui/Icon';
import { Segmented } from '../ui/Segmented';
import { Skeleton } from '../ui/Spinner';
import { Swatch } from '../ui/Swatch';
import { getJob, type Job } from '../api';

export function JobPage() {
  const id = Number(useParams().id);
  const { data: job, error } = useQuery({ queryKey: ['jobs', id], queryFn: () => getJob(id) });

  return (
    <div className="container page">
      <Link to="/" className="back-link"><Icon name="arrowLeft" /> All jobs</Link>
      {error ? (
        <Card>
          <EmptyState tone="danger" icon="alert" title="Couldn't open this job">{error.message}</EmptyState>
        </Card>
      ) : job ? (
        <Editor key={job.id} job={job} />
      ) : (
        <div className="stack">
          <Skeleton width={260} height={30} />
          <Skeleton width={200} />
          <Skeleton height={420} />
        </div>
      )}
    </div>
  );
}

type ShapeChoice = 'rect' | 'l' | 'u';

function Editor({ job }: { job: Job }) {
  const [design, dispatch] = useReducer(designReducer, job, (j) => makeDesign('l', materialFromLegacyName(j.material).id));
  const [edited, setEdited] = useState(false);
  const [hoverLeg, setHoverLeg] = useState<number | null>(null);
  const [pendingShape, setPendingShape] = useState<ShapeChoice | null>(null);

  const act = (action: DesignAction) => {
    setEdited(action.type !== 'applyPreset');
    dispatch(action);
  };

  const piece = design.pieces[0];
  const material = findMaterial(design.materialId);
  const geometry = useMemo(() => computeGeometry(piece.legs, piece.rotation), [piece.legs, piece.rotation]);
  const shape = shapeOf(piece);

  const finishedLength = geometry.edges.filter((e) => edgeState(piece, e) === 'finished').reduce((sum, e) => sum + e.length, 0);
  const valid = geometry.issues.length === 0;

  const chooseShape = (next: ShapeChoice) => {
    if (next === shape) return;
    if (edited) setPendingShape(next);
    else act({ type: 'applyPreset', preset: next as PresetId });
  };

  return (
    <>
      <div className="page-header">
        <div style={{ minWidth: 0 }}>
          <h1 className="truncate">{job.customerName}</h1>
          <div className="row" style={{ marginTop: 'var(--space-2)' }}>
            <Swatch material={material} size={18} />
            <span className="muted">{material.name}</span>
            <span className="subtle">·</span>
            <span className="subtle">Created {formatDate(job.createdDate)}</span>
          </div>
        </div>
      </div>

      <div className="editor">
        <div className="editor-main">
          <section className="card drawing-card" aria-label="Drawing">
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
              <Button size="sm" variant="ghost" icon="rotate" onClick={() => act({ type: 'rotate', degrees: 90 })}>
                Rotate
              </Button>
            </div>
            <div className="drawing-canvas">
              <CounterDrawing piece={piece} geometry={geometry} material={material} highlightLeg={hoverLeg} />
            </div>
            <div className="drawing-footer">
              <span className="legend-item"><span className="legend-line legend-finished" /> Finished edge</span>
              <span className="legend-item"><span className="legend-wall" /> Wall</span>
              <span className="legend-item"><span className="legend-line legend-centre" /> Sink centreline</span>
              <span className="legend-item subtle">Grid: 1 ft</span>
            </div>
          </section>

          <Card title="Shape" description="Measure each run along the wall, the way you'd run a tape. Corners are counted once.">
            <LegsEditor legs={piece.legs} issues={geometry.issues} dispatch={act} onHoverLeg={setHoverLeg} />
          </Card>
        </div>

        <aside className="editor-side">
          <Card title="Summary" className="summary-card">
            <div className="summary-area">
              <span className="summary-value num">{valid ? formatSqFt(geometry.area) : '—'}</span>
              <span className="subtle">Countertop area</span>
            </div>
            <dl className="summary-list">
              <div><dt>Material</dt><dd><Swatch material={material} size={16} /> {material.name}</dd></div>
              <div><dt>Legs</dt><dd className="num">{piece.legs.length}</dd></div>
              <div><dt>Finished edge</dt><dd className="num">{formatLinFt(finishedLength)}</dd></div>
              <div><dt>Cutouts</dt><dd className="num">{piece.cutouts.length}</dd></div>
            </dl>
            {!valid && (
              <div className="alert alert-danger" role="status">
                <Icon name="alert" /> Fix the highlighted leg to see the area.
              </div>
            )}
            <p className="summary-note subtle">The itemised price will appear here.</p>
          </Card>
        </aside>
      </div>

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
    </>
  );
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
