import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Download, Edit3, Snowflake } from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { Facility, InventoryItem } from '../types';
import { Badge, Button, Card, Modal, PageHeader, SearchInput } from '../components/ui';

export function InventoryPage({
  facilities,
  onDataChange,
  refreshKey,
}: {
  facilities: Facility[];
  onDataChange: () => void;
  refreshKey: number;
}) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [facilityId, setFacilityId] = useState<number | null>(null);
  const [category, setCategory] = useState('All');
  const [risk, setRisk] = useState('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'days' | 'stock' | 'name'>('days');

  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [editStock, setEditStock] = useState(0);
  const [editSafety, setEditSafety] = useState(0);
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.getInventory({ facilityId, category, risk, search }).then(setItems);
  }, [facilityId, category, risk, search]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const categories = ['All', 'Analgesic', 'Antibiotic', 'Electrolyte', 'Antidiabetic', 'Cardiovascular', 'Endocrine', 'Respiratory', 'Supplement', 'Gastrointestinal', 'Maternal Care', 'Emergency'];

  const sorted = useMemo(() => {
    const copy = [...items];
    if (sortBy === 'days') {
      copy.sort((a, b) => (a.days_remaining ?? 999) - (b.days_remaining ?? 999));
    } else if (sortBy === 'stock') {
      copy.sort((a, b) => a.current_stock - b.current_stock);
    } else {
      copy.sort((a, b) => a.medicine_name.localeCompare(b.medicine_name));
    }
    return copy;
  }, [items, sortBy]);

  const openEdit = (item: InventoryItem) => {
    setEditing(item);
    setEditStock(item.current_stock);
    setEditSafety(item.safety_stock);
    setEditError(null);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditError(null);
    try {
      await api.updateInventory(editing.id, {
        current_stock: editStock,
        safety_stock: editSafety,
      });
      setEditing(null);
      load();
      onDataChange();
    } catch (err: unknown) {
      setEditError(getErrorMessage(err));
    }
  };

  const exportCsv = () => {
    const header = ['Facility Code', 'Facility Name', 'SKU', 'Medicine', 'Category', 'Current Stock', 'Safety Stock', 'Days Remaining', 'Risk Level'];
    const rows = sorted.map((r) => [
      r.facility_code,
      r.facility_name,
      r.medicine_sku,
      r.medicine_name,
      r.category,
      r.current_stock,
      r.safety_stock,
      r.days_remaining ?? '',
      r.risk_level ?? '',
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'medistock-inventory.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medicine Inventory"
        subtitle="Multi-facility stock levels, safety buffers, reorder points, and live coverage tracking"
        actions={
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search medicine, SKU, or facility..."
            className="w-full sm:w-64"
          />
          <select
            aria-label="Filter inventory by facility"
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
            aria-label="Filter inventory by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                Category: {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter inventory by risk level"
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSortBy(sortBy === 'days' ? 'stock' : sortBy === 'stock' ? 'name' : 'days')}
          >
            <ArrowUpDown className="h-3.5 w-3.5" /> Sort: {sortBy}
          </Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Multi-facility medicine inventory levels and coverage</caption>
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Safety / Reorder</th>
                <th className="px-4 py-3">Demand/Day</th>
                <th className="px-4 py-3">Coverage</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 font-medium text-slate-900">
                      {row.medicine_name}
                      {row.requires_cold_chain && <Snowflake className="h-3.5 w-3.5 text-sky-500" />}
                    </div>
                    <div className="text-xs text-slate-500">
                      {row.medicine_sku} • {row.category}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-800">{row.facility_name}</div>
                    <div className="text-xs text-slate-500">{row.storage_location}</div>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {row.current_stock} <span className="font-normal text-slate-500">{row.unit}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    Safety: {row.safety_stock} • ROP: {row.reorder_point}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.avg_daily_consumption.toFixed(1)}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {row.days_remaining !== null ? `${row.days_remaining}d` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={row.risk_level || 'Low'}>{row.risk_level || 'Low'}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => openEdit(row)}>
                      <Edit3 className="h-3.5 w-3.5" /> Adjust
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={`Adjust Inventory — ${editing?.medicine_name}`}
        subtitle={`${editing?.facility_name} (${editing?.medicine_sku})`}
        maxWidth="max-w-md"
      >
        {editError && <div role="alert" aria-live="assertive" className="mb-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{editError}</div>}
        <form onSubmit={saveEdit} className="space-y-4">
          <div>
            <label htmlFor="edit-current-stock" className="text-xs font-medium text-slate-700">Current Stock ({editing?.unit})</label>
            <input
              id="edit-current-stock"
              type="number"
              min={0}
              required
              value={editStock}
              onChange={(e) => setEditStock(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-safety-stock" className="text-xs font-medium text-slate-700">Safety Stock ({editing?.unit})</label>
            <input
              id="edit-safety-stock"
              type="number"
              min={0}
              required
              value={editSafety}
              onChange={(e) => setEditSafety(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="teal">
              Update & Recalculate Forecasts
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
