import { useEffect, useState } from 'react';
import { ArrowRight, Network } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, getErrorMessage } from '../api/client';
import type { Facility, ReportsAnalyticsData } from '../types';
import { Badge, Button, Card, PageHeader } from '../components/ui';

export function ReportsPage({
  facilities,
  refreshKey,
}: {
  facilities: Facility[];
  refreshKey: number;
}) {
  const [facilityId, setFacilityId] = useState<number | null>(null);
  const [data, setData] = useState<ReportsAnalyticsData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .getReports(facilityId)
      .then((res) => {
        if (active) {
          setLoadError(null);
          setData(res);
        }
      })
      .catch((err: unknown) => {
        if (active) setLoadError(getErrorMessage(err, 'Unable to load analytics.'));
      });
    return () => {
      active = false;
    };
  }, [facilityId, refreshKey, retryTick]);

  if (loadError && !data) {
    return (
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
    );
  }

  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading analytics...</div>;
  }

  // Group heatmap by medicine_sku
  const meds = Array.from(new Set(data.heatmap.map((h) => h.medicine_name)));
  const facs = Array.from(new Set(data.heatmap.map((h) => h.facility_code)));
  const cellMap = new Map<string, ReportsAnalyticsData['heatmap'][number]>();
  data.heatmap.forEach((h) => cellMap.set(`${h.medicine_name}|${h.facility_code}`, h));

  const getHeatColor = (lvl: string) => {
    if (lvl === 'Critical') return 'bg-rose-700 text-white';
    if (lvl === 'High') return 'bg-amber-400 text-slate-900';
    if (lvl === 'Medium') return 'bg-sky-200 text-slate-900';
    return 'bg-emerald-100 text-emerald-900';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Supply Chain Analytics"
        subtitle="Stockout risk heatmap, category procurement spend, and inter-facility redistribution network"
        actions={
          <select
            aria-label="Filter reports by facility"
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
        }
      />

      {/* Procurement Cost Analysis */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Procurement Cost Analysis by Category</h2>
          <p className="mb-4 text-xs text-slate-500">
            Estimated spend for recommended orders (Active PO Spend: ₹{data.total_active_po_spend.toLocaleString('en-IN')})
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.procurement_by_category}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="₹" />
                <Tooltip
                  contentStyle={{ borderRadius: 10, borderColor: '#e2e8f0', fontSize: 12 }}
                  itemStyle={{ color: '#0f172a' }}
                  labelStyle={{ color: '#0f172a' }}
                />
                <Bar dataKey="estimated_cost" name="Est. Cost (₹)" fill="#0f172a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Redistribution Network Visualization */}
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <Network className="h-4 w-4 text-teal-600" />
            <h2 className="text-sm font-semibold text-slate-900">Redistribution Network Flows</h2>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-label="Redistribution network flows list"
            className="max-h-64 space-y-2.5 overflow-y-auto pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            {data.network_links.slice(0, 12).map((link) => (
              <div
                key={link.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 font-medium text-slate-800">
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[11px]">{link.source_code}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-teal-600" />
                  <span className="rounded bg-teal-100 px-1.5 py-0.5 font-mono text-[11px] text-teal-800">
                    {link.dest_code}
                  </span>
                  <span className="truncate max-w-[140px]">{link.medicine_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{link.quantity}u</span>
                  <Badge variant={link.status}>{link.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Stockout Risk Heatmap */}
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Stockout Risk Heatmap (Facility × Essential Medicine)</h2>
        <p className="mb-4 text-xs text-slate-500">Cell values show heuristic risk score (0–100) and days remaining</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Facility by medicine stockout risk heatmap</caption>
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Medicine</th>
                {facs.map((fc) => (
                  <th key={fc} className="px-2 py-2 text-center font-semibold">
                    {fc}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {meds.map((medName) => (
                <tr key={medName}>
                  <td className="py-2 pr-3 font-medium text-slate-800">{medName}</td>
                  {facs.map((fc) => {
                    const cell = cellMap.get(`${medName}|${fc}`);
                    if (!cell) {
                      return (
                        <td key={fc} className="px-1.5 py-1.5 text-center text-slate-300">
                          —
                        </td>
                      );
                    }
                    return (
                      <td key={fc} className="px-1.5 py-1.5 text-center">
                        <div className={`rounded-md px-2 py-1 font-medium ${getHeatColor(cell.risk_level)}`}>
                          {Math.round(cell.risk_score)} ({cell.days_remaining >= 999 ? '∞' : `${cell.days_remaining}d`})
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
