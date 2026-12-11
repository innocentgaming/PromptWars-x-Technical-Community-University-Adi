import { useState } from 'react';
import { ArrowRight, FlaskConical, Play, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import type { Facility, WhatIfResponse } from '../types';
import { Badge, Button, Card, PageHeader } from '../components/ui';

export function WhatIfPage({ facilities }: { facilities: Facility[] }) {
  const [scenarioType, setScenarioType] = useState('demand_spike');
  const [demandPct, setDemandPct] = useState(40);
  const [delayDays, setDelayDays] = useState(5);
  const [blockedFacId, setBlockedFacId] = useState<number>(facilities[0]?.id || 1);
  const [result, setResult] = useState<WhatIfResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const runScenario = async () => {
    setLoading(true);
    try {
      const res = await api.runWhatIf({
        scenario_type: scenarioType,
        demand_increase_pct: demandPct,
        supplier_delay_days: delayDays,
        blocked_facility_id: blockedFacId,
      });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="What-If Stress Simulator & PuLP LP Intervention"
        subtitle="Test demand spikes, supplier delays, sudden stockouts, and route disruptions against the MILP optimization solver"
      />

      <Card className="p-5">
        <div className="grid gap-4 md:grid-cols-4">
          <div className="md:col-span-2">
            <label htmlFor="whatif-scenario" className="text-xs font-medium text-slate-700">
              Stress Scenario
            </label>
            <select
              id="whatif-scenario"
              value={scenarioType}
              onChange={(e) => setScenarioType(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="demand_spike">What if medicine demand increases by X%?</option>
              <option value="supplier_delay">What if a supplier delivery is delayed by X days?</option>
              <option value="facility_stockout">What if a facility suddenly runs out of a medicine?</option>
              <option value="transport_unavailable">What if hub transportation becomes unavailable?</option>
              <option value="multi_facility_surge">What if multiple facilities face a concurrent surge?</option>
            </select>
          </div>

          {scenarioType === 'demand_spike' && (
            <div>
              <label htmlFor="whatif-demand-pct" className="text-xs font-medium text-slate-700">
                Demand Increase (%)
              </label>
              <input
                id="whatif-demand-pct"
                type="number"
                min={5}
                max={200}
                value={demandPct}
                onChange={(e) => setDemandPct(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          )}

          {scenarioType === 'supplier_delay' && (
            <div>
              <label htmlFor="whatif-delay-days" className="text-xs font-medium text-slate-700">
                Supplier Delay (Days)
              </label>
              <input
                id="whatif-delay-days"
                type="number"
                min={1}
                max={30}
                value={delayDays}
                onChange={(e) => setDelayDays(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          )}

          {scenarioType === 'transport_unavailable' && (
            <div>
              <label htmlFor="whatif-blocked-fac" className="text-xs font-medium text-slate-700">
                Isolated Facility
              </label>
              <select
                id="whatif-blocked-fac"
                value={blockedFacId}
                onChange={(e) => setBlockedFacId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-end">
            <Button variant="teal" onClick={runScenario} disabled={loading} className="w-full">
              <Play className="h-4 w-4" /> {loading ? 'Solving MILP...' : 'Run Stress Test'}
            </Button>
          </div>
        </div>
      </Card>

      {result && (
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4.5 w-4.5 text-teal-600" />
            <h2 className="text-sm font-semibold text-slate-900">{result.scenario_title}</h2>
          </div>

          {/* 3-Column Comparison: Baseline vs Stress vs PuLP Intervention */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">1. Current Baseline</div>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Critical Items</span>
                  <strong className="text-slate-900">{result.baseline.critical_items}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">High Risk Items</span>
                  <strong className="text-slate-900">{result.baseline.high_items}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Avg Coverage</span>
                  <strong className="text-slate-900">{result.baseline.avg_coverage_days}d</strong>
                </div>
              </div>
            </Card>

            <Card className="border-rose-200 bg-rose-50/30 p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-rose-700">2. Unmitigated Stress Impact</div>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-700">Critical Items</span>
                  <strong className="text-rose-700">
                    {result.stress_impact.critical_items} (+{result.stress_impact.additional_critical_risks})
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">High Risk Items</span>
                  <strong className="text-amber-700">{result.stress_impact.high_items}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">Avg Coverage</span>
                  <strong className="text-rose-700">{result.stress_impact.avg_coverage_days}d</strong>
                </div>
              </div>
            </Card>

            <Card className="border-teal-200 bg-teal-50/40 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-teal-800">3. PuLP LP Intervention</span>
                <Badge variant="Approved">{result.lp_intervention.solver_status}</Badge>
              </div>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-700">Units Redistributed</span>
                  <strong className="text-teal-800">{result.lp_intervention.units_redistributed}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">Critical Risks Mitigated</span>
                  <strong className="text-emerald-700">-{result.lp_intervention.critical_risks_mitigated}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">Est. Savings</span>
                  <strong className="text-emerald-700">₹{result.lp_intervention.estimated_savings.toLocaleString('en-IN')}</strong>
                </div>
              </div>
            </Card>
          </div>

          {/* Optimal Transfers */}
          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Optimal MILP Redistribution Plan ({result.lp_intervention.top_allocations.length} top routes)
              </h3>
            </div>
            <div className="space-y-2">
              {result.lp_intervention.top_allocations.map((a, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 font-medium text-slate-800">
                    <span>{a.source_code}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-teal-600" />
                    <span>{a.destination_code}</span>
                    <span className="text-slate-600">• {a.medicine_name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <strong>{a.quantity} {a.unit}</strong>
                    <span className="text-emerald-700">
                      {a.dest_days_before}d → {a.dest_days_after}d
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
