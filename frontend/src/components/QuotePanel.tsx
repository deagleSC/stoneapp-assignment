import { useEffect, useRef } from 'react';
import type { Material } from '../design/materials';
import type { Quote, QuoteLine } from '../design/types';
import { formatMoney, formatNumber } from '../lib/format';
import { Badge } from '../ui/Badge';
import { Icon } from '../ui/Icon';
import { Swatch } from '../ui/Swatch';

interface QuotePanelProps {
  quote: Quote;
  material: Material;
  /** False while the drawing has problems; the price is shown but marked as provisional. */
  valid: boolean;
  /** Called with a line's key while it is hovered, so the drawing can show what it charges for. */
  onHoverLine?: (key: string | null) => void;
}

const UNIT: Record<QuoteLine['unit'], string> = { 'sq ft': 'sq ft', 'lin ft': 'lin ft', each: '', job: '' };

function qtyText(line: QuoteLine) {
  if (line.unit === 'job') return null;
  if (line.rate === 0) return `${formatNumber(line.qty)} ${UNIT[line.unit]}`.trim();
  const qty = line.unit === 'each' ? `${line.qty} ×` : `${formatNumber(line.qty)} ${UNIT[line.unit]} ×`;
  return `${qty} ${formatMoney(line.rate)}`;
}

/** The itemised quote, laid out like an invoice. Amounts that change flash briefly. */
export function QuotePanel({ quote, material, valid, onHoverLine }: QuotePanelProps) {
  const previous = useRef<Map<string, number>>(new Map());
  const changed = new Set(
    quote.lines.filter((l) => previous.current.has(l.key) && previous.current.get(l.key) !== l.amount).map((l) => l.key),
  );
  const previousTotal = useRef<number | null>(null);
  const totalChanged = previousTotal.current !== null && previousTotal.current !== quote.total;
  useEffect(() => {
    previous.current = new Map(quote.lines.map((l) => [l.key, l.amount]));
    previousTotal.current = quote.total;
  });

  const perSqFt = quote.billableSqFt > 0 ? quote.total / quote.billableSqFt : 0;

  return (
    <section className="card quote" id="quote" aria-labelledby="quote-title">
      <header className="quote-header">
        <div>
          <h2 id="quote-title" className="card-title">Quote</h2>
          <p className="card-description">Estimate, subject to template</p>
        </div>
        <Swatch material={material} size={36} />
      </header>

      <div className="quote-area">
        <div>
          <span className="quote-area-value num">{quote.netSqFt.toFixed(1)}</span>
          <span className="quote-area-unit"> sq ft</span>
        </div>
        <span className="subtle num">Billed as {quote.billableSqFt} sq ft</span>
      </div>

      <ul className="quote-lines" aria-live="polite">
        {quote.lines.map((line) => {
          const flash = changed.has(line.key);
          return (
            <li key={line.key} className="quote-line" onMouseEnter={() => onHoverLine?.(line.key)} onMouseLeave={() => onHoverLine?.(null)}>
              <div className="quote-line-text">
                <span className="quote-line-label">{line.label}</span>
                {(qtyText(line) || line.note) && (
                  <span className="quote-line-detail num">
                    {[qtyText(line), line.note].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
              <span key={flash ? `${line.amount}` : 'same'} className={['quote-line-amount num', flash ? 'flash' : '', line.amount === 0 ? 'subtle' : ''].join(' ')}>
                {line.amount === 0 ? 'Included' : formatMoney(line.amount)}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="quote-total">
        <span>Total</span>
        <span key={totalChanged ? quote.total : 'same'} className={['quote-total-value num', totalChanged ? 'flash' : ''].join(' ')}>
          {formatMoney(quote.total)}
        </span>
      </div>
      <p className="quote-per-sqft subtle num">≈ {formatMoney(Math.round(perSqFt))} per sq ft, all in</p>

      {(!valid || quote.warnings.length > 0) && (
        <ul className="quote-warnings">
          {!valid && (
            <li><Badge tone="danger" icon="alert">Fix the drawing before quoting</Badge></li>
          )}
          {quote.warnings.filter((w) => valid || !w.includes(':')).map((warning) => (
            <li key={warning} className="quote-warning">
              <Icon name="info" size={14} />
              <span>{warning}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Compact total pinned to the bottom of small screens; jumps to the full quote. */
export function QuoteBar({ quote, hidden }: { quote: Quote; hidden: boolean }) {
  return (
    <div className="quote-bar" data-hidden={hidden || undefined} aria-hidden={hidden || undefined}>
      <div>
        <span className="subtle">Total</span>
        <strong className="num">{formatMoney(quote.total)}</strong>
      </div>
      <a href="#quote" className="btn btn-secondary btn-sm" tabIndex={hidden ? -1 : 0}>
        View breakdown <Icon name="chevronDown" />
      </a>
    </div>
  );
}
