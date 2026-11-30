import { useId, useState } from 'react';
import { cornerAngleForTurn, type Issue, MAX_CORNER_ANGLE, MIN_CORNER_ANGLE } from '../design/geometry';
import type { DesignAction } from '../design/reducer';
import { MAX_LEGS } from '../design/reducer';
import type { Leg } from '../design/types';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Segmented } from '../ui/Segmented';
import { MeasureInput } from './MeasureInput';

interface LegsEditorProps {
  legs: Leg[];
  issues: Issue[];
  dispatch: (action: DesignAction) => void;
  onHoverLeg: (index: number | null) => void;
}

/** One row per leg: length along the wall, depth, and the corner into the next leg. */
export function LegsEditor({ legs, issues, dispatch, onHoverLeg }: LegsEditorProps) {
  const headId = useId();
  const [inputErrors, setInputErrors] = useState<Record<string, string | null>>({});
  const setError = (key: string) => (message: string | null) => setInputErrors((e) => ({ ...e, [key]: message }));

  return (
    <div className="legs" role="table" aria-label="Legs">
      <div className="legs-row legs-head" role="row">
        <span role="columnheader">Leg</span>
        <span role="columnheader" id={`${headId}-len`}>Length <span className="subtle">along wall</span></span>
        <span role="columnheader" id={`${headId}-dep`}>Depth</span>
        <span role="columnheader" id={`${headId}-cor`}>Corner to next leg</span>
        <span role="columnheader"><span className="visually-hidden">Remove</span></span>
      </div>
      {legs.map((leg, i) => {
        const last = i === legs.length - 1;
        const rowIssues = issues.filter((issue) => issue.legIndex === i);
        const messages = [
          ...['len', 'dep', 'ang'].map((f) => inputErrors[`${leg.id}-${f}`]).filter((m): m is string => !!m),
          ...rowIssues.map((issue) => issue.message),
        ];
        const errorId = `${headId}-err-${i}`;
        return (
          <div
            key={leg.id}
            className={['legs-row', messages.length ? 'legs-row-invalid' : ''].join(' ')}
            role="row"
            onMouseEnter={() => onHoverLeg(i)}
            onMouseLeave={() => onHoverLeg(null)}
            onFocus={() => onHoverLeg(i)}
            onBlur={() => onHoverLeg(null)}
          >
            <span role="cell" className="leg-number" aria-label={`Leg ${i + 1}`}>{i + 1}</span>
            <span role="cell" className="legs-cell" data-label="Length">
              <MeasureInput
                kind="ft-in"
                value={leg.length}
                min={6}
                max={480}
                aria-label={`Leg ${i + 1} length along the wall`}
                aria-describedby={messages.length ? errorId : undefined}
                onError={setError(`${leg.id}-len`)}
                onCommit={(length) => dispatch({ type: 'setLeg', index: i, patch: { length } })}
              />
            </span>
            <span role="cell" className="legs-cell" data-label="Depth">
              <MeasureInput
                kind="in"
                value={leg.depth}
                min={6}
                max={72}
                aria-label={`Leg ${i + 1} depth`}
                aria-describedby={messages.length ? errorId : undefined}
                onError={setError(`${leg.id}-dep`)}
                onCommit={(depth) => dispatch({ type: 'setLeg', index: i, patch: { depth } })}
              />
            </span>
            <span role="cell" className="legs-cell legs-corner" data-label="Corner">
              {last ? (
                <span className="subtle legs-end">End of counter</span>
              ) : (
                <>
                  <MeasureInput
                    kind="deg"
                    className="angle-input"
                    value={cornerAngleForTurn(leg.turn)}
                    min={MIN_CORNER_ANGLE}
                    max={MAX_CORNER_ANGLE}
                    aria-label={`Corner angle after leg ${i + 1}`}
                    onError={setError(`${leg.id}-ang`)}
                    onCommit={(angle) =>
                      dispatch({ type: 'setLeg', index: i, patch: { turn: Math.sign(leg.turn || 1) * (180 - angle) } })
                    }
                  />
                  <Segmented
                    label={`Direction of the turn after leg ${i + 1}`}
                    size="sm"
                    value={leg.turn >= 0 ? 'right' : 'left'}
                    onChange={(side) =>
                      dispatch({ type: 'setLeg', index: i, patch: { turn: (side === 'right' ? 1 : -1) * Math.abs(leg.turn || 90) } })
                    }
                    options={[
                      { value: 'left', label: 'Left' },
                      { value: 'right', label: 'Right' },
                    ]}
                  />
                </>
              )}
            </span>
            <span role="cell" className="legs-remove">
              <button
                type="button"
                className="icon-btn"
                onClick={() => dispatch({ type: 'removeLeg', index: i })}
                disabled={legs.length === 1}
                aria-label={`Remove leg ${i + 1}`}
                title={legs.length === 1 ? 'A counter needs at least one leg' : `Remove leg ${i + 1}`}
              >
                <Icon name="trash" />
              </button>
            </span>
            {messages.length > 0 && (
              <p className="legs-error" id={errorId} role="alert">
                <Icon name="alert" size={14} /> {messages[0]}
              </p>
            )}
          </div>
        );
      })}
      <div className="legs-footer">
        <Button size="sm" variant="ghost" icon="plus" onClick={() => dispatch({ type: 'addLeg' })} disabled={legs.length >= MAX_LEGS}>
          Add leg
        </Button>
        <span className="subtle legs-tip">
          Type <kbd>10'6"</kbd>, <kbd>10 6</kbd> or <kbd>126</kbd>. <kbd>↑</kbd>/<kbd>↓</kbd> nudge by ½″.
        </span>
      </div>
    </div>
  );
}
