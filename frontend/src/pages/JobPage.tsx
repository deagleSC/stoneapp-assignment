import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { materialFromLegacyName } from '../design/materials';
import { formatDate } from '../lib/format';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { Icon } from '../ui/Icon';
import { Skeleton } from '../ui/Spinner';
import { Swatch } from '../ui/Swatch';
import { getJob } from '../api';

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
      ) : (
        <>
          <div className="page-header">
            <div>
              {job ? <h1>{job.customerName}</h1> : <Skeleton width={240} height={30} />}
              <div className="row" style={{ marginTop: 'var(--space-2)' }}>
                {job ? (
                  <>
                    <Swatch material={materialFromLegacyName(job.material)} size={18} />
                    <span className="muted">{job.material}</span>
                    <span className="subtle">·</span>
                    <span className="subtle">Created {formatDate(job.createdDate)}</span>
                  </>
                ) : (
                  <Skeleton width={200} />
                )}
              </div>
            </div>
          </div>
          <Card>
            <EmptyState icon="ruler" title="Drawing and price">
              The counter editor and the live quote go here.
            </EmptyState>
          </Card>
        </>
      )}
    </div>
  );
}
