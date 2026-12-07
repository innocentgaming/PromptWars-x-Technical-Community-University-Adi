import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, TrendingDown } from 'lucide-react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
} from 'recharts';
import { api } from '../api/client';
import type { Facility, ForecastItem } from '../types';
import { Badge, Button, Card, PageHeader, SearchInput } from '../components/ui';

export function PredictionsPage({
  facilities,
  refreshKey,
}: {
  facilities: Facility[];
  refreshKey: number;
}) {
  const [forecasts, setForecasts] = useState<ForecastItem[]>([]);
  const [selected, setSelected] = useState<ForecastItem | null>(null);
  const [anomalies, setAnomalies] = useState<any[]>([]);
  const [facilityId, setFacilityId] = useState<number | null>(null);
  const [risk, setRisk] = useState('All');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [list, anom] = await Promise.all([
      api.getForecasts({ facilityId, risk, search }),
      api.getAnomalies(facilityId).catch(() => []),
    ]);
    setForecasts(list);
    setAnomalies(anom);
    if (list.length > 0) {
      const target = list[0];
      const detail = await api.getForecastDetail(target.facility_id, target.medicine_id);
      setSelected(detail);
    } else {
      setSelected(null);
    }
  }, [facilityId, risk, search]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void load();
    });
    return () => {
      active = false;
    };
  }, [load, refreshKey]);

  const selectItem = async (item: ForecastItem) => {
    const detail = await api.getForecastDetail(item.facility_id, item.medicine_id);
    setSelected(detail);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await api.refreshForecasts();
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Predictive Stockout Intelligence"
        subtitle="Scikit-learn Ridge time-series forecasting with EWMA fallback and heuristic operational risk scoring"
        actions={
          <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> Recalculate ML Forecasts
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search medicine or facility..."
            className="w-full sm:w-64"
          />
          <select
            aria-label="Filter predictions by facility"
            value={facilityId ?? ''}
            onChange={(e) => setFacilityId(e.target.value ? Number(e.target.value) : null)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Facilities</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.code} — {f.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter predictions by risk level"
            value={risk}
            onChange={(e) => setRisk(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            {['All', 'Critical', 'High', 'Medium', 'Low'].map((r) => (
              <option key={r} value={r}>
                Risk: {r}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Predictions List */}
        <Card className="overflow-hidden lg:col-span-5">
          <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Predicted Risk Queue ({forecasts.length})
          </div>
          <div className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto">
            {forecasts.map((fc) => {
              const active =
                selected?.facility_id === fc.facility_id && selected?.medicine_id === fc.medicine_id;
              return (
                <button
                  key={`${fc.facility_id}-${fc.medicine_id}`}
                  onClick={() => selectItem(fc)}
                  className={`w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                    active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{fc.medicine_name}</span>
                    <Badge variant={fc.risk_level}>{fc.risk_level} ({fc.risk_score})</Badge>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                    <span>{fc.facility_name}</span>
                    <span className="font-medium text-slate-700">
                      {fc.predicted_days_remaining >= 999 ? 'No demand' : `${fc.predicted_days_remaining}d left`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Right: Detailed Forecast Graph & Explanation */}
        <Card className="p-5 lg:col-span-7">
          {!selected ? (
            <div className="py-16 text-center text-sm text-slate-500">Select an item to view its forecast.</div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">{selected.medicine_name}</h2>
                    <Badge variant={selected.risk_level}>{selected.risk_level} Risk</Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {selected.facility_name} • Model: <code className="text-teal-700">{selected.model_used}</code>
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Heuristic Risk Score</div>
                  <div className="text-xl font-bold text-slate-900">{selected.risk_score} / 100</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-[11px] text-slate-500">Current Stock</div>
                  <div className="text-base font-semibold text-slate-900">{selected.current_stock}</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-[11px] text-slate-500">Predicted Demand</div>
                  <div className="text-base font-semibold text-slate-900">{selected.avg_daily_demand}/day</div>
                  {(selected as any).days_remaining_low !== undefined && selected.predicted_days_remaining < 999 && (
                    <div className="text-[10px] text-slate-500">
                      90% CI: {(selected as any).days_remaining_low}–{(selected as any).days_remaining_high}d
                    </div>
                  )}
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-[11px] text-slate-500">Stockout Date</div>
                  <div className="text-base font-semibold text-rose-600">
                    {selected.estimated_stockout_date || 'N/A'}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-[11px] text-slate-500">Reorder Point</div>
                  <div className="text-base font-semibold text-slate-900">{selected.reorder_point}</div>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  14-Day Historical Demand vs. 14-Day ML Forecast & Projected Stock
                </h3>
                <div className="h-64" role="region" aria-label="14-day historical consumption and ML demand forecast chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={selected.series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(v) => v.slice(5)} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#0284c7' }} />
                      <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#e2e8f0', fontSize: 12 }} />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="actual"
                        name="Historical Consumption"
                        stroke="#0f172a"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="predicted"
                        name="Predicted Daily Demand"
                        stroke="#0d9488"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={false}
                      />
                      <Area
                        yAxisId="right"
                        type="monotone"
                        dataKey="projected_stock"
                        name="Projected Remaining Stock"
                        stroke="#0284c7"
                        fill="#0284c7"
                        fillOpacity={0.12}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-700 space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <TrendingDown className="h-4 w-4 text-teal-600" /> Risk Explanation & Recommended Action
                </div>
                <p>{selected.explanation}</p>
                <p className="font-medium text-teal-800">
                  Action: {selected.recommended_action} (Replenishment target: {selected.recommended_replenishment_qty} units;
                  Supplier lead time: {selected.supplier_lead_time_days}d)
                </p>
                <p className="text-[11px] text-slate-400">
                  Note: Risk score is a deterministic operational heuristic index (0–100), not a calibrated statistical probability.
                </p>
              </div>

              {(selected as any).model_benchmarks?.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      14-Day Holdout Backtest Benchmark (vs. Simple Baselines)
                    </span>
                    <Badge variant="teal">Best: {(selected as any).best_benchmark_model}</Badge>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-5">
                    {(selected as any).model_benchmarks.map((b: any) => (
                      <div key={b.model} className="rounded-lg bg-slate-50 p-2 text-[11px]">
                        <div className="font-semibold text-slate-800 truncate" title={b.model}>{b.model}</div>
                        <div className="mt-1 text-slate-600">MAE: <strong>{b.mae}</strong></div>
                        <div className="text-slate-500">RMSE: {b.rmse} • WAPE: {b.wape ?? 0}%</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {anomalies.length > 0 && (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              IsolationForest Consumption Anomalies Detected ({anomalies.length})
            </h2>
            <Badge variant="High">Recent 14-Day Window</Badge>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {anomalies.slice(0, 6).map((a, idx) => (
              <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{a.medicine_name}</span>
                  <Badge variant={a.severity}>{a.anomaly_type}</Badge>
                </div>
                <div className="mt-1 text-slate-600">
                  {a.facility_name} • {a.date}
                </div>
                <div className="mt-1 text-slate-700">
                  Observed: <strong>{a.observed_qty}</strong> vs. Mean: <strong>{a.baseline_mean}</strong> (Z={a.z_score})
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
