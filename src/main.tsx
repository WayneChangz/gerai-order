import { StrictMode, lazy, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import '@fontsource-variable/figtree/index.css';
import './index.css';
import { api, resetDemo, single } from './lib/api';
import Menu from './pages/Menu';
import OrderPage from './pages/OrderPage';

const Board = lazy(() => import('./pages/Board'));
const Gerai = lazy(() => import('./pages/Gerai'));
const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 2000 } } });
const Router = single ? MemoryRouter : BrowserRouter;

function ScrollTop() { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0); }, [pathname]); return null; }

function DemoBar() {
  const { pathname } = useLocation();
  const tab = pathname.startsWith('/gerai') ? 'gerai' : pathname === '/papan' ? 'papan' : 'pelanggan';
  return (
    <div className="bg-dakwat text-sm text-white print:hidden">
      <div className="mx-auto flex max-w-[1240px] items-center gap-x-4 px-2 sm:px-4">
        <nav className="flex" aria-label="Skrin demo">
          {[['pelanggan', '/', 'Pelanggan'], ['gerai', '/gerai', 'Gerai'], ['papan', '/papan', 'Papan']].map(([k, to, l]) => (
            <Link key={k} to={to} aria-current={tab === k ? 'page' : undefined} className={`flex min-h-11 items-center px-3 font-semibold whitespace-nowrap ${tab === k ? 'bg-white text-dakwat' : ''}`}>{l}</Link>))}
        </nav>
        <span className="ml-auto hidden py-2 opacity-80 sm:block">Demo: nama pelanggan dan jualan rekaan, disimpan dalam browser ini sahaja</span>
        <button className="min-h-11 px-1 whitespace-nowrap underline max-sm:ml-auto" onClick={() => { resetDemo(); void qc.invalidateQueries(); }}>Mula semula<span className="sm:hidden"> demo</span></button>
      </div>
    </div>
  );
}

function App() {
  useEffect(() => api.demo ? api.onChange(() => void qc.invalidateQueries()) : undefined, []);
  return (
    <Router>
      <ScrollTop />
      {api.demo && <DemoBar />}
      <Suspense fallback={<p className="p-10 text-center text-pudar">Memuatkan…</p>}>
        <Routes>
          <Route path="/" element={<Menu />} />
          <Route path="/o/:token" element={<OrderPage />} />
          <Route path="/papan" element={<Board />} />
          <Route path="/gerai/*" element={<Gerai />} />
          <Route path="/admin/*" element={<Navigate to="/gerai" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toaster position="bottom-center" offset={88} mobileOffset={88} richColors toastOptions={{ style: { fontFamily: 'inherit', fontSize: 15 } }} />
    </Router>
  );
}
// Selepas laman dikemas kini, tab lama cari fail yang dah tiada. Muat semula sekali supaya dapat versi baru.
window.addEventListener('vite:preloadError', (e) => {
  const k = 'gerai-muat-semula', last = Number(sessionStorage.getItem(k) ?? 0);
  if (Date.now() - last < 20_000) return;
  e.preventDefault(); sessionStorage.setItem(k, String(Date.now())); location.reload();
});
createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={qc}><App /></QueryClientProvider></StrictMode>);
