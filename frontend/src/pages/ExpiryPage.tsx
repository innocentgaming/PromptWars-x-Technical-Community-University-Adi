import { useCallback, useEffect, useState } from 'react';
import { AlertOctagon, Clock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import type { BatchExpiryItem, Facility } from '../types';
import { Badge, Button, Card, KpiCard, PageHeader, SearchInput } from '../components/ui';

export function ExpiryPage({
  facilities,
  onDataChange,
  refreshKey,
}: {
  facilities: Facility[];
  onDataChange: () => void;
  refreshKey: number;
}) {
  const [summary, setSummary] = useState<any>(null);
  const [items, setItems] = useState<BatchExpiryItem[]>([]);
  const [facilityId, setFacilityId] = useState<number | null>(null);
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.getExpiry({ facilityId, status, search }).then((res) => {
      setSummary(res.summary);
      setItems(res.items);
    });
  }, [facilityId, status, search]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleQuarantine = async (batchId: number) => {
    setError(null);
    try {
      await api.toggleQuarantine(batchId);
      load();
      onDataChange();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medicine Expiry & FEFO Intelligence"
        subtitle="Track batch shelf life (7d/30d/60d/expired), enforce First-Expiry-First-Out, and quarantine expired stock"
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</div>
      )}

      {summary && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard
            label="Already Expired"
            value={summary.expired_batches}
            subtext="Must be quarantined immediately"
            icon={AlertOctagon}
            tone="rose"
          />
          <KpiCard
            label="Expiring ≤ 7 Days"
            value={summary.expiring_7d_batches}
            subtext="Urgent FEFO / redistribution"
            icon={Clock}
            tone="amber"
          />
          <KpiCard
            label="Expiring ≤ 30 Days"
            value={summary.expiring_30d_batches}
            subtext="Adjust procurement & FEFO"
            icon={ShieldAlert}
            tone="blue"
          />
          <KpiCard
            label="Potential Wastage"
            value={`${summary.potential_wastage_units} units`}
            subtext={`$${summary.potential_wastage_value.toLocaleString()} value at risk`}
            icon={ShieldCheck}
            tone="teal"
          />
        </div>
      )}

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search batch number, medicine, or facility..."
            className="w-full sm:w-64"
          />
          <select
            aria-label="Filter expiry by facility"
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
            aria-label="Filter expiry by window"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            {['All', 'Expired', 'Within 7 Days', 'Within 30 Days', 'Within 60 Days', 'Healthy'].map((s) => (
              <option key={s} value={s}>
                Window: {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Batch-level medicine expiry status and FEFO actions</caption>
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Batch & Medicine</th>
                <th className="px-4 py-3">Facility / Location</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">At-Risk Qty</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">FEFO Recommendation</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((b) => (
                <tr key={b.id} className={b.is_quarantined ? 'bg-rose-50/30' : 'hover:bg-slate-50/70'}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{b.medicine_name}</div>
                    <div className="text-xs text-slate-500">
                      Batch: <span className="font-mono">{b.batch_number}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-800">{b.facility_name}</div>
                    <div className="text-xs text-slate-500">{b.storage_location}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{b.expiry_date}</div>
                    <div className="text-xs text-slate-500">
                      {b.days_to_expiry < 0 ? `${Math.abs(b.days_to_expiry)}d ago` : `In ${b.days_to_expiry}d`}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{b.quantity}</td>
                  <td className="px-4 py-3 font-semibold text-rose-700">{b.at_risk_quantity}</td>
                  <td className="px-4 py-3">
                    <Badge variant={b.expiry_status}>{b.expiry_status}</Badge>
                    {b.is_quarantined && <Badge variant="Expired" className="ml-1">Quarantined</Badge>}
                  </td>
                  <td className="px-4 py-3 max-w-xs text-xs text-slate-600">{b.recommended_action}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant={b.is_quarantined ? 'outline' : b.days_to_expiry < 0 ? 'danger' : 'secondary'}
                      size="sm"
                      onClick={() => handleQuarantine(b.id)}
                    >
                      {b.is_quarantined ? 'Release' : 'Quarantine'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
