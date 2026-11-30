// Temporary gallery of every UI primitive in every state, for visual review.
// Removed before hand-in (Phase 7).

import { useState } from 'react';
import { CounterDrawing } from '../components/CounterDrawing';
import { QuotePanel } from '../components/QuotePanel';
import { quote } from '../design/pricing';
import { makeDesign } from '../design/presets';
import { computeGeometry } from '../design/geometry';
import { findMaterial } from '../design/materials';
import { makeCutout, makePiece } from '../design/presets';
import type { Design } from '../design/types';
import type { Piece } from '../design/types';
import { MATERIALS } from '../design/materials';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Dialog } from '../ui/Dialog';
import { EmptyState } from '../ui/EmptyState';
import { Field, Input, Select } from '../ui/Field';
import { Icon, type IconName } from '../ui/Icon';
import { Segmented } from '../ui/Segmented';
import { Skeleton, Spinner } from '../ui/Spinner';
import { Swatch } from '../ui/Swatch';

const TOKENS = ['--bg', '--surface', '--surface-sunken', '--border', '--text', '--text-muted', '--accent', '--accent-soft', '--danger', '--warning', '--success', '--wall', '--seam'];
const ICONS: IconName[] = ['plus', 'check', 'x', 'trash', 'alert', 'info', 'chevronDown', 'chevronRight', 'arrowRight', 'arrowLeft', 'print', 'undo', 'ruler', 'sink', 'layers', 'file', 'save'];

export function DevUiPage() {
  const [shape, setShape] = useState<'rect' | 'l' | 'u'>('l');
  const [turn, setTurn] = useState<'left' | 'right'>('right');
  const [dialogOpen, setDialogOpen] = useState(() => new URLSearchParams(location.search).has('dialog'));

  return (
    <div className="scroll-area">
    <div className="container page gallery">
      <div className="page-header">
        <div>
          <h1>UI kit</h1>
          <p>Every primitive in every state. Development only.</p>
        </div>
      </div>

      <Card title="Drawings" description="Edge cases for the plan view.">
        <div className="gallery-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))' }}>
          {DRAWING_CASES.map(({ title, piece, materialId }) => (
            <div key={title} className="card drawing-card">
              <div className="drawing-toolbar"><strong>{title}</strong></div>
              <div className="drawing-canvas" style={{ ['--drawing-h' as string]: '300px' }}>
                <CounterDrawing piece={piece} geometry={computeGeometry(piece.legs, piece.rotation)} material={findMaterial(materialId)} />
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Quotes" description="Short, fully loaded, and below the minimum.">
        <div className="gallery-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', alignItems: 'start' }}>
          {QUOTE_CASES.map((d, i) => (
            <QuotePanel key={i} quote={quote(d)} material={findMaterial(d.materialId)} valid />
          ))}
        </div>
      </Card>

      <Card title="Colour tokens">
        <div className="gallery-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))' }}>
          {TOKENS.map((token) => (
            <div key={token} className="token-swatch">
              <span style={{ background: `var(${token})` }} />
              <span>{token}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Buttons">
        <div className="stack">
          <div className="row">
            <Button variant="primary" icon="plus">Primary</Button>
            <Button>Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger" icon="trash">Delete</Button>
            <Button variant="primary" loading>Saving</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="row">
            <Button variant="primary" size="sm" iconAfter="arrowRight">Small primary</Button>
            <Button size="sm" icon="print">Print</Button>
            <Button size="sm" variant="ghost" icon="undo">Undo</Button>
            <button className="icon-btn" aria-label="Close"><Icon name="x" /></button>
          </div>
        </div>
      </Card>

      <div className="gallery-grid">
        <Card title="Fields">
          <div className="stack">
            <Field label="Customer" hint="A name or job reference.">
              {(c) => <Input {...c} placeholder="Customer name" />}
            </Field>
            <Field label="Length" error="Enter a length like 10′ 6″ or 126.">
              {(c) => <Input {...c} defaultValue="ten feet" />}
            </Field>
            <Field label="Edge profile" aside="optional">
              {(c) => (
                <Select {...c} defaultValue="ogee">
                  <option value="eased">Eased (included)</option>
                  <option value="ogee">Ogee</option>
                </Select>
              )}
            </Field>
            <Field label="Disabled">{(c) => <Input {...c} disabled value="Can't edit" readOnly />}</Field>
          </div>
        </Card>

        <Card title="Segmented">
          <div className="stack">
            <Segmented
              label="Shape"
              value={shape}
              onChange={setShape}
              options={[
                { value: 'rect', label: 'Straight' },
                { value: 'l', label: 'L-shape' },
                { value: 'u', label: 'U-shape' },
              ]}
            />
            <Segmented
              label="Turn"
              size="sm"
              value={turn}
              onChange={setTurn}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'right', label: 'Right' },
              ]}
            />
            <Segmented
              label="Thickness"
              fullWidth
              value="3cm"
              onChange={() => {}}
              options={[
                { value: '2cm', label: '2 cm' },
                { value: '3cm', label: '3 cm' },
              ]}
            />
          </div>
        </Card>

        <Card title="Badges and status">
          <div className="stack">
            <div className="row">
              <Badge>Draft</Badge>
              <Badge tone="accent">Quartz</Badge>
              <Badge tone="success" icon="check">Saved</Badge>
              <Badge tone="warning" icon="alert">1 seam</Badge>
              <Badge tone="danger">Invalid</Badge>
            </div>
            <div className="row muted"><Spinner /> Loading…</div>
            <div className="stack" style={{ gap: 8 }}>
              <Skeleton width="70%" />
              <Skeleton width="45%" />
            </div>
            <div className="alert alert-warning"><Icon name="alert" /> Sink is 2″ from the corner.</div>
            <div className="alert alert-danger"><Icon name="alert" /> Couldn't save. Try again.</div>
          </div>
        </Card>
      </div>

      <Card title="Materials" description="Procedural stone textures, no image files.">
        <div className="gallery-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
          {MATERIALS.map((m) => (
            <div key={m.id} className="stack" style={{ gap: 8 }}>
              <Swatch material={m} size={150} />
              <span className="choice-title">{m.name}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="gallery-grid">
        <Card title="Icons">
          <div className="row" style={{ gap: 16 }}>
            {ICONS.map((name) => (
              <span key={name} title={name} className="muted"><Icon name={name} size={20} /></span>
            ))}
          </div>
        </Card>
        <Card title="Dialog">
          <Button onClick={() => setDialogOpen(true)}>Open dialog</Button>
          <Dialog
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            title="Switch to a U-shape?"
            description="Your current legs and cutouts will be replaced."
            footer={
              <>
                <Button variant="ghost" onClick={() => setDialogOpen(false)} data-autofocus>Cancel</Button>
                <Button variant="primary" onClick={() => setDialogOpen(false)}>Switch shape</Button>
              </>
            }
          />
        </Card>
      </div>

      <div className="gallery-grid">
        <Card flush>
          <EmptyState title="No jobs yet" action={<Button variant="primary" icon="plus">New job</Button>}>
            Draw your first counter and get a price in a couple of minutes.
          </EmptyState>
        </Card>
        <Card flush>
          <EmptyState tone="danger" icon="alert" title="Couldn't load jobs" action={<Button icon="undo">Try again</Button>}>
            Check that the API is running.
          </EmptyState>
        </Card>
      </div>
    </div>
    </div>
  );
}

function withLegs(base: Piece, legs: [number, number, number][], extra: Partial<Piece> = {}): Piece {
  return { ...base, legs: legs.map(([length, depth, turn], i) => ({ id: `l${i}`, length, depth, turn })), ...extra };
}

const DRAWING_CASES: { title: string; piece: Piece; materialId: string }[] = [
  { title: 'U-shape, quartz', piece: makePiece('u'), materialId: 'quartz-2' },
  { title: 'Vanity, marble', piece: makePiece('vanity'), materialId: 'marble' },
  {
    title: '135° corner, exposed end',
    piece: withLegs(makePiece('l'), [[120, 25.5, 45], [72, 25.5, 0]], { edges: { 'end.end': 'finished' } }),
    materialId: 'quartzite',
  },
  {
    title: 'L with a peninsula and cooktop',
    // The second leg sticks out into the room: its back is a finished edge, not a wall.
    piece: withLegs(makePiece('l'), [[120, 25.5, 90], [78, 30, 0]], {
      edges: { 'leg1.back': 'finished', 'end.end': 'finished' },
      cutouts: [makeCutout('cooktop', 0, 54), makeCutout('undermount-sink', 1, 50)],
    }),
    materialId: 'granite-2',
  },
  { title: 'Invalid: leg too short', piece: withLegs(makePiece('l'), [[120, 25.5, 90], [18, 25.5, 0]]), materialId: 'quartz-1' },
  { title: 'Long galley, 16 ft', piece: withLegs(makePiece('rect'), [[192, 25.5, 0]], { cutouts: [makeCutout('farmhouse-sink', 0, 96)] }), materialId: 'granite-1' },
];

const loaded: Design = (() => {
  const d = makeDesign('u', 'quartzite');
  const p = d.pieces[0];
  p.legs = [{ id: 'a', length: 96, depth: 25.5, turn: 90 }, { id: 'b', length: 150, depth: 25.5, turn: 90 }, { id: 'c', length: 96, depth: 25.5, turn: 0 }];
  p.edges = { 'end.end': 'finished' };
  p.corners = { front3: 'radius' };
  p.backsplash = { 'leg0.back': '4in', 'leg1.back': 'full', 'leg2.back': '4in' };
  p.cutouts = [...p.cutouts, makeCutout('cooktop', 0, 48), makeCutout('outlet', 2, 30)];
  return { ...d, thickness: '2cm', edgeProfileId: 'ogee', options: { tearOut: true } };
})();
const tiny: Design = (() => {
  const d = makeDesign('vanity', 'quartz-1');
  d.pieces[0].legs = [{ id: 'a', length: 30, depth: 22, turn: 0 }];
  d.pieces[0].cutouts = [];
  return d;
})();
const QUOTE_CASES: Design[] = [makeDesign('l', 'quartz-1'), loaded, tiny];
