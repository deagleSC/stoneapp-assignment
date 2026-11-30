import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { JobPage } from './pages/JobPage';
import { JobsPage } from './pages/JobsPage';
import { NewJobPage } from './pages/NewJobPage';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider delayDuration={200}>
        <BrowserRouter>
          <header className="bg-header text-header-foreground">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
              <Link to="/" className="text-base font-semibold tracking-tight">
                Counter Quote
              </Link>
              <Button asChild size="sm" variant="secondary">
                <Link to="/jobs/new">
                  <PlusIcon /> New job
                </Link>
              </Button>
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-6">
            <Routes>
              <Route path="/" element={<JobsPage />} />
              <Route path="/jobs/new" element={<NewJobPage />} />
              <Route path="/jobs/:id" element={<JobPage />} />
            </Routes>
          </main>
          <Toaster position="bottom-right" />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </StrictMode>,
);
