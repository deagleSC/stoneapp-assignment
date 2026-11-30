import { materialFromLegacyName } from './design/materials';
import { makeDesign } from './design/presets';
import type { Design, Piece } from './design/types';

export interface Job {
  id: number;
  customerName: string;
  material: string;
  createdDate: string;
  updatedDate: string;
  /** The drawing and options as JSON; empty for jobs from before the editor. */
  designJson: string;
  /** Quote total when last saved (a snapshot). */
  quoteTotal: number;
  areaSqFt: number;
}

export type NewJob = Pick<Job, 'customerName' | 'material' | 'designJson' | 'quoteTotal' | 'areaSqFt'>;

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error("Can't reach the server. Check your connection and that the API is running.");
  });
  if (response.status >= 500) throw new Error(`The server isn't responding (${response.status}). Check that the API is running.`);
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const reasons = problem?.errors ? Object.values(problem.errors).flat().join(' ') : '';
    throw new Error(reasons || `Request failed (${response.status})`);
  }
  return response.json();
}

export const getJobs = () => request<Job[]>('/api/jobs');
export const getJob = (id: number) => request<Job>(`/api/jobs/${id}`);
export const createJob = (job: NewJob) => request<Job>('/api/jobs', 'POST', job);
export const updateJob = (job: Job) => request<Job>(`/api/jobs/${job.id}`, 'PUT', job);

/**
 * The job's design, or a sensible starting L in the job's material for jobs
 * saved before the editor existed (or with a design we can't read).
 */
export function parseDesign(job: Pick<Job, 'designJson' | 'material'>): Design {
  const fallback = () => makeDesign('l', materialFromLegacyName(job.material).id);
  if (!job.designJson) return fallback();
  try {
    // Older saves may lack fields added later, so treat everything as optional and fill in defaults.
    const saved = JSON.parse(job.designJson) as Partial<Omit<Design, 'pieces'>> & { pieces?: Partial<Piece>[] };
    if (saved?.version !== 1 || !Array.isArray(saved.pieces) || saved.pieces.length === 0) return fallback();
    const base = fallback();
    return {
      ...base,
      ...saved,
      version: 1,
      pieces: saved.pieces.map((p) => ({ ...base.pieces[0], edges: {}, backsplash: {}, corners: {}, cutouts: [], rotation: 0, ...p })),
    };
  } catch {
    return fallback();
  }
}

/** When the job last changed; rows from before the column existed fall back to created. */
export const lastUpdated = (job: Pick<Job, 'createdDate' | 'updatedDate'>) =>
  !job.updatedDate || job.updatedDate < job.createdDate ? job.createdDate : job.updatedDate;
