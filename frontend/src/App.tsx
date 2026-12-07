import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Bell,
  BrainCircuit,
  Building2,
  Clock,
  FlaskConical,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Network,
  Package,
  Play,
  Settings,
  ShoppingCart,
  TrendingDown,
  X,
} from 'lucide-react';
import { api, getAuthToken, setApiUserContext, setAuthToken } from './api/client';
import type { Facility, PageId, UserContext } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Badge, Button, Modal, StatusBanner } from './components/ui';

const LiveSimulationModal = lazy(() =>
  import('./components/LiveSimulationModal').then((m) => ({ default: m.LiveSimulationModal }))
);
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const FacilitiesPage = lazy(() => import('./pages/FacilitiesPage').then((m) => ({ default: m.FacilitiesPage })));
const InventoryPage = lazy(() => import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const PredictionsPage = lazy(() => import('./pages/PredictionsPage').then((m) => ({ default: m.PredictionsPage })));
const ExpiryPage = lazy(() => import('./pages/ExpiryPage').then((m) => ({ default: m.ExpiryPage })));
const RedistributionPage = lazy(() =>
  import('./pages/RedistributionPage').then((m) => ({ default: m.RedistributionPage }))
);
const ProcurementPage = lazy(() => import('./pages/ProcurementPage').then((m) => ({ default: m.ProcurementPage })));
const DecisionAIPage = lazy(() => import('./pages/DecisionAIPage').then((m) => ({ default: m.DecisionAIPage })));
const AlertsPage = lazy(() => import('./pages/AlertsPage').then((m) => ({ default: m.AlertsPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const DigitalTwinPage = lazy(() => import('./pages/DigitalTwinPage').then((m) => ({ default: m.DigitalTwinPage })));
const WhatIfPage = lazy(() => import('./pages/WhatIfPage').then((m) => ({ default: m.WhatIfPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'facilities', label: 'Facilities Management', icon: Building2 },
  { id: 'inventory', label: 'Medicine Inventory', icon: Package },
  { id: 'predictions', label: 'Stockout Predictions', icon: TrendingDown },
  { id: 'expiry', label: 'Expiry Management', icon: Clock },
  { id: 'redistribution', label: 'Smart Redistribution', icon: ArrowLeftRight },
  { id: 'procurement', label: 'Procurement Planning', icon: ShoppingCart },
  { id: 'decision-ai', label: 'AI Decision Intelligence', icon: BrainCircuit },
  { id: 'alerts', label: 'Alerts & Notifications', icon: Bell },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'digital-twin', label: 'Digital Twin', icon: Network },
  { id: 'what-if', label: 'What-If Simulator', icon: FlaskConical },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function App() {
  const [page, setPage] = useState<PageId>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('MediStock@2026!');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!!getAuthToken());

  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [userContext, setUserContext] = useState<UserContext>({
    username: 'Guest Viewer',
    role: 'Viewer',
    facilityId: null,
  });

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  useEffect(() => {
    setApiUserContext(userContext);
  }, [userContext]);

  useEffect(() => {
    if (getAuthToken()) {
      api
        .getMe()
        .then((u) => {
          setUserContext({ username: u.full_name, role: u.role, facilityId: u.facility_id });
          setIsAuthenticated(true);
        })
        .catch(() => {
          setAuthToken(null);
          setIsAuthenticated(false);
        });
    }
  }, []);

  useEffect(() => {
    api.getFacilities().then(setFacilities).catch(() => {});
  }, [refreshKey]);

  const handleLoginSubmit = async (username: string, password: string) => {
    setLoginError(null);
    try {
      const res = await api.login(username, password);
      setUserContext({
        username: res.user.full_name,
        role: res.user.role,
        facilityId: res.user.facility_id,
      });
      setIsAuthenticated(true);
      setLoginOpen(false);
      triggerRefresh();
    } catch (err: any) {
      setLoginError(err.message);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setIsAuthenticated(false);
    setUserContext({ username: 'Guest Viewer', role: 'Viewer', facilityId: null });
  };

  const navigate = (p: PageId) => {
    setPage(p);
    setMobileOpen(false);
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === page)?.label ?? 'Dashboard';

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return (
          <DashboardPage
            facilities={facilities}
            onNavigate={navigate}
            onOpenSimulation={() => setSimOpen(true)}
            refreshKey={refreshKey}
          />
        );
      case 'facilities':
        return <FacilitiesPage onDataChange={triggerRefresh} />;
      case 'inventory':
        return <InventoryPage facilities={facilities} onDataChange={triggerRefresh} refreshKey={refreshKey} />;
      case 'predictions':
        return <PredictionsPage facilities={facilities} refreshKey={refreshKey} />;
      case 'expiry':
        return <ExpiryPage facilities={facilities} onDataChange={triggerRefresh} refreshKey={refreshKey} />;
      case 'redistribution':
        return <RedistributionPage onDataChange={triggerRefresh} refreshKey={refreshKey} />;
      case 'procurement':
        return <ProcurementPage facilities={facilities} onDataChange={triggerRefresh} refreshKey={refreshKey} />;
      case 'decision-ai':
        return <DecisionAIPage onNavigate={navigate} refreshKey={refreshKey} />;
      case 'alerts':
        return <AlertsPage onDataChange={triggerRefresh} refreshKey={refreshKey} />;
      case 'reports':
        return <ReportsPage facilities={facilities} refreshKey={refreshKey} />;
      case 'digital-twin':
        return <DigitalTwinPage refreshKey={refreshKey} />;
      case 'what-if':
        return <WhatIfPage facilities={facilities} />;
      case 'settings':
        return (
          <SettingsPage
            userContext={userContext}
            onUserChange={(u) => {
              setUserContext(u);
              setIsAuthenticated(true);
            }}
            facilities={facilities}
            onDataChange={triggerRefresh}
          />
        );
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200/90">
      <div>
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white shadow-xs" aria-hidden="true">
            <Activity className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900">MediStock AI</div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-teal-800">
              Supply Intelligence
            </div>
          </div>
        </div>

        <nav className="space-y-0.5 p-3" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-teal-400' : 'text-slate-400'}`} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-100 p-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="text-[11px] font-semibold text-slate-800">{userContext.username}</div>
          <div className="mt-1 flex items-center justify-between">
            <Badge variant="teal">{isAuthenticated ? userContext.role : 'Unauthenticated'}</Badge>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 cursor-pointer"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" /> Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 cursor-pointer"
              >
                <LogIn className="h-3 w-3" aria-hidden="true" /> Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen overflow-x-hidden bg-slate-50 text-slate-900">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>

        <aside className="hidden w-64 shrink-0 lg:block">{SidebarContent}</aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
            <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
            <div className="relative z-10 w-64">{SidebarContent}</div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="relative z-10 m-3 h-9 w-9 rounded-full bg-white p-2 text-slate-700 shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/90 px-4 py-2 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <span className="hidden sm:inline-flex">
                <Badge variant="neutral">Simulated Healthcare Network Data</Badge>
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              {!isAuthenticated && (
                <Button variant="primary" size="sm" onClick={() => setLoginOpen(true)}>
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> Sign In (JWT)
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setSimOpen(true)}>
                <Play className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" /> Live Simulation
              </Button>
            </div>
          </header>

          <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 overflow-x-hidden p-4 focus:outline-none sm:p-6 lg:p-8">
            <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {`Current view: ${currentNavLabel}`}
            </div>
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div className="py-12 text-center text-sm text-slate-500" role="status" aria-live="polite">
                    Loading module...
                  </div>
                }
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={page}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                  >
                    {renderPage()}
                  </motion.div>
                </AnimatePresence>
              </Suspense>
            </ErrorBoundary>
          </main>
        </div>

        <Suspense fallback={null}>
          {simOpen && (
            <LiveSimulationModal
              open={simOpen}
              onClose={() => setSimOpen(false)}
              onCompleted={triggerRefresh}
            />
          )}
        </Suspense>

        <Modal
          open={loginOpen}
          onClose={() => setLoginOpen(false)}
          title="Sign In to MediStock AI"
          subtitle="Authenticate with signed JWT access tokens for authorized inventory & transfer actions"
          maxWidth="max-w-md"
        >
          <div className="space-y-4">
            {loginError && <StatusBanner tone="error" message={loginError} />}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLoginSubmit(loginUsername, loginPassword);
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="login-username" className="text-xs font-medium text-slate-700">
                  Username
                </label>
                <input
                  id="login-username"
                  required
                  autoComplete="username"
                  aria-invalid={!!loginError}
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="text-xs font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  aria-invalid={!!loginError}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <Button type="submit" variant="teal" className="w-full">
                Sign In with Credentials
              </Button>
            </form>

            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-medium text-slate-500">Quick Demo Account Sign-In:</p>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleLoginSubmit('admin', 'MediStock@2026!')}
                >
                  Admin
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleLoginSubmit('clinic_mgr', 'MediStock@2026!')}
                >
                  FAC-02 Mgr
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleLoginSubmit('auditor', 'MediStock@2026!')}
                >
                  Viewer
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      </div>
    </MotionConfig>
  );
}

export default App;
