import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BrainCircuit,
  Building2,
  ChevronRight,
  Clock,
  FlaskConical,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Network,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Settings,
  ShoppingCart,
  TrendingDown,
  X,
} from 'lucide-react';
import { api, getAuthToken, getErrorMessage, setApiUserContext, setAuthToken } from './api/client';
import type { Facility, PageId, UserContext } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MediStockLogo } from './components/MediStockLogo';
import { Badge, Button, Modal, StatusBanner } from './components/ui';
import type { PublicRoute } from './pages/PublicWebsite';

const PublicWebsite = lazy(() =>
  import('./pages/PublicWebsite').then((m) => ({ default: m.PublicWebsite }))
);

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

type NavGroup = 'OVERVIEW' | 'OPERATIONS' | 'INTELLIGENCE' | 'MONITORING' | 'SYSTEM';

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  group: NavGroup;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', group: 'OVERVIEW', icon: LayoutDashboard },
  { id: 'facilities', label: 'Facilities Management', group: 'OPERATIONS', icon: Building2 },
  { id: 'inventory', label: 'Medicine Inventory', group: 'OPERATIONS', icon: Package },
  { id: 'predictions', label: 'Stockout Predictions', group: 'OPERATIONS', icon: TrendingDown },
  { id: 'expiry', label: 'Expiry Management', group: 'OPERATIONS', icon: Clock },
  { id: 'redistribution', label: 'Smart Redistribution', group: 'OPERATIONS', icon: ArrowLeftRight },
  { id: 'procurement', label: 'Procurement Planning', group: 'OPERATIONS', icon: ShoppingCart },
  { id: 'decision-ai', label: 'AI Decision Intelligence', group: 'INTELLIGENCE', icon: BrainCircuit },
  { id: 'digital-twin', label: 'Digital Twin', group: 'INTELLIGENCE', icon: Network },
  { id: 'what-if', label: 'What-If Simulator', group: 'INTELLIGENCE', icon: FlaskConical },
  { id: 'alerts', label: 'Alerts & Notifications', group: 'MONITORING', icon: Bell },
  { id: 'reports', label: 'Reports & Analytics', group: 'MONITORING', icon: BarChart3 },
  { id: 'settings', label: 'Settings', group: 'SYSTEM', icon: Settings },
];

const NAV_GROUPS: NavGroup[] = ['OVERVIEW', 'OPERATIONS', 'INTELLIGENCE', 'MONITORING', 'SYSTEM'];

const PUBLIC_ROUTES: PublicRoute[] = ['/', '/features', '/solutions', '/about', '/contact', '/login', '/register'];

function parsePathname(pathname: string): { mode: 'public'; publicRoute: PublicRoute } | { mode: 'app' } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (PUBLIC_ROUTES.includes(clean as PublicRoute)) {
    return { mode: 'public', publicRoute: clean as PublicRoute };
  }
  return { mode: 'app' };
}

export function App() {
  const [routeState, setRouteState] = useState(() =>
    parsePathname(typeof window !== 'undefined' ? window.location.pathname : '/')
  );
  const [page, setPage] = useState<PageId>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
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
    const onPopState = () => {
      setRouteState(parsePathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigatePublic = (target: PublicRoute) => {
    if (typeof window !== 'undefined' && window.location.pathname !== target) {
      window.history.pushState({}, '', target);
      window.scrollTo({ top: 0 });
    }
    setRouteState({ mode: 'public', publicRoute: target });
  };

  const openApp = (initialPage?: PageId) => {
    if (initialPage) setPage(initialPage);
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/app')) {
      window.history.pushState({}, '', '/app');
      window.scrollTo({ top: 0 });
    }
    setRouteState({ mode: 'app' });
  };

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
    } catch (err: unknown) {
      setLoginError(getErrorMessage(err));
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

  const currentNavItem = NAV_ITEMS.find((n) => n.id === page) ?? NAV_ITEMS[0];
  const currentNavLabel = currentNavItem.label;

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

  const renderSidebar = (collapsed: boolean, isMobileDrawer = false) => (
    <div className="flex h-full flex-col justify-between overflow-x-hidden bg-[#073B3A] text-white">
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          className={`flex min-h-16 shrink-0 items-center border-b border-white/10 ${
            collapsed ? 'justify-center px-2 py-3' : 'justify-between gap-2 px-3.5 py-3'
          }`}
        >
          <button
            type="button"
            onClick={() => navigatePublic('/')}
            title="Back to MediStock AI Home"
            aria-label="Back to MediStock AI Home"
            className={`flex min-w-0 items-center rounded-lg py-0.5 transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16B8A6] cursor-pointer ${
              collapsed ? 'justify-center' : 'flex-1 text-left'
            }`}
          >
            <MediStockLogo
              variant={collapsed ? 'symbol' : 'horizontal'}
              tone="dark"
              showTagline={!collapsed}
            />
          </button>
          {!collapsed && !isMobileDrawer && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16B8A6] lg:inline-flex cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {!collapsed && isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              title="Close navigation menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16B8A6] lg:hidden cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="hidden shrink-0 justify-center border-b border-white/10 py-2 lg:flex">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16B8A6] cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <nav className="flex-1 space-y-3 overflow-y-auto overflow-x-hidden p-3" aria-label="Main Navigation">
          {NAV_GROUPS.map((group) => {
            const items = NAV_ITEMS.filter((i) => i.group === group);
            return (
              <div key={group} className="space-y-0.5">
                {!collapsed && (
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-white/60">
                    {group}
                  </div>
                )}
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = page === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={collapsed ? item.label : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => navigate(item.id)}
                      className={`flex w-full items-center rounded-xl text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16B8A6] cursor-pointer ${
                        collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2'
                      } ${
                        active
                          ? 'bg-[#087F75] text-white font-semibold shadow-xs ring-1 ring-[#16B8A6]/40'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? 'text-[#9EE8DC]' : 'text-white/70'}`}
                        aria-hidden="true"
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 p-3">
        <div className={`rounded-xl border border-white/15 bg-white/5 ${collapsed ? 'p-2 text-center' : 'p-3'}`}>
          {!collapsed && <div className="text-[11px] font-semibold text-white truncate">{userContext.username}</div>}
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'mt-1.5 justify-between gap-2'}`}>
            {!collapsed && (
              <span className="inline-flex items-center rounded-full border border-[#16B8A6]/40 bg-[#087F75]/60 px-2 py-0.5 text-[11px] font-medium text-[#E8F7F4]">
                {isAuthenticated ? userContext.role : 'Unauthenticated'}
              </span>
            )}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleLogout}
                title={collapsed ? 'Sign Out' : undefined}
                aria-label={collapsed ? 'Sign Out' : undefined}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-white/90 hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16B8A6] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> {!collapsed && 'Sign Out'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                title={collapsed ? 'Sign In' : undefined}
                aria-label={collapsed ? 'Sign In' : undefined}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9EE8DC] hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16B8A6] cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> {!collapsed && 'Sign In'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (routeState.mode === 'public') {
    return (
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center bg-[#F5F8FA] text-sm text-[#526675]">
                Loading MediStock AI...
              </div>
            }
          >
            <PublicWebsite
              route={routeState.publicRoute}
              isAuthenticated={isAuthenticated}
              onNavigatePublic={navigatePublic}
              onOpenApp={openApp}
              onAuthenticated={(u) => {
                setUserContext(u);
                setIsAuthenticated(true);
                triggerRefresh();
              }}
            />
          </Suspense>
        </ErrorBoundary>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen overflow-x-hidden bg-[#F5F8FA] text-[#172B3A]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#073B3A] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>

        <aside
          className={`hidden shrink-0 transition-[width] duration-200 lg:block ${
            sidebarCollapsed ? 'w-[72px]' : 'w-[272px]'
          }`}
        >
          {renderSidebar(sidebarCollapsed)}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
            <div className="fixed inset-0 bg-[#172B2A]/40" onClick={() => setMobileOpen(false)} />
            <div className="relative z-10 h-full w-[272px] max-w-[85vw] shadow-2xl">
              {renderSidebar(false, true)}
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-[#DCE7E4] bg-white/95 px-4 py-2 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                className="rounded-lg p-2 text-[#526360] hover:bg-[#EEF4F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F75] lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs text-[#526360] md:flex">
                <span className="font-medium text-[#172B2A]">MediStock AI</span>
                <ChevronRight className="h-3.5 w-3.5 text-[#657572]" aria-hidden="true" />
                <span className="uppercase tracking-wide text-[10px] font-semibold">{currentNavItem.group}</span>
                <ChevronRight className="h-3.5 w-3.5 text-[#657572]" aria-hidden="true" />
                <span className="font-semibold text-[#075E59]">{currentNavLabel}</span>
              </nav>
              <span className="hidden xl:inline-flex">
                <Badge variant="neutral">India NLEM • ₹ INR • Simulated Network</Badge>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('alerts')}
                aria-label="Open alerts and notifications"
                title="Alerts & Notifications"
                className="rounded-xl border border-[#DCE7E4] bg-white p-2 text-[#526360] hover:bg-[#F7FAF9] hover:text-[#172B2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F75] cursor-pointer"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
              </button>
              {!isAuthenticated && (
                <Button variant="primary" size="sm" onClick={() => setLoginOpen(true)}>
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> Sign In (JWT)
                </Button>
              )}
              <Button variant="teal" size="sm" onClick={() => setSimOpen(true)}>
                <Play className="h-3.5 w-3.5" aria-hidden="true" /> Live Simulation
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
