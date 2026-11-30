import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom';
import { DevUiPage } from './pages/DevUiPage';
import { JobPage } from './pages/JobPage';
import { JobsPage } from './pages/JobsPage';
import { NewJobPage } from './pages/NewJobPage';
import { buttonClass } from './ui/Button';
import { Icon, LogoMark } from './ui/Icon';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <BrowserRouter>
        <header className="app-header">
          <div className="container app-header-inner">
            <Link to="/" className="brand" aria-label="Counter Quote, all jobs">
              <LogoMark size={26} />
              <span className="brand-name">Counter Quote</span>
            </Link>
            <nav className="nav" aria-label="Main">
              <NavLink to="/" end>Jobs</NavLink>
            </nav>
            <span className="header-spacer" />
            <Link to="/jobs/new" className={buttonClass('primary', 'sm')}>
              <Icon name="plus" /> New job
            </Link>
          </div>
        </header>
        <main>
          <Routes>
            <Route path="/" element={<JobsPage />} />
            <Route path="/jobs/new" element={<NewJobPage />} />
            <Route path="/jobs/:id" element={<JobPage />} />
            <Route path="/dev/ui" element={<DevUiPage />} />
          </Routes>
        </main>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
