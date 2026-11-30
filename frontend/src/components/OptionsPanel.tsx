import type { DesignAction } from '../design/reducer';
import { MATERIALS } from '../design/materials';
import { EDGE_PROFILES, PRICE_SHEET } from '../design/pricing';
import type { BacksplashState, Design } from '../design/types';
import { formatMoney } from '../lib/format';
import { Icon } from '../ui/Icon';
import { Segmented } from '../ui/Segmented';
import { Swatch } from '../ui/Swatch';

interface OptionsPanelProps {
  design: Design;
  dispatch: (action: DesignAction) => void;
  /** Keys of the edges currently against a wall (where a backsplash can go). */
  wallEdgeKeys: string[];
}

/** Cross-section silhouettes of each edge profile (the finished face is on the right). */
const PROFILE_PATHS: Record<string, string> = {
  eased: 'M2 6H27Q30 6 30 9V15Q30 18 27 18H2Z',
  bevel: 'M2 6H25L30 11V18H2Z',
  'half-bullnose': 'M2 6H22A8 8 0 0 1 30 14V18H2Z',
  'full-bullnose': 'M2 6H24A6 6 0 0 1 24 18H2Z',
  ogee: 'M2 6H23C27 6 26 11 29 12C30 12.5 30 13.5 30 15V18H2Z',
  dupont: 'M2 6H25V9H26A4 4 0 0 1 30 13V18H2Z',
  mitered: 'M2 6H29Q30 6 30 7V26H26V18H2Z',
};

function ProfileIcon({ id }: { id: string }) {
  return (
    // Zoomed in on the finished face so the shape reads at a glance.
    <svg width="40" height="48" viewBox="12 3 20 24" aria-hidden="true" className="profile-icon">
      <path d={PROFILE_PATHS[id] ?? PROFILE_PATHS.eased} fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="0.9" strokeLinejoin="round" />
    </svg>
  );
}

function currentSplash(design: Design, keys: string[]): BacksplashState | 'mixed' {
  const values = new Set(keys.map((k) => design.pieces[0].backsplash[k] ?? 'none'));
  return values.size === 1 ? [...values][0] : values.size === 0 ? 'none' : 'mixed';
}

export function MaterialPicker({ design, dispatch }: Omit<OptionsPanelProps, 'wallEdgeKeys'>) {
  return (
    <div className="stack">
      <div className="option-grid option-grid-3 material-options" role="radiogroup" aria-label="Material">
        {MATERIALS.map((m) => (
          <label key={m.id} className="choice choice-compact">
            <input type="radio" name="material" checked={design.materialId === m.id} onChange={() => dispatch({ type: 'setMaterial', materialId: m.id })} />
            <Swatch material={m} size={32} />
            <span className="choice-text">
              <span className="choice-title">{m.name}</span>
              <span className="choice-caption num">{formatMoney(PRICE_SHEET.installed[m.id])} / sq ft</span>
            </span>
          </label>
        ))}
      </div>
      <div className="option-row">
        <span className="option-label">Thickness</span>
        <Segmented
          label="Thickness"
          size="sm"
          value={design.thickness}
          onChange={(thickness) => dispatch({ type: 'setThickness', thickness })}
          options={[
            { value: '2cm', label: '2 cm (¾″)' },
            { value: '3cm', label: '3 cm (1¼″)' },
          ]}
        />
      </div>
    </div>
  );
}

export function EdgePicker({ design, dispatch }: Omit<OptionsPanelProps, 'wallEdgeKeys'>) {
  return (
    <div className="option-grid option-grid-4" role="radiogroup" aria-label="Edge profile">
      {EDGE_PROFILES.map((profile) => (
        <label key={profile.id} className="choice choice-profile" title={profile.description}>
          <input type="radio" name="edge" checked={design.edgeProfileId === profile.id} onChange={() => dispatch({ type: 'setEdgeProfile', edgeProfileId: profile.id })} />
          <ProfileIcon id={profile.id} />
          <span className="choice-text">
            <span className="choice-title">{profile.name}</span>
            <span className="choice-caption num">{profile.rate === 0 ? 'Included' : `+${formatMoney(profile.rate)} / ft`}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

export function ExtrasPanel({ design, dispatch, wallEdgeKeys }: OptionsPanelProps) {
  const splash = currentSplash(design, wallEdgeKeys);
  return (
    <div className="stack">
      <div className="option-row">
        <div>
          <span className="option-label">Backsplash</span>
          <p className="option-hint">On every wall edge. {splash === 'mixed' && 'Edges currently differ.'}</p>
        </div>
        <Segmented
          label="Backsplash"
          size="sm"
          value={splash === 'mixed' ? ('mixed' as BacksplashState) : splash}
          onChange={(value) => dispatch({ type: 'setBacksplash', keys: wallEdgeKeys, value })}
          options={[
            { value: 'none', label: 'None' },
            { value: '4in', label: '4″' },
            { value: 'full', label: 'Full height' },
          ]}
        />
      </div>
      <label className="option-row checkbox-row">
        <div>
          <span className="option-label">Remove old countertops</span>
          <p className="option-hint">Tear-out and disposal, {formatMoney(PRICE_SHEET.tearOutPerSqFt)} / sq ft</p>
        </div>
        <span className="switch">
          <input type="checkbox" role="switch" checked={design.options.tearOut} onChange={(e) => dispatch({ type: 'setTearOut', tearOut: e.target.checked })} />
          <span aria-hidden="true" />
        </span>
      </label>
      {wallEdgeKeys.length === 0 && (
        <p className="option-hint"><Icon name="info" size={12} /> No edges are against a wall, so there's nowhere for a backsplash.</p>
      )}
    </div>
  );
}
