import { useState } from 'react';
import { CUTOUT_NAMES, type CutoutProblem, FRONT_SETBACK } from '../design/checks';
import { CUTOUT_SIZES } from '../design/presets';
import { PRICE_SHEET } from '../design/pricing';
import type { DesignAction } from '../design/reducer';
import type { Cutout, CutoutType, Leg } from '../design/types';
import { formatFeetInches, formatInches } from '../design/units';
import { formatMoney } from '../lib/format';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { Field, Select } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { Segmented } from '../ui/Segmented';
import { MeasureInput } from './MeasureInput';

const TYPES: CutoutType[] = ['undermount-sink', 'dropin-sink', 'farmhouse-sink', 'vanity-sink', 'cooktop', 'outlet'];
const isSink = (type: CutoutType) => type.endsWith('sink');

function CutoutGlyph({ type }: { type: CutoutType }) {
  if (type === 'cooktop')
    return (
      <svg width="28" height="20" viewBox="0 0 28 20" aria-hidden="true">
        <rect x="1" y="1" width="26" height="18" rx="2" fill="#34322f" />
        {[[8, 6], [20, 6], [8, 14], [20, 14]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="none" stroke="#a39d93" />)}
      </svg>
    );
  if (type === 'outlet')
    return <svg width="28" height="20" viewBox="0 0 28 20" aria-hidden="true"><rect x="9" y="5" width="10" height="10" rx="1" fill="#fff" stroke="currentColor" /></svg>;
  return (
    <svg width="28" height="20" viewBox="0 0 28 20" aria-hidden="true">
      <rect x="1.5" y="2.5" width="25" height="16" rx={type === 'vanity-sink' ? 8 : 3} fill="#fff" stroke="currentColor" strokeWidth={type === 'dropin-sink' ? 2.5 : 1.25} />
      <circle cx="14" cy="10.5" r="1.5" fill="none" stroke="currentColor" />
    </svg>
  );
}

interface CutoutsEditorProps {
  cutouts: Cutout[];
  legs: Leg[];
  problems: CutoutProblem[];
  dispatch: (action: DesignAction) => void;
  onAdd: (type: CutoutType) => void;
  onEdit: (id: string) => void;
  onHover: (id: string | null) => void;
}

export function CutoutsEditor({ cutouts, problems, dispatch, onAdd, onEdit, onHover }: CutoutsEditorProps) {
  return (
    <div className="stack">
      {cutouts.length === 0 ? (
        <p className="option-hint">No cutouts yet. Add a sink or cooktop below.</p>
      ) : (
        <ul className="cutout-list">
          {cutouts.map((c) => {
            const problem = problems.find((p) => p.cutoutId === c.id);
            return (
              <li key={c.id} className="cutout-row" onMouseEnter={() => onHover(c.id)} onMouseLeave={() => onHover(null)}>
                <span className="cutout-glyph"><CutoutGlyph type={c.type} /></span>
                <div className="cutout-text">
                  <span className="choice-title">{CUTOUT_NAMES[c.type]}</span>
                  <span className="choice-caption num">
                    Leg {c.legIndex + 1} · centre at {formatFeetInches(c.offset)} · {formatInches(c.width)} × {formatInches(c.depth)}
                    {c.faucetHoles > 0 && ` · ${c.faucetHoles} faucet hole${c.faucetHoles > 1 ? 's' : ''}`}
                  </span>
                  {problem && <span className="cutout-problem"><Icon name="alert" size={12} /> {problem.message.replace(/^[^:]+: /, '')}</span>}
                </div>
                <Button size="sm" variant="ghost" onClick={() => onEdit(c.id)} onFocus={() => onHover(c.id)} onBlur={() => onHover(null)}>Edit</Button>
                <button type="button" className="icon-btn" aria-label={`Remove ${CUTOUT_NAMES[c.type].toLowerCase()}`} onClick={() => dispatch({ type: 'removeCutout', id: c.id })}>
                  <Icon name="trash" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="row">
        <Button size="sm" icon="plus" onClick={() => onAdd('undermount-sink')}>Sink</Button>
        <Button size="sm" icon="plus" onClick={() => onAdd('cooktop')}>Cooktop</Button>
        <Button size="sm" icon="plus" onClick={() => onAdd('outlet')}>Outlet</Button>
      </div>
    </div>
  );
}

interface CutoutDialogProps {
  cutout: Cutout | null;
  legs: Leg[];
  onClose: () => void;
  onSave: (cutout: Cutout) => void;
  onDelete: (id: string) => void;
}

/** Edit one cutout. Changes are kept in a draft until "Save". */
export function CutoutDialog({ cutout, legs, onClose, onSave, onDelete }: CutoutDialogProps) {
  // Remounted per cutout (see the key in JobPage), so the draft starts from it.
  const [draft, setDraft] = useState<Cutout | null>(cutout);
  const set = (patch: Partial<Cutout>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const leg = draft ? legs[draft.legIndex] : undefined;

  return (
    <Dialog
      open={cutout !== null}
      onClose={onClose}
      size="md"
      title={draft ? `Edit ${CUTOUT_NAMES[draft.type].toLowerCase()}` : ''}
      description="Position is measured from the start of the leg to the centre of the cutout."
      footer={
        draft && (
          <>
            <Button variant="ghost" icon="trash" className="dialog-delete" onClick={() => onDelete(draft.id)}>Remove</Button>
            <Button variant="ghost" onClick={onClose} data-autofocus>Cancel</Button>
            <Button variant="primary" onClick={() => onSave(draft)}>Save</Button>
          </>
        )
      }
    >
      {draft && (
        <div className="stack" style={{ gap: 'var(--space-4)' }}>
          <div className="option-grid option-grid-3" role="radiogroup" aria-label="Type">
            {TYPES.map((type) => (
              <label key={type} className="choice choice-compact">
                <input
                  type="radio" name="cutout-type" checked={draft.type === type}
                  onChange={() => set({ type, width: CUTOUT_SIZES[type].width, depth: CUTOUT_SIZES[type].depth, faucetHoles: isSink(type) ? Math.max(1, draft.faucetHoles) : 0 })}
                />
                <span className="cutout-glyph"><CutoutGlyph type={type} /></span>
                <span className="choice-text">
                  <span className="choice-title">{CUTOUT_NAMES[type]}</span>
                  <span className="choice-caption num">{formatMoney(PRICE_SHEET.cutouts[type])}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="dialog-fields">
            <Field label="Leg">
              {(c) => (
                <Select {...c} value={draft.legIndex} onChange={(e) => set({ legIndex: Number(e.target.value), offset: Math.min(draft.offset, legs[Number(e.target.value)].length / 2) })}>
                  {legs.map((l, i) => <option key={l.id} value={i}>Leg {i + 1} ({formatFeetInches(l.length)})</option>)}
                </Select>
              )}
            </Field>
            <Field label="Centre from start of leg">
              {(c) => <MeasureInput id={c.id} size="md" kind="ft-in" value={draft.offset} min={0} max={leg?.length ?? 480} onCommit={(offset) => set({ offset })} />}
            </Field>
            <Field label="Width">
              {(c) => <MeasureInput id={c.id} size="md" kind="in" value={draft.width} min={2} max={60} onCommit={(width) => set({ width })} />}
            </Field>
            <Field label="Front to back" hint={leg ? `Fits up to ${formatInches(leg.depth - FRONT_SETBACK[draft.type] - 1)}` : undefined}>
              {(c) => <MeasureInput id={c.id} size="md" kind="in" value={draft.depth} min={2} max={40} onCommit={(depth) => set({ depth })} />}
            </Field>
          </div>
          {isSink(draft.type) && (
            <div className="option-row">
              <div>
                <span className="option-label">Faucet holes</span>
                <p className="option-hint">{formatMoney(PRICE_SHEET.faucetHole)} each: faucet, sprayer, soap, air gap</p>
              </div>
              <Segmented
                label="Faucet holes" size="sm" value={String(draft.faucetHoles) as '0'}
                onChange={(v) => set({ faucetHoles: Number(v) })}
                options={['0', '1', '2', '3'].map((v) => ({ value: v as '0', label: v }))}
              />
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}

