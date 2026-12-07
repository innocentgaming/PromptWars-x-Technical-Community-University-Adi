import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';
import type { AlertItem } from '../types';
import { Badge, Button, Card, PageHeader } from '../components/ui';

export function AlertsPage({
  onDataChange,
  refreshKey,
}: {
  onDataChange: () => void;
  refreshKey: number;
}) {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [severity, setSeverity] = useState('All');
  const [alertType, setAlertType] = useState('All');
  const [includeResolved, setIncludeResolved] = useState(false);

  const load = useCallback(() => {
    api.getAlerts({ severity, alertType, includeResolved }).then(setAlerts);
  }, [severity, alertType, includeResolved]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleResolve = async (id: number) => {
    await api.resolveAlert(id);
    load();
    onDataChange();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts & Notifications"
        subtitle="Real-time clinical supply chain alerts for stockouts, expired batches, and logistics"
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter alerts by severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            {['All', 'Critical', 'High', 'Medium', 'Low'].map((s) => (
              <option key={s} value={s}>
                Severity: {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter alerts by type"
            value={alertType}
            onChange={(e) => setAlertType(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            {['All', 'Stockout', 'Expiry', 'Redistribution', 'Procurement'].map((t) => (
              <option key={t} value={t}>
                Type: {t}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
            />
            Show resolved alerts
          </label>
        </div>
      </Card>

      <div className="space-y-3">
        {alerts.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500">
            <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
            No alerts match the current filter.
          </Card>
        ) : (
          alerts.map((al) => (
            <Card key={al.id} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Bell className="h-4 w-4 text-slate-500" />
                    <Badge variant={al.severity}>{al.severity}</Badge>
                    <Badge variant="neutral">{al.alert_type}</Badge>
                    {al.is_resolved && <Badge variant="Approved">Resolved</Badge>}
                    <span className="text-sm font-semibold text-slate-900">{al.title}</span>
                  </div>
                  <p className="text-xs text-slate-600">{al.message}</p>
                </div>
                {!al.is_resolved && (
                  <Button variant="outline" size="sm" onClick={() => handleResolve(al.id)}>
                    Mark Resolved
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
