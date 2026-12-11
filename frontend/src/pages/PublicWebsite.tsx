import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  BrainCircuit,
  Building2,
  CheckCircle2,
  Clock,
  FlaskConical,
  LayoutDashboard,
  LogIn,
  Menu,
  Network,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  TrendingDown,
  ArrowLeftRight,
  UserPlus,
  X,
} from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { PageId, UserContext } from '../types';
import { Badge, Button, Card, StatusBanner } from '../components/ui';
import { MediStockLogo } from '../components/MediStockLogo';

export type PublicRoute = '/' | '/features' | '/solutions' | '/about' | '/contact' | '/login' | '/register';

const CAPABILITIES: Array<{
  num: number;
  title: string;
  pageId: PageId;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  ai?: boolean;
}> = [
  { num: 1, title: 'Healthcare Dashboard', pageId: 'dashboard', desc: 'Executive KPIs, stock health distribution, and real-time critical shortage watchlists.', icon: LayoutDashboard },
  { num: 2, title: 'Facilities Management', pageId: 'facilities', desc: 'Regional hospital & clinic profiles with cold-chain capability and storage capacity tracking.', icon: Building2 },
  { num: 3, title: 'Medicine Inventory', pageId: 'inventory', desc: 'Searchable multi-facility stock levels, safety-stock thresholds, and CSV exports.', icon: Package },
  { num: 4, title: 'Stockout Predictions', pageId: 'predictions', desc: 'Scikit-learn Ridge & EWMA forecasting with 14-day holdout backtesting and 90% CI.', icon: TrendingDown, ai: true },
  { num: 5, title: 'Expiry Management', pageId: 'expiry', desc: 'FEFO prioritization, 7d/30d/60d/90d expiry radar, and quarantine controls.', icon: Clock },
  { num: 6, title: 'Smart Redistribution', pageId: 'redistribution', desc: 'HiGHS MILP optimization enforcing donor safety stock, cold-chain, and atomic approval.', icon: ArrowLeftRight },
  { num: 7, title: 'Procurement Planning', pageId: 'procurement', desc: 'Lead-time-aware reorder recommendations accounting for incoming POs to prevent double orders.', icon: ShoppingCart },
  { num: 8, title: 'AI Decision Intelligence', pageId: 'decision-ai', desc: '5-Agent orchestrator and grounded RAG Q&A with deterministic fallback.', icon: BrainCircuit, ai: true },
  { num: 9, title: 'Alerts & Notifications', pageId: 'alerts', desc: 'Severity-ranked operational warnings for stockouts, expired batches, and anomalies.', icon: Bell },
  { num: 10, title: 'Reports & Analytics', pageId: 'reports', desc: 'Facility-by-medicine stockout risk heatmap, category spend (₹), and network flows.', icon: BarChart3 },
  { num: 11, title: 'Healthcare Digital Twin', pageId: 'digital-twin', desc: 'Interactive supply topology displaying burn rates, incoming supplies, and corridors.', icon: Network },
  { num: 12, title: 'What-If Simulator', pageId: 'what-if', desc: 'Non-mutating demand-spike, supplier-delay, and closure scenario stress testing.', icon: FlaskConical, ai: true },
  { num: 13, title: 'Settings & Administration', pageId: 'settings', desc: 'RBAC access control, risk thresholds, and immutable system audit trail.', icon: Settings },
];

const WORKFLOW_STEPS = [
  { step: '01', title: 'Connect Healthcare Facilities', desc: 'Register hospitals, urban clinics, and rural primary centers with storage and cold-chain metadata.' },
  { step: '02', title: 'Monitor Medicine Inventory', desc: 'Track usable stock, batch expiry dates, incoming purchase orders, and daily consumption trends.' },
  { step: '03', title: 'Predict Potential Shortages', desc: 'Run chronological Ridge/EWMA demand models to flag Critical and High risk items early.' },
  { step: '04', title: 'Generate Safe Redistribution', desc: 'Compute HiGHS MILP transfers that protect donor safety stock and obey FEFO and cold-chain rules.' },
  { step: '05', title: 'Simulate & Approve Actions', desc: 'Test What-If stress scenarios and execute transfers atomically with human administrator approval.' },
];

const SOLUTIONS = [
  { role: 'Hospitals', detail: 'Maintain continuous stock of critical emergency, maternal, and cold-chain medicines across departments.' },
  { role: 'Community Clinics', detail: 'Receive early warnings days before stockout and request surplus transfers from regional hubs.' },
  { role: 'Hospital Pharmacies', detail: 'Enforce First-Expiry-First-Out (FEFO) batch dispensing and isolate expired or quarantined lots.' },
  { role: 'Healthcare Networks', detail: 'Balance stock surpluses across regions using mathematical optimization instead of emergency spot buying.' },
  { role: 'Supply-Chain Administrators', detail: 'Govern every transfer and purchase order with JWT authentication, RBAC isolation, and full audit logs.' },
];

export function PublicWebsite({
  route,
  isAuthenticated,
  onNavigatePublic,
  onOpenApp,
  onAuthenticated,
}: {
  route: PublicRoute;
  isAuthenticated: boolean;
  onNavigatePublic: (r: PublicRoute) => void;
  onOpenApp: (initialPage?: PageId) => void;
  onAuthenticated: (user: UserContext) => void;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Login form state
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('MediStock@2026!');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Register form state
  const [regUsername, setRegUsername] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regMessage, setRegMessage] = useState<string | null>(null);
  const [regError, setRegError] = useState<string | null>(null);
  const [regBusy, setRegBusy] = useState(false);

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium transition-colors cursor-pointer ${
      active ? 'text-[#087F75] font-semibold' : 'text-[#526675] hover:text-[#172B3A]'
    }`;

  const goPublic = (target: PublicRoute) => {
    setMobileMenuOpen(false);
    onNavigatePublic(target);
  };

  const handleLogin = async (u: string, p: string) => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await api.login(u, p);
      onAuthenticated({
        username: res.user.full_name,
        role: res.user.role,
        facilityId: res.user.facility_id,
      });
      onOpenApp('dashboard');
    } catch (err: unknown) {
      setAuthError(getErrorMessage(err, 'Unable to sign in.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegMessage(null);
    setRegBusy(true);
    try {
      const created = await api.register({
        username: regUsername,
        full_name: regName,
        email: regEmail,
        password: regPassword,
      });
      setRegMessage(`Viewer account "${created.username}" created. You can now sign in.`);
      setUsername(created.username);
    } catch (err: unknown) {
      setRegError(getErrorMessage(err, 'Registration failed.'));
    } finally {
      setRegBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8FA] text-[#172B3A]">
      {/* Public Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#E2EBF0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => goPublic('/')}
            aria-label="MediStock AI Home"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F75] cursor-pointer"
          >
            <MediStockLogo variant="horizontal" tone="light" />
          </button>

          <nav aria-label="Public Navigation" className="hidden items-center gap-6 md:flex">
            <button type="button" onClick={() => goPublic('/')} className={navLinkClass(route === '/')}>
              Home
            </button>
            <button type="button" onClick={() => goPublic('/features')} className={navLinkClass(route === '/features')}>
              Features
            </button>
            <button type="button" onClick={() => goPublic('/solutions')} className={navLinkClass(route === '/solutions')}>
              Solutions
            </button>
            <button type="button" onClick={() => goPublic('/about')} className={navLinkClass(route === '/about')}>
              About
            </button>
            <button type="button" onClick={() => goPublic('/contact')} className={navLinkClass(route === '/contact')}>
              Contact
            </button>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {isAuthenticated ? (
              <Button variant="teal" size="sm" onClick={() => onOpenApp('dashboard')}>
                Open Dashboard <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => goPublic('/login')}>
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> Sign In
                </Button>
                <Button variant="teal" size="sm" onClick={() => onOpenApp('dashboard')}>
                  Explore Platform <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="rounded-lg p-2 text-[#172B3A] hover:bg-[#E8F7F4] md:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#E2EBF0] bg-white px-4 py-4 md:hidden space-y-2">
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => goPublic('/')} className="py-1.5 text-left text-sm font-medium text-[#172B3A]">Home</button>
              <button type="button" onClick={() => goPublic('/features')} className="py-1.5 text-left text-sm font-medium text-[#172B3A]">Features</button>
              <button type="button" onClick={() => goPublic('/solutions')} className="py-1.5 text-left text-sm font-medium text-[#172B3A]">Solutions</button>
              <button type="button" onClick={() => goPublic('/about')} className="py-1.5 text-left text-sm font-medium text-[#172B3A]">About</button>
              <button type="button" onClick={() => goPublic('/contact')} className="py-1.5 text-left text-sm font-medium text-[#172B3A]">Contact</button>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2EBF0]">
              <Button variant="outline" size="sm" onClick={() => goPublic('/login')}>Sign In</Button>
              <Button variant="teal" size="sm" onClick={() => onOpenApp('dashboard')}>Explore Platform</Button>
            </div>
          </div>
        )}
      </header>

      <main>
        {route === '/login' && (
          <section className="mx-auto max-w-md px-4 py-14">
            <Card className="p-6 sm:p-8 space-y-5">
              <div>
                <Badge variant="teal">JWT Authentication</Badge>
                <h1 className="mt-2 text-2xl font-bold text-[#172B3A]">Sign in to MediStock AI</h1>
                <p className="mt-1 text-sm text-[#526675]">
                  Role-based access controls enforce facility isolation and approval permissions.
                </p>
              </div>
              {authError && <StatusBanner tone="error" message={authError} />}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleLogin(username, password);
                }}
                className="space-y-3"
              >
                <div>
                  <label htmlFor="pub-login-user" className="text-xs font-medium text-[#172B3A]">Username</label>
                  <input
                    id="pub-login-user"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE5EC] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pub-login-pass" className="text-xs font-medium text-[#172B3A]">Password</label>
                  <input
                    id="pub-login-pass"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE5EC] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <Button type="submit" variant="teal" className="w-full" disabled={authBusy}>
                  {authBusy ? 'Signing in...' : 'Sign In with Credentials'}
                </Button>
              </form>
              <div className="border-t border-[#E2EBF0] pt-4">
                <p className="mb-2 text-xs text-[#526675]">Quick Demo Account Sign-In (Simulated Network):</p>
                <div className="grid grid-cols-3 gap-2">
                  <Button variant="outline" size="sm" onClick={() => void handleLogin('admin', 'MediStock@2026!')}>Admin</Button>
                  <Button variant="outline" size="sm" onClick={() => void handleLogin('manager_clinic', 'MediStock@2026!')}>FAC-02 Mgr</Button>
                  <Button variant="outline" size="sm" onClick={() => void handleLogin('viewer', 'MediStock@2026!')}>Viewer</Button>
                </div>
              </div>
              <div className="text-center text-xs text-[#526675]">
                Need a Viewer account?{' '}
                <button type="button" onClick={() => goPublic('/register')} className="font-semibold text-[#087F75] hover:underline cursor-pointer">
                  Register here
                </button>
              </div>
            </Card>
          </section>
        )}

        {route === '/register' && (
          <section className="mx-auto max-w-md px-4 py-14">
            <Card className="p-6 sm:p-8 space-y-5">
              <div>
                <Badge variant="teal">Viewer Registration</Badge>
                <h1 className="mt-2 text-2xl font-bold text-[#172B3A]">Create a MediStock AI Account</h1>
                <p className="mt-1 text-sm text-[#526675]">
                  Public registration creates read-only Viewer accounts; Admin roles remain restricted.
                </p>
              </div>
              {regError && <StatusBanner tone="error" message={regError} />}
              {regMessage && <StatusBanner tone="success" message={regMessage} />}
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label htmlFor="reg-username" className="text-xs font-medium text-[#172B3A]">Username</label>
                  <input id="reg-username" required minLength={3} value={regUsername} onChange={(e) => setRegUsername(e.target.value)} className="mt-1 w-full rounded-xl border border-[#DCE5EC] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="reg-name" className="text-xs font-medium text-[#172B3A]">Full Name</label>
                  <input id="reg-name" required minLength={2} value={regName} onChange={(e) => setRegName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#DCE5EC] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="reg-email" className="text-xs font-medium text-[#172B3A]">Email</label>
                  <input id="reg-email" type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-[#DCE5EC] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="reg-pass" className="text-xs font-medium text-[#172B3A]">Password (min 8 chars)</label>
                  <input id="reg-pass" type="password" required minLength={8} value={regPassword} onChange={(e) => setRegPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-[#DCE5EC] px-3 py-2 text-sm" />
                </div>
                <Button type="submit" variant="teal" className="w-full" disabled={regBusy}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" /> {regBusy ? 'Creating account...' : 'Register Viewer Account'}
                </Button>
              </form>
              <div className="text-center text-xs text-[#526675]">
                Already registered?{' '}
                <button type="button" onClick={() => goPublic('/login')} className="font-semibold text-[#087F75] hover:underline cursor-pointer">
                  Sign In
                </button>
              </div>
            </Card>
          </section>
        )}

        {route === '/features' && (
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl">
              <Badge variant="teal">13 Integrated Modules</Badge>
              <h1 className="mt-3 text-3xl font-bold text-[#172B3A]">Complete Platform Capabilities</h1>
              <p className="mt-2 text-base text-[#526675]">
                Every module connects directly to FastAPI, SQLAlchemy inventory models, HiGHS MILP optimization, and Scikit-learn forecasting.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((c) => {
                const Icon = c.icon;
                return (
                  <Card key={c.num} className="p-5 flex flex-col justify-between gap-4 hover:shadow-[0_6px_18px_rgba(8,127,117,0.08)]">
                    <div>
                      <div className="flex items-center justify-between">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.ai ? 'bg-violet-50 text-violet-700' : 'bg-[#E8F7F4] text-[#087F75]'}`}>
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <Badge variant={c.ai ? 'violet' : 'neutral'}>Module {String(c.num).padStart(2, '0')}</Badge>
                      </div>
                      <h2 className="mt-3 text-base font-bold text-[#172B3A]">{c.title}</h2>
                      <p className="mt-1.5 text-sm text-[#526675]">{c.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenApp(c.pageId)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F75] hover:underline cursor-pointer"
                    >
                      Open in Platform <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {route === '/solutions' && (
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl">
              <Badge variant="teal">Healthcare Operations</Badge>
              <h1 className="mt-3 text-3xl font-bold text-[#172B3A]">Built for Every Node in the Last-Mile Network</h1>
              <p className="mt-2 text-base text-[#526675]">
                Designed to prevent essential medicine stockouts and expiry waste across multi-facility healthcare networks.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {SOLUTIONS.map((s) => (
                <Card key={s.role} className="p-6 space-y-2">
                  <div className="flex items-center gap-2 text-[#087F75]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-[#172B3A]">{s.role}</h2>
                  </div>
                  <p className="text-sm text-[#526675] leading-relaxed">{s.detail}</p>
                </Card>
              ))}
            </div>
            <div className="pt-2">
              <Button variant="teal" onClick={() => onOpenApp('dashboard')}>
                Explore Platform <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </section>
        )}

        {route === '/about' && (
          <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-8">
            <div>
              <Badge variant="teal">About MediStock AI</Badge>
              <h1 className="mt-3 text-3xl font-bold text-[#172B3A]">
                Preventing Essential Medicine Stockouts Before They Happen
              </h1>
              <p className="mt-3 text-base text-[#526675] leading-relaxed">
                MediStock AI combines deterministic healthcare safety rules (donor safety stock, FEFO batch selection, quarantine blocking, cold-chain compatibility) with Ridge/EWMA demand forecasting and HiGHS MILP optimization.
              </p>
            </div>
            <Card className="p-6 space-y-3">
              <h2 className="text-base font-bold text-[#172B3A]">Transparency &amp; Simulated Data Notice</h2>
              <p className="text-sm text-[#526675]">
                All facility catalogs, stock batches, and consumption time-series in the public demonstration are 100% synthetic/simulated. No real patient PII is collected or stored, and human administrator approval is required before any inventory transfer executes.
              </p>
            </Card>
            <Card className="p-6 space-y-5">
              <div>
                <Badge variant="teal">Concept B: Intelligent Flow</Badge>
                <h2 className="mt-2 text-base font-bold text-[#172B3A]">MediStock AI Brand Identity</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex items-center justify-center">
                  <MediStockLogo variant="horizontal" tone="light" showTagline />
                </div>
                <div className="rounded-xl bg-[#073B3A] p-5 flex items-center justify-center">
                  <MediStockLogo variant="horizontal" tone="dark" showTagline />
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F8FA] p-4 flex items-center justify-center gap-6">
                  <MediStockLogo variant="symbol" tone="light" />
                  <MediStockLogo variant="compact" tone="light" />
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center justify-around gap-2">
                  {[
                    { hex: '#073B3A', name: 'Deep Teal' },
                    { hex: '#087F75', name: 'Emerald' },
                    { hex: '#16B8A6', name: 'Mint' },
                    { hex: '#172B3A', name: 'Midnight' },
                  ].map((sw) => (
                    <div key={sw.hex} className="text-center">
                      <div className="mx-auto h-7 w-7 rounded-lg border border-[#E2E8F0]" style={{ backgroundColor: sw.hex }} />
                      <div className="mt-1 text-[10px] font-semibold text-[#172B3A]">{sw.name}</div>
                      <div className="text-[9px] text-[#64748B]">{sw.hex}</div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </section>
        )}

        {route === '/contact' && (
          <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-6">
            <div>
              <Badge variant="teal">Project &amp; Repository Links</Badge>
              <h1 className="mt-3 text-3xl font-bold text-[#172B3A]">Connect with MediStock AI</h1>
              <p className="mt-2 text-sm text-[#526675]">
                Inspect the open-source repository, live API documentation, or launch the interactive platform directly.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="p-5 space-y-2">
                <h2 className="text-sm font-bold text-[#172B3A]">GitHub Repository</h2>
                <a
                  href="https://github.com/innocentgaming/PromptWars-x-Technical-Community-University-Adi"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-[#087F75] hover:underline break-all"
                >
                  github.com/innocentgaming/PromptWars-x-Technical-Community-University-Adi
                </a>
              </Card>
              <Card className="p-5 space-y-2">
                <h2 className="text-sm font-bold text-[#172B3A]">FastAPI Interactive Docs</h2>
                <a
                  href="https://medistock-api-sb2p.onrender.com/docs"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-[#087F75] hover:underline break-all"
                >
                  medistock-api-sb2p.onrender.com/docs
                </a>
              </Card>
            </div>
          </section>
        )}

        {route === '/' && (
          <>
            {/* B. Hero Section */}
            <section className="relative overflow-hidden border-b border-[#E2EBF0] bg-gradient-to-b from-[#E8F7F4]/60 via-[#F5F8FA] to-[#F5F8FA]">
              <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
                <div className="space-y-6 lg:col-span-6">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#BCE6DD] bg-[#E8F7F4] px-3 py-1 text-xs font-semibold text-[#073B3A]">
                    <Sparkles className="h-3.5 w-3.5 text-[#087F75]" aria-hidden="true" />
                    AI-Powered Healthcare Supply Intelligence • ₹ INR
                  </div>
                  <h1 className="text-3xl font-extrabold tracking-tight text-[#172B3A] sm:text-5xl">
                    Smarter Healthcare. Zero Stockout Surprises.
                  </h1>
                  <p className="text-base text-[#526675] sm:text-lg leading-relaxed">
                    Predict medicine shortages, prevent expiry waste, and intelligently coordinate healthcare supplies with AI-powered decision intelligence.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="teal" onClick={() => onOpenApp('dashboard')}>
                      Explore Platform <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button variant="outline" onClick={() => goPublic('/features')}>
                      Discover Features
                    </Button>
                  </div>
                </div>

                {/* Live-Architecture Product Preview Card */}
                <div className="lg:col-span-6">
                  <Card className="overflow-hidden border-[#BCE6DD] shadow-lg">
                    <div className="flex items-center justify-between bg-[#073B3A] px-5 py-3 text-white">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <MediStockLogo variant="symbol" tone="dark" className="scale-75" />
                        <span>MediStock Command Preview (Simulated Network)</span>
                      </div>
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-medium text-[#E8F7F4]">
                        FEFO + HiGHS MILP
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3">
                      <div className="rounded-xl border border-[#E2EBF0] bg-[#F5F8FA] p-3">
                        <div className="text-[11px] text-[#526675]">Forecasting</div>
                        <div className="mt-1 text-sm font-bold text-[#172B3A]">Ridge + EWMA</div>
                      </div>
                      <div className="rounded-xl border border-[#E2EBF0] bg-[#F5F8FA] p-3">
                        <div className="text-[11px] text-[#526675]">Optimization</div>
                        <div className="mt-1 text-sm font-bold text-[#087F75]">HiGHS MILP</div>
                      </div>
                      <div className="col-span-2 rounded-xl border border-violet-200 bg-violet-50/50 p-3 sm:col-span-1">
                        <div className="text-[11px] text-violet-700">AI Orchestration</div>
                        <div className="mt-1 text-sm font-bold text-[#172B3A]">5-Agent RAG</div>
                      </div>
                    </div>
                    <div className="border-t border-[#E2EBF0] bg-white px-5 py-3.5 text-xs text-[#526675] flex flex-wrap items-center justify-between gap-2">
                      <span>12 Deterministic Healthcare Safety Invariants Verified</span>
                      <button
                        type="button"
                        onClick={() => onOpenApp('dashboard')}
                        className="font-semibold text-[#087F75] hover:underline cursor-pointer"
                      >
                        Launch Live App →
                      </button>
                    </div>
                  </Card>
                </div>
              </div>
            </section>

            {/* C. Verified Engineering & Safety Foundations */}
            <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: '13 Modules', desc: 'Integrated executive, inventory, prediction & simulation views' },
                  { label: '12 Safety Rules', desc: 'Donor safety stock, FEFO expiry, quarantine & cold-chain enforced' },
                  { label: 'RBAC + JWT', desc: 'scrypt hashing & facility-level isolation across roles' },
                  { label: '100% Synthetic', desc: 'Transparent simulated healthcare network for safe evaluation' },
                ].map((item) => (
                  <Card key={item.label} className="p-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#073B3A]">
                      <CheckCircle2 className="h-4 w-4 text-[#087F75]" aria-hidden="true" />
                      {item.label}
                    </div>
                    <p className="mt-1 text-xs text-[#526675]">{item.desc}</p>
                  </Card>
                ))}
              </div>
            </section>

            {/* D. All 13 Platform Capabilities */}
            <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <Badge variant="teal">Full Capabilities</Badge>
                  <h2 className="mt-2 text-2xl font-bold text-[#172B3A]">13 Healthcare Supply-Chain Modules</h2>
                </div>
                <Button variant="outline" size="sm" onClick={() => goPublic('/features')}>
                  View All Details
                </Button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {CAPABILITIES.map((c) => {
                  const Icon = c.icon;
                  return (
                    <Card key={c.num} className="p-4 flex flex-col justify-between gap-3 hover:shadow-[0_6px_18px_rgba(8,127,117,0.08)]">
                      <div>
                        <div className="flex items-center justify-between">
                          <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${c.ai ? 'bg-violet-50 text-violet-700' : 'bg-[#E8F7F4] text-[#087F75]'}`}>
                            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                          </div>
                          <span className="text-[11px] font-semibold text-[#526675]">#{c.num}</span>
                        </div>
                        <h3 className="mt-2.5 text-sm font-bold text-[#172B3A]">{c.title}</h3>
                        <p className="mt-1 text-xs text-[#526675]">{c.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenApp(c.pageId)}
                        className="text-left text-xs font-semibold text-[#087F75] hover:underline cursor-pointer"
                      >
                        Explore module →
                      </button>
                    </Card>
                  );
                })}
              </div>
            </section>

            {/* E. How It Works */}
            <section className="border-y border-[#E2EBF0] bg-white">
              <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
                <div className="max-w-xl">
                  <Badge variant="teal">Workflow</Badge>
                  <h2 className="mt-2 text-2xl font-bold text-[#172B3A]">How MediStock AI Prevents Stockouts</h2>
                </div>
                <div className="grid gap-4 md:grid-cols-5">
                  {WORKFLOW_STEPS.map((w) => (
                    <div key={w.step} className="rounded-2xl border border-[#E2EBF0] bg-[#F5F8FA] p-4">
                      <span className="text-xs font-extrabold text-[#087F75]">STEP {w.step}</span>
                      <h3 className="mt-1.5 text-sm font-bold text-[#172B3A]">{w.title}</h3>
                      <p className="mt-1 text-xs text-[#526675]">{w.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* F & G. Solutions */}
            <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
              <div>
                <Badge variant="teal">Healthcare Solutions</Badge>
                <h2 className="mt-2 text-2xl font-bold text-[#172B3A]">Designed for Teams Across the Care Continuum</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {SOLUTIONS.map((s) => (
                  <Card key={s.role} className="p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-[#172B3A]">{s.role}</h3>
                    <p className="text-xs text-[#526675]">{s.detail}</p>
                  </Card>
                ))}
              </div>
            </section>

            {/* G2. FAQ */}
            <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8 space-y-6">
              <div>
                <Badge variant="violet">FAQ</Badge>
                <h2 className="mt-2 text-2xl font-bold text-[#172B3A]">Frequently Asked Questions</h2>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  {
                    q: 'How are donor safety stocks protected?',
                    a: 'Deterministic guards reject any transfer that would bring a donor facility below its safety stock threshold or use expired/quarantined batches.',
                  },
                  {
                    q: 'Does AI execute transfers automatically?',
                    a: 'No. AI recommendations are advisory and explainable; an authorized Administrator must explicitly approve before atomic execution.',
                  },
                  {
                    q: 'Is real patient data stored?',
                    a: 'No. All inventory, facility, and consumption records are facility-level synthetic/simulated data with zero patient PII.',
                  },
                ].map((faq) => (
                  <Card key={faq.q} className="p-5 space-y-1.5">
                    <h3 className="text-sm font-bold text-[#172B3A]">{faq.q}</h3>
                    <p className="text-xs text-[#64748B] leading-relaxed">{faq.a}</p>
                  </Card>
                ))}
              </div>
            </section>

            {/* H. Final CTA */}
            <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
              <div className="rounded-2xl bg-gradient-to-r from-[#073B3A] via-[#085A56] to-[#087F75] p-8 text-white sm:p-10">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-2 max-w-xl">
                    <h2 className="text-2xl font-bold sm:text-3xl">
                      Build a Smarter, More Resilient Healthcare Supply Chain.
                    </h2>
                    <p className="text-sm text-[#E8F7F4]/90">
                      Launch the interactive simulated network dashboard or sign in to execute redistribution and procurement workflows.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button variant="secondary" onClick={() => onOpenApp('dashboard')}>
                      Explore Platform <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20" onClick={() => goPublic('/login')}>
                      Sign In
                    </Button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* I. Footer */}
      <footer className="border-t border-[#E2EBF0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="space-y-1.5">
            <MediStockLogo variant="horizontal" tone="light" />
            <p className="text-xs text-[#64748B]">
              Simulated Healthcare Supply Chain &amp; Medicine Shortage Prevention Platform. No real patient data stored.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#526675]">
            <button type="button" onClick={() => goPublic('/features')} className="hover:text-[#087F75] cursor-pointer">Features</button>
            <button type="button" onClick={() => goPublic('/solutions')} className="hover:text-[#087F75] cursor-pointer">Solutions</button>
            <button type="button" onClick={() => goPublic('/about')} className="hover:text-[#087F75] cursor-pointer">Privacy &amp; Scope</button>
            <button type="button" onClick={() => goPublic('/contact')} className="hover:text-[#087F75] cursor-pointer">GitHub &amp; API Docs</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
