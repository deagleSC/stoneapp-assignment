import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { ErrorMessage } from '@/components/ErrorMessage';
import { Loading } from '@/components/Loading';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { getJob } from '../api';

export function JobPage() {
  const id = Number(useParams().id);
  const { data: job, error } = useQuery({ queryKey: ['jobs', id], queryFn: () => getJob(id) });

  if (error) return <ErrorMessage>{error.message}</ErrorMessage>;
  if (!job) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{job.customerName}</h1>
        <Badge variant="secondary">{job.material}</Badge>
      </div>
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          Your drawing and price go here.
        </CardContent>
      </Card>
    </div>
  );
}
