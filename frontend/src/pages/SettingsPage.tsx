import { useEffect, useState } from 'react';
import { RotateCcw, Save, Shield, UserCheck } from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { Facility, Role, SettingsData, UserContext } from '../types';
import { Badge, Button, Card, PageHeader } from '../components/ui';

export function SettingsPage({
  userContext,
  onUserChange,
  onDataChange,
}: {
  userContext: UserContext;
  onUserChange: (u: UserContext) => void;
  facilities?: Facility[];
  onDataChange: () => void;
}) {
  const [data, setData] = useState<SettingsData | null>(null);
  const [thresholds, setThresholds] = useState({
    critical_days_threshold: 7,
    high_days_threshold: 14,
    medium_days_threshold: 30,
    min_shelf_life_after_transit_days: 14,
  });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    api.getSettings().then((res) => {
      setData(res);
      setThresholds(res.thresholds);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await api.updateThresholds(thresholds);
      setMessage('Forecasting thresholds updated and ML forecasts recalculated.');
      load();
      onDataChange();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    }
  };

  const handleResetDemo = async () => {
    setMessage(null);
    setError(null);
    try {
      await api.resetSimulation();
      setMessage('Simulated dataset reset to initial baseline.');
      load();
      onDataChange();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    }
  };

  const switchRole = async (role: Role) => {
    setError(null);
    setMessage(null);
    const username = role === 'Admin' ? 'admin' : role === 'FacilityManager' ? 'clinic_mgr' : 'auditor';
    try {
      const res = await api.login(username, 'MediStock@2026!');
      onUserChange({
        username: res.user.full_name,
        role: res.user.role,
        facilityId: res.user.facility_id,
      });
      setMessage(`Authenticated as ${res.user.full_name} (${res.user.role}) via signed JWT.`);
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Settings, RBAC & Audit Ledger"
        subtitle="Configure forecasting thresholds, test role-based access control, and inspect immutable audit logs"
      />

      {message && (
        <div role="status" aria-live="polite" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div role="alert" aria-live="assertive" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* RBAC Role Switcher */}
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-teal-600" />
            <h2 className="text-sm font-semibold text-slate-900">Active RBAC Persona (Demo Switcher)</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Test role-based permissions: Admin (full control), FacilityManager (scoped to FAC-02), Viewer (read-only).
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {(['Admin', 'FacilityManager', 'Viewer'] as Role[]).map((r) => (
              <button
                key={r}
                onClick={() => switchRole(r)}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  userContext.role === r
                    ? 'border-teal-600 bg-teal-50/80 text-teal-900'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold">{r}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {r === 'Admin' ? 'All facilities' : r === 'FacilityManager' ? 'FAC-02 only' : 'Read-only'}
                </div>
              </button>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <Button variant="outline" size="sm" onClick={handleResetDemo}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Simulated Dataset
            </Button>
          </div>
        </Card>

        {/* Thresholds */}
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">Risk & Shelf-Life Thresholds</h2>
          </div>
          <form onSubmit={handleSaveThresholds} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="thresh-critical" className="text-xs font-medium text-slate-700">Critical Threshold (Days)</label>
              <input
                id="thresh-critical"
                type="number"
                value={thresholds.critical_days_threshold}
                onChange={(e) =>
                  setThresholds({ ...thresholds, critical_days_threshold: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="thresh-high" className="text-xs font-medium text-slate-700">High Risk Threshold (Days)</label>
              <input
                id="thresh-high"
                type="number"
                value={thresholds.high_days_threshold}
                onChange={(e) => setThresholds({ ...thresholds, high_days_threshold: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="thresh-medium" className="text-xs font-medium text-slate-700">Medium Risk Threshold (Days)</label>
              <input
                id="thresh-medium"
                type="number"
                value={thresholds.medium_days_threshold}
                onChange={(e) =>
                  setThresholds({ ...thresholds, medium_days_threshold: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="thresh-shelf" className="text-xs font-medium text-slate-700">Min Shelf Life Post-Transit (Days)</label>
              <input
                id="thresh-shelf"
                type="number"
                value={thresholds.min_shelf_life_after_transit_days}
                onChange={(e) =>
                  setThresholds({ ...thresholds, min_shelf_life_after_transit_days: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end pt-1">
              <Button type="submit" variant="teal" size="sm">
                <Save className="h-3.5 w-3.5" /> Save Thresholds
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* Audit Logs */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">System Audit Trail</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.audit_logs?.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-800">
                    {log.actor} <Badge variant="neutral">{log.actor_role}</Badge>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-teal-700">{log.action}</td>
                  <td className="px-4 py-2.5 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
