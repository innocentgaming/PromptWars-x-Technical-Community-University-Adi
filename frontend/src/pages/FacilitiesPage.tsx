import { useCallback, useEffect, useState } from 'react';
import { Building2, MapPin, Plus, Snowflake, Thermometer } from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { Facility } from '../types';
import { Badge, Button, Card, Modal, PageHeader, SearchInput } from '../components/ui';

export function FacilitiesPage({ onDataChange }: { onDataChange: () => void }) {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    code: '',
    name: '',
    facility_type: 'Urban Community Clinic',
    region: 'Metro Central',
    address: '',
    latitude: 37.75,
    longitude: -122.4,
    has_cold_chain: true,
    storage_capacity_units: 30000,
    contact_name: '',
    contact_email: '',
  });

  const load = useCallback(() => {
    api.getFacilities(search, region).then(setFacilities);
  }, [search, region]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createFacility(form);
      setModalOpen(false);
      load();
      onDataChange();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    }
  };

  const regions = ['All', 'Metro Central', 'Metro East', 'North Valley', 'South Bay', 'West Coast'];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Healthcare Facilities Network"
        subtitle="Manage connected hospitals, clinics, cold-chain capabilities, and regional storage capacity"
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Facility
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search facility name, code, or type..."
          className="w-full sm:w-72"
        />
        <select
          aria-label="Filter facilities by region"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          {regions.map((r) => (
            <option key={r} value={r}>
              Region: {r}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {facilities.map((f) => (
          <Card key={f.id} className="p-5 transition-shadow hover:shadow-md">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Building2 className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-teal-700">{f.code}</span>
                    <Badge variant={f.status}>{f.status}</Badge>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{f.name}</h3>
                </div>
              </div>
              {f.has_cold_chain ? (
                <Badge variant="blue">
                  <Snowflake className="h-3 w-3" /> Cold Chain
                </Badge>
              ) : (
                <Badge variant="neutral">
                  <Thermometer className="h-3 w-3" /> Ambient
                </Badge>
              )}
            </div>

            <p className="mt-2.5 text-xs text-slate-500">{f.facility_type}</p>
            <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              <span>{f.region} — {f.address}</span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
              <div>
                <div className="text-[11px] text-slate-500">Total Units</div>
                <div className="text-sm font-semibold text-slate-900">{f.total_units.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Critical Risks</div>
                <div className={`text-sm font-semibold ${f.critical_count > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {f.critical_count}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Near Expiry</div>
                <div className={`text-sm font-semibold ${f.near_expiry_count > 0 ? 'text-amber-600' : 'text-slate-700'}`}>
                  {f.near_expiry_count}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>{f.contact_name}</span>
              <span>Cap: {f.storage_capacity_units.toLocaleString()}</span>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register Healthcare Facility"
        subtitle="Add a new hospital or clinic to the MediStock AI network (Admin only)"
      >
        {error && <div className="mb-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{error}</div>}
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-slate-700">Facility Code</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="FAC-06"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700">Facility Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Valley Hope Clinic"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700">Type</label>
            <input
              required
              value={form.facility_type}
              onChange={(e) => setForm({ ...form, facility_type: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700">Region</label>
            <input
              required
              value={form.region}
              onChange={(e) => setForm({ ...form, region: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-slate-700">Address</label>
            <input
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="123 Health Blvd"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700">Contact Name</label>
            <input
              required
              value={form.contact_name}
              onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700">Contact Email</label>
            <input
              required
              type="email"
              value={form.contact_email}
              onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center gap-2 pt-2 sm:col-span-2">
            <input
              id="cold-chain"
              type="checkbox"
              checked={form.has_cold_chain}
              onChange={(e) => setForm({ ...form, has_cold_chain: e.target.checked })}
            />
            <label htmlFor="cold-chain" className="text-sm text-slate-700">
              Facility has certified Cold-Chain (2–8°C) storage
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="teal">
              Save Facility
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
