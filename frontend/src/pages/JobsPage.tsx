import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { materialFromLegacyName } from '../design/materials';
import { formatDate, formatRelative } from '../lib/format';
import { Button, buttonClass } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { Icon } from '../ui/Icon';
import { Skeleton } from '../ui/Spinner';
import { Swatch } from '../ui/Swatch';
import { getJobs } from '../api';

export function JobsPage() {
  const navigate = useNavigate();
  const { data: jobs, error, refetch, isFetching } = useQuery({ queryKey: ['jobs'], queryFn: getJobs });

  return (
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
                <th className="hide-mobile">Created</th>
                <th aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {jobs
                ? jobs.map((job) => {
                    const material = materialFromLegacyName(job.material);
                    return (
                      <tr key={job.id} className="job-row" onClick={() => navigate(`/jobs/${job.id}`)}>
                        <td>
                          <div className="job-name">
                            <Swatch material={material} size={28} />
                            <div style={{ minWidth: 0, display: 'grid' }}>
                              <Link to={`/jobs/${job.id}`}>{job.customerName}</Link>
                              <span className="job-id num">
                                #{job.id}
                                <span className="show-mobile"> · {job.material || material.name}</span>
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="hide-mobile">
                          <span className="material-cell">{job.material || material.name}</span>
                        </td>
                        <td className="hide-mobile muted" title={formatDate(job.createdDate)}>
                          {formatRelative(job.createdDate)}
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
                          <Skeleton width={28} height={28} />
                          <Skeleton width={160} height={14} />
                        </div>
                      </td>
                      <td className="hide-mobile"><Skeleton width={120} /></td>
                      <td className="hide-mobile"><Skeleton width={80} /></td>
                      <td />
                    </tr>
                  ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
