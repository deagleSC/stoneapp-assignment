import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ShapeThumb } from '../components/ShapeThumb';
import { findMaterial } from '../design/materials';
import { formatMoney } from '../lib/format';
import { formatDate, formatRelative } from '../lib/format';
import { Button, buttonClass } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { Icon } from '../ui/Icon';
import { Skeleton } from '../ui/Spinner';
import { getJobs, lastUpdated, parseDesign } from '../api';

export function JobsPage() {
  const navigate = useNavigate();
  const { data: jobs, error, refetch, isFetching } = useQuery({ queryKey: ['jobs'], queryFn: getJobs });

  return (
    <div className="scroll-area">
    <div className="container page">
      <div className="page-header">
        <div>
          <h1>Jobs</h1>
          <p>
            {jobs
              ? `${jobs.length} ${jobs.length === 1 ? 'quote' : 'quotes'}, newest first`
              : 'Every counter you have drawn and priced.'}
          </p>
        </div>
      </div>

      <Card flush>
        {error ? (
          <EmptyState
            tone="danger"
            icon="alert"
            title="Couldn't load jobs"
            action={<Button icon="undo" onClick={() => refetch()} loading={isFetching}>Try again</Button>}
          >
            {error.message}. Check that the API is running on port 5080.
          </EmptyState>
        ) : jobs && jobs.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            action={<Link to="/jobs/new" className={buttonClass('primary')}><Icon name="plus" /> New job</Link>}
          >
            Draw your first counter and get a price in a couple of minutes.
          </EmptyState>
        ) : (
          <table className="table table-clickable">
            <thead>
              <tr>
                <th>Customer</th>
                <th className="hide-mobile">Material</th>
                <th className="hide-mobile align-right">Area</th>
                <th className="align-right">Quote</th>
                <th className="hide-mobile">Updated</th>
                <th aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {jobs
                ? jobs.map((job) => {
                    const design = parseDesign(job);
                    const material = findMaterial(design.materialId);
                    return (
                      <tr key={job.id} className="job-row" onClick={() => navigate(`/jobs/${job.id}`)}>
                        <td>
                          <div className="job-name">
                            <ShapeThumb piece={design.pieces[0]} material={material} size={40} />
                            <div style={{ minWidth: 0, display: 'grid' }}>
                              <Link to={`/jobs/${job.id}`}>{job.customerName}</Link>
                              <span className="job-id num">
                                #{job.id}
                                <span className="show-mobile"> · {material.name}</span>
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="hide-mobile">
                          <span className="material-cell">{material.name}</span>
                        </td>
                        <td className="hide-mobile align-right num muted">{job.areaSqFt > 0 ? `${job.areaSqFt.toFixed(1)} sq ft` : '—'}</td>
                        <td className="align-right num quote-cell">{job.quoteTotal > 0 ? formatMoney(job.quoteTotal) : <span className="subtle">Not priced</span>}</td>
                        <td className="hide-mobile muted" title={formatDate(lastUpdated(job))}>
                          {formatRelative(lastUpdated(job))}
                        </td>
                        <td className="align-right" style={{ width: 40 }}>
                          <Icon name="chevronRight" className="chevron" />
                        </td>
                      </tr>
                    );
                  })
                : [0, 1, 2].map((i) => (
                    <tr key={i} aria-hidden="true">
                      <td>
                        <div className="job-name">
                          <Skeleton width={40} height={40} />
                          <Skeleton width={160} height={14} />
                        </div>
                      </td>
                      <td className="hide-mobile"><Skeleton width={120} /></td>
                      <td className="hide-mobile"><Skeleton width={60} /></td>
                      <td><Skeleton width={60} /></td>
                      <td className="hide-mobile"><Skeleton width={80} /></td>
                      <td />
                    </tr>
                  ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
    </div>
  );
}
