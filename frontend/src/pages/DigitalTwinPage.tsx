import { useEffect, useState } from 'react';
import { Activity, ArrowRight, Network, Snowflake, Truck } from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { DigitalTwinData } from '../types';
import { Badge, Button, Card, PageHeader } from '../components/ui';

export function DigitalTwinPage({ refreshKey }: { refreshKey: number }) {
  const [twin, setTwin] = useState<DigitalTwinData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .getDigitalTwin()
      .then((res) => {
        if (active) {
          setLoadError(null);
          setTwin(res);
        }
      })
      .catch((err: unknown) => {
        if (active) setLoadError(getErrorMessage(err, 'Unable to load Digital Twin.'));
      });
    return () => {
      active = false;
    };
  }, [refreshKey, retryTick]);

  if (loadError && !twin) {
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

  if (!twin) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading Healthcare Digital Twin...</div>;
  }

  // Normalize lat/lon to SVG 0..760 x 0..280 coordinates
  const lats = twin.nodes.map((n) => n.latitude);
  const lons = twin.nodes.map((n) => n.longitude);
  const minLat = Math.min(...lats) - 0.1;
  const maxLat = Math.max(...lats) + 0.1;
  const minLon = Math.min(...lons) - 0.1;
  const maxLon = Math.max(...lons) + 0.1;

  const project = (lat: number, lon: number) => {
    const x = 70 + ((lon - minLon) / Math.max(0.01, maxLon - minLon)) * 620;
    const y = 240 - ((lat - minLat) / Math.max(0.01, maxLat - minLat)) * 190;
    return { x, y };
  };

  const posMap = new Map<number, { x: number; y: number }>();
  twin.nodes.forEach((n) => posMap.set(n.id, project(n.latitude, n.longitude)));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Healthcare Supply Network Digital Twin"
        subtitle="Live virtual topology of facilities, consumption rates, incoming supplies, expiry risks, and transfer corridors"
      />

      {/* Interactive Network Topology Canvas */}
      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-teal-600" />
            <h2 className="text-sm font-semibold text-slate-900">Live Supply Network Topology</h2>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-600">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Critical</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Warning</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Healthy</span>
            <span className="flex items-center gap-1"><span className="h-0.5 w-4 bg-teal-500 inline-block" /> Pending Transfer</span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-100 bg-slate-50/70 p-2">
          <svg
            viewBox="0 0 760 290"
            className="ms-interactive-canvas h-72 w-full min-w-[600px]"
            role="img"
            aria-label={`Healthcare Supply Network Topology with ${twin.nodes.length} facilities and ${twin.connections.length} transfer corridors`}
          >
            <title>Healthcare Supply Network Topology</title>
            {/* Transfer Edges */}
            {twin.connections
              .filter((c) => c.status !== 'Rejected')
              .slice(0, 14)
              .map((c) => {
                const p1 = posMap.get(c.from_id);
                const p2 = posMap.get(c.to_id);
                if (!p1 || !p2) return null;
                const isApproved = c.status === 'Approved';
                return (
                  <g key={c.id}>
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={isApproved ? '#10b981' : '#0d9488'}
                      strokeWidth={isApproved ? 2.5 : 1.5}
                      strokeDasharray={isApproved ? undefined : '5 4'}
                      opacity={0.7}
                    />
                  </g>
                );
              })}

            {/* Facility Nodes */}
            {twin.nodes.map((n) => {
              const p = posMap.get(n.id)!;
              const ringColor =
                n.status === 'Critical' ? '#e11d48' : n.status === 'Warning' ? '#f59e0b' : '#10b981';
              return (
                <g key={n.id} transform={`translate(${p.x}, ${p.y})`}>
                  <circle r={20} fill="#ffffff" stroke={ringColor} strokeWidth={3.5} />
                  <text textAnchor="middle" dy="4" fontSize="10" fontWeight="700" fill="#0f172a">
                    {n.code}
                  </text>
                  <text textAnchor="middle" y={34} fontSize="10" fontWeight="600" fill="#334155">
                    {n.name}
                  </text>
                  <text textAnchor="middle" y={46} fontSize="9" fill="#64748b">
                    {n.total_stock}u • {n.daily_consumption_rate}/d
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </Card>

      {/* Facility Twin Nodes */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {twin.nodes.map((n) => (
          <Card key={n.id} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-teal-700">{n.code}</span>
                  <Badge variant={n.status === 'Warning' ? 'High' : n.status}>{n.status}</Badge>
                  {n.has_cold_chain && <Snowflake className="h-3.5 w-3.5 text-sky-500" />}
                </div>
                <h3 className="mt-0.5 text-sm font-semibold text-slate-900">{n.name}</h3>
                <p className="text-xs text-slate-500">{n.region} • {n.facility_type}</p>
              </div>
              <span className="text-xs font-medium text-slate-500">{n.utilization_pct}% cap</span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center text-xs">
              <div>
                <div className="text-[11px] text-slate-500">Inventory</div>
                <div className="font-semibold text-slate-900">{n.total_stock}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Burn Rate</div>
                <div className="font-semibold text-slate-900">{n.daily_consumption_rate}/d</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Incoming</div>
                <div className="font-semibold text-blue-600">+{n.incoming_supplies_units}</div>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-1"><Activity className="h-3.5 w-3.5 text-amber-500" /> Expiry Risk Batches</span>
                <strong>{n.expiry_risk_batches}</strong>
              </div>
              {n.shortage_points.length > 0 ? (
                <div className="rounded-lg bg-rose-50/70 p-2.5">
                  <div className="text-[11px] font-semibold text-rose-800">Predicted Shortage Points:</div>
                  <ul className="mt-1 space-y-0.5 text-[11px] text-rose-700">
                    {n.shortage_points.map((sp, idx) => (
                      <li key={idx} className="flex justify-between">
                        <span>{sp.medicine_name}</span>
                        <strong>{sp.days_remaining}d ({sp.risk_level})</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="rounded-lg bg-emerald-50/70 p-2 text-[11px] text-emerald-800">
                  No critical or high-risk shortage points detected.
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>

      {/* Active Transfer Corridors */}
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Truck className="h-4 w-4 text-teal-600" />
          <h2 className="text-sm font-semibold text-slate-900">Network Transfer Corridors ({twin.connections.length})</h2>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {twin.connections.slice(0, 9).map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
              <div>
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <span>{c.from_code}</span>
                  <ArrowRight className="h-3 w-3 text-teal-600" />
                  <span>{c.to_code}</span>
                </div>
                <div className="text-[11px] text-slate-500">{c.medicine_name} • {c.quantity}u • {c.transit_hours}h</div>
              </div>
              <Badge variant={c.status}>{c.status}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
