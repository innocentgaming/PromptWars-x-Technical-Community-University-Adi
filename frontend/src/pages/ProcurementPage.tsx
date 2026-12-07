import { useCallback, useEffect, useState } from 'react';
import { ShoppingCart, ShieldCheck } from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { Facility, ProcurementRecommendation, PurchaseOrder } from '../types';
import { Badge, Button, Card, PageHeader } from '../components/ui';

export function ProcurementPage({
  facilities,
  onDataChange,
  refreshKey,
}: {
  facilities: Facility[];
  onDataChange: () => void;
  refreshKey: number;
}) {
  const [recs, setRecs] = useState<ProcurementRecommendation[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [facilityId, setFacilityId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(() => {
    api.getProcurementRecs(facilityId).then(setRecs);
    api.getPurchaseOrders().then(setOrders);
  }, [facilityId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleCreatePO = async (rec: ProcurementRecommendation) => {
    const key = `${rec.facility_id}-${rec.medicine_id}`;
    setBusyKey(key);
    setError(null);
    try {
      await api.createPurchaseOrder({
        facility_id: rec.facility_id,
        medicine_id: rec.medicine_id,
        quantity: rec.recommended_purchase_qty,
        priority: rec.priority,
        notes: `AI-recommended procurement (avoided ${rec.avoided_double_order_units} double-order units)`,
      });
      load();
      onDataChange();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intelligent Procurement Planning"
        subtitle="Lead-time-aware purchase recommendations that automatically deduct pending redistributions to prevent double-ordering"
        actions={
          <select
            aria-label="Filter procurement by facility"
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

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</div>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Recommended Purchase Orders ({recs.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">AI-recommended purchase orders avoiding double-ordering</caption>
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Medicine & Facility</th>
                <th className="px-4 py-3">Supplier / Lead Time</th>
                <th className="px-4 py-3">Stock / Redist.</th>
                <th className="px-4 py-3">Recommended Qty</th>
                <th className="px-4 py-3">Reorder By</th>
                <th className="px-4 py-3">Est. Cost</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recs.map((r) => {
                const key = `${r.facility_id}-${r.medicine_id}`;
                return (
                  <tr key={key} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{r.medicine_name}</div>
                      <div className="text-xs text-slate-500">{r.facility_name}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-800">{r.supplier_name}</div>
                      <div className="text-slate-500">{r.supplier_lead_time_days} days lead time</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>Stock: {r.current_stock} ({r.predicted_days_remaining}d)</div>
                      {r.avoided_double_order_units > 0 && (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-teal-700 font-medium">
                          <ShieldCheck className="h-3 w-3" /> -{r.avoided_double_order_units} via redistribution
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{r.recommended_purchase_qty}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">{r.suggested_reorder_date}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">${r.estimated_cost.toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={r.priority}>{r.priority}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="teal"
                        size="sm"
                        disabled={busyKey === key}
                        onClick={() => handleCreatePO(r)}
                      >
                        <ShoppingCart className="h-3.5 w-3.5" /> Issue PO
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Active Purchase Orders ({orders.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">AI-recommended purchase orders avoiding double-ordering</caption>
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">PO Number</th>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Cost</th>
                <th className="px-4 py-3">Expected Delivery</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((po) => (
                <tr key={po.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{po.po_number}</td>
                  <td className="px-4 py-3 text-xs">{po.facility_name}</td>
                  <td className="px-4 py-3 font-medium">{po.medicine_name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{po.supplier_name}</td>
                  <td className="px-4 py-3 font-semibold">{po.quantity}</td>
                  <td className="px-4 py-3">${po.estimated_cost.toFixed(2)}</td>
                  <td className="px-4 py-3 text-xs">{po.expected_delivery_date}</td>
                  <td className="px-4 py-3">
                    <Badge variant={po.status}>{po.status}</Badge>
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
