import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Clock,
  DollarSign,
  Package,
  Pill,
  Play,
  ShieldAlert,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, getErrorMessage } from '../api/client';
import type { DashboardData, Facility, PageId } from '../types';
import { Badge, Button, Card, KpiCard, PageHeader } from '../components/ui';

const EXPIRY_COLORS = ['#e11d48', '#f59e0b', '#0284c7', '#6366f1', '#10b981'];

export function DashboardPage({
  facilities,
  onNavigate,
  onOpenSimulation,
  refreshKey,
}: {
  facilities: Facility[];
  onNavigate: (page: PageId) => void;
  onOpenSimulation: () => void;
  refreshKey: number;
}) {
  const [facilityId, setFacilityId] = useState<number | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .getDashboard(facilityId)
      .then((res) => {
        if (active) {
          setLoadError(null);
          setData(res);
        }
      })
      .catch((err: unknown) => {
        if (active) setLoadError(getErrorMessage(err, 'Unable to load dashboard metrics.'));
      });
    return () => {
      active = false;
    };
  }, [facilityId, refreshKey, retryTick]);

  const kpis = data?.kpis;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Supply Intelligence"
        subtitle="Real-time network inventory health, ML stockout predictions, and redistribution savings (Simulated Data)"
        actions={
          <>
            <select
              aria-label="Filter dashboard by facility"
              value={facilityId ?? ''}
              onChange={(e) => setFacilityId(e.target.value ? Number(e.target.value) : null)}
              className="max-w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-500 focus:outline-none"
            >
              <option value="">All Facilities ({facilities.length})</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code} — {f.name}
                </option>
              ))}
            </select>
            <Button variant="teal" onClick={onOpenSimulation}>
              <Play className="h-4 w-4" /> Run Live Simulation
            </Button>
          </>
        }
      />

      {loadError && !data ? (
        <Card className="p-8 text-center space-y-3">
          <p role="alert" className="text-sm font-medium text-rose-700">{loadError}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoadError(null);
              setRetryTick((t) => t + 1);
            }}
          >
            Retry
          </Button>
        </Card>
      ) : !data || !kpis ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200/70" />
          ))}
        </div>
      ) : (
        <>
          {/* Executive Command Banner */}
          <div className="rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-teal-950 p-5 text-white shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-teal-200">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  FEFO + HiGHS MILP + 5-Agent Intelligence Active
                </div>
                <h2 className="text-base font-semibold text-white">
                  Zero-Stockout &amp; Expiry Waste Prevention Command
                </h2>
                <p className="text-xs text-slate-300">
                  Monitoring {kpis.total_facilities} healthcare facilities, {kpis.total_medicines} essential medicines, and {kpis.near_expiry_batches} near-expiry batches with real-time safety-stock protection.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="teal" size="sm" onClick={() => onNavigate('inventory')}>
                  <Package className="h-3.5 w-3.5" aria-hidden="true" /> Inspect Inventory
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
                  onClick={() => onNavigate('expiry')}
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Expiry Radar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
                  onClick={() => onNavigate('decision-ai')}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" /> AI Decision Briefs
                </Button>
              </div>
            </div>
          </div>

          {/* 9 Core Executive KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard
              label="Healthcare Facilities"
              value={kpis.total_facilities}
              subtext={`${kpis.total_medicines} essential medicines`}
              icon={Building2}
              tone="blue"
            />
            <KpiCard
              label="Total Inventory"
              value={kpis.total_inventory_units.toLocaleString()}
              subtext="Active usable units"
              icon={Package}
              tone="teal"
            />
            <KpiCard
              label="Critical Risk Items"
              value={kpis.critical_risk_count}
              subtext={`${kpis.predicted_stockouts_14d} stockouts within 14d`}
              icon={ShieldAlert}
              tone="rose"
            />
            <KpiCard
              label="Near-Expiry Batches"
              value={kpis.near_expiry_batches}
              subtext={`${kpis.potential_wastage_units} units ($${kpis.potential_wastage_value}) at risk`}
              icon={Clock}
              tone="amber"
            />
            <KpiCard
              label="Redistribution & Savings"
              value={`$${kpis.estimated_procurement_savings.toLocaleString()}`}
              subtext={`${kpis.redistribution_opportunities} pending transfers`}
              icon={DollarSign}
              tone="emerald"
            />
          </div>

          {/* Stock Health Strip */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Pill className="h-4 w-4 text-teal-600" />
                <span className="text-sm font-semibold text-slate-900">Network Stock Health Distribution</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <Badge variant="Critical">Critical: {data.stock_health.Critical}</Badge>
                <Badge variant="High">High: {data.stock_health.High}</Badge>
                <Badge variant="Medium">Medium: {data.stock_health.Medium}</Badge>
                <Badge variant="Low">Low: {data.stock_health.Low}</Badge>
              </div>
            </div>
          </Card>

          {/* Primary Charts Row */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">30-Day Medicine Demand Trend</h2>
                  <p className="text-xs text-slate-500">Aggregated daily unit consumption across selected scope</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => onNavigate('predictions')}>
                  Forecasts
                </Button>
              </div>
              <div className="h-64" role="region" aria-label="30-day medicine demand trend area chart">
                <p className="sr-only">
                  {data.demand_trends?.length
                    ? `Demand trend over ${data.demand_trends.length} days; latest recorded consumption is ${data.demand_trends[data.demand_trends.length - 1].consumed} units.`
                    : 'No demand trend data available.'}
                </p>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.demand_trends}>
                    <defs>
                      <linearGradient id="demandGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0d9488" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#0d9488" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => v.slice(5)} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, borderColor: '#e2e8f0', fontSize: 12 }}
                      itemStyle={{ color: '#0f172a' }}
                      labelStyle={{ color: '#0f172a' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="consumed"
                      name="Units Consumed"
                      stroke="#0d9488"
                      strokeWidth={2}
                      fill="url(#demandGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Imminent Stockout Predictions (Days Remaining)</h2>
                  <p className="text-xs text-slate-500">Lowest coverage items requiring immediate action</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => onNavigate('redistribution')}>
                  Redistribute
                </Button>
              </div>
              <div className="h-64" role="region" aria-label="Imminent stockout predictions bar chart">
                <ul className="sr-only">
                  {data.stockout_chart.map((entry) => (
                    <li key={entry.label}>
                      {entry.label}: {entry.days_remaining} days remaining ({entry.risk_level} risk)
                    </li>
                  ))}
                </ul>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.stockout_chart} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} unit="d" />
                    <YAxis dataKey="label" type="category" width={125} tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, borderColor: '#e2e8f0', fontSize: 12 }}
                      itemStyle={{ color: '#0f172a' }}
                      labelStyle={{ color: '#0f172a' }}
                    />
                    <Bar dataKey="days_remaining" name="Days Remaining" radius={[0, 6, 6, 0]}>
                      {data.stockout_chart.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={
                            entry.risk_level === 'Critical'
                              ? '#e11d48'
                              : entry.risk_level === 'High'
                              ? '#f59e0b'
                              : '#0284c7'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Secondary Charts Row */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <h2 className="text-sm font-semibold text-slate-900">Facility-Wise Inventory vs. Safety Stock</h2>
              <p className="mb-4 text-xs text-slate-500">Current stock buffer comparison across network facilities</p>
              <div className="h-60" role="region" aria-label="Facility inventory versus safety stock bar chart">
                <ul className="sr-only">
                  {data.facility_comparison.map((fc) => (
                    <li key={fc.code}>
                      {fc.code}: {fc.total_stock} current stock, {fc.safety_stock} safety stock
                    </li>
                  ))}
                </ul>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.facility_comparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, borderColor: '#e2e8f0', fontSize: 12 }}
                      itemStyle={{ color: '#0f172a' }}
                      labelStyle={{ color: '#0f172a' }}
                    />
                    <Bar dataKey="total_stock" name="Current Stock" fill="#0f172a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="safety_stock" name="Safety Stock" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900">Expiry Risk Distribution</h2>
              <p className="mb-2 text-xs text-slate-500">Active batches by shelf-life window</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.expiry_distribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {data.expiry_distribution.map((_, idx) => (
                        <Cell key={idx} fill={EXPIRY_COLORS[idx % EXPIRY_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ borderRadius: 10, borderColor: '#e2e8f0', fontSize: 12 }}
                      itemStyle={{ color: '#0f172a' }}
                      labelStyle={{ color: '#0f172a' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                {data.expiry_distribution.map((item, idx) => (
                  <div key={item.name} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: EXPIRY_COLORS[idx] }} />
                    <span className="truncate">{item.name}: {item.value}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Recommendations & Alerts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4 text-teal-600" />
                  <h2 className="text-sm font-semibold text-slate-900">Recent AI Recommendations</h2>
                </div>
                <Button variant="outline" size="sm" onClick={() => onNavigate('decision-ai')}>
                  Open AI Engine
                </Button>
              </div>
              <div className="space-y-3">
                {data.recent_recommendations.map((rec) => (
                  <div key={rec.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{rec.problem_detected}</span>
                      <Badge variant={rec.risk_level}>{rec.days_remaining}d left</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{rec.facility_name} — {rec.recommended_action}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                  <h2 className="text-sm font-semibold text-slate-900">Active Critical Alerts</h2>
                </div>
                <Button variant="outline" size="sm" onClick={() => onNavigate('alerts')}>
                  View All Alerts
                </Button>
              </div>
              <div className="space-y-3">
                {data.critical_alerts.length === 0 ? (
                  <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
                    <TrendingDown className="h-4 w-4 text-emerald-500" /> No unresolved critical alerts.
                  </div>
                ) : (
                  data.critical_alerts.map((al) => (
                    <div key={al.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">{al.title}</span>
                        <Badge variant={al.severity}>{al.severity}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{al.message}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
