import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShapeThumb } from '../components/ShapeThumb';
import { DEFAULT_MATERIAL_ID, findMaterial, MATERIALS } from '../design/materials';
import { makeDesign, makePiece, PRESETS, type PresetId } from '../design/presets';
import { quote } from '../design/pricing';
import { Button, buttonClass } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field, Input } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { Swatch } from '../ui/Swatch';
import { createJob } from '../api';

export function NewJobPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [customerName, setCustomerName] = useState('');
  const [materialId, setMaterialId] = useState(DEFAULT_MATERIAL_ID);
  const [preset, setPreset] = useState<PresetId>('l');

  const save = useMutation({
    mutationFn: createJob,
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      navigate(`/jobs/${job.id}`);
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    // The job starts with the chosen shape already drawn and priced.
    const design = makeDesign(preset, materialId);
    const q = quote(design);
    save.mutate({
      customerName: customerName.trim(),
      material: findMaterial(materialId).name,
      designJson: JSON.stringify(design),
      quoteTotal: q.total,
      areaSqFt: q.netSqFt,
    });
  };

  return (
    <div className="scroll-area">
    <div className="container page">
      <form className="form-card" onSubmit={handleSubmit}>
        <Link to="/" className="back-link"><Icon name="arrowLeft" /> All jobs</Link>
        <div className="page-header">
          <div>
            <h1>New job</h1>
            <p>Who is it for, and what are we cutting? You can change everything in the editor.</p>
          </div>
        </div>
        <Card>
          <div className="stack" style={{ gap: 'var(--space-5)' }}>
            {save.error && (
              <div className="alert alert-danger" role="alert">
                <Icon name="alert" /> {save.error.message}
              </div>
            )}

            <Field label="Customer" hint="A name or a job reference, e.g. “Rivera kitchen”.">
              {(control) => (
                <Input
                  {...control}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer name"
                  required
                  autoFocus
                  autoComplete="off"
                />
              )}
            </Field>

            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="field-label" style={{ marginBottom: 6 }}>Starting shape</legend>
              <div className="shape-grid">
                {PRESETS.map((p) => (
                  <label key={p.id} className="choice shape-choice">
                    <input type="radio" name="shape" value={p.id} checked={preset === p.id} onChange={() => setPreset(p.id)} />
                    <ShapeThumb piece={makePiece(p.id)} material={findMaterial(materialId)} size={56} />
                    <span className="choice-title">{p.label}</span>
                    <span className="choice-caption">{p.caption}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="field-label" style={{ marginBottom: 6 }}>Material</legend>
              <div className="material-grid">
                {MATERIALS.map((material) => (
                  <label key={material.id} className="choice">
                    <input
                      type="radio"
                      name="material"
                      value={material.id}
                      checked={materialId === material.id}
                      onChange={() => setMaterialId(material.id)}
                    />
                    <Swatch material={material} size={36} />
                    <span className="choice-text">
                      <span className="choice-title">{material.name}</span>
                      <span className="choice-caption" title={material.description}>{material.description}</span>
                    </span>
                    <Icon name="check" className="choice-check" />
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="form-actions">
              <Link to="/" className={buttonClass('ghost')}>Cancel</Link>
              <Button type="submit" variant="primary" iconAfter="arrowRight" loading={save.isPending} disabled={!customerName.trim()}>
                Start drawing
              </Button>
            </div>
          </div>
        </Card>
      </form>
    </div>
    </div>
  );
}
