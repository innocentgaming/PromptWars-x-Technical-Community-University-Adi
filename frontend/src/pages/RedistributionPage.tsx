import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Check, Cpu, Eye, RefreshCw, ShieldCheck, Truck, X } from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { LpOptimizerResponse, RedistributionProposal, TransferLogItem } from '../types';
import { Badge, Button, Card, Modal, PageHeader } from '../components/ui';

export function RedistributionPage({
  onDataChange,
  refreshKey,
}: {
  onDataChange: () => void;
  refreshKey: number;
}) {
  const [proposals, setProposals] = useState<RedistributionProposal[]>([]);
  const [transfers, setTransfers] = useState<TransferLogItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [selected, setSelected] = useState<RedistributionProposal | null>(null);
  const [milpResult, setMilpResult] = useState<LpOptimizerResponse | null>(null);
  const [solvingMilp, setSolvingMilp] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.getProposals(statusFilter).then(setProposals);
    api.getTransfers().then(setTransfers);
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleGenerate = async () => {
    setError(null);
    try {
      await api.generateProposals();
      load();
      onDataChange();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    }
  };

  const handleRunMilp = async () => {
    setSolvingMilp(true);
    setError(null);
    try {
      const res = await api.runLpOptimizer();
      setMilpResult(res);
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setSolvingMilp(false);
    }
  };

  const handleApprove = async (id: number) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await api.approveProposal(id);
      if (selected?.id === id) setSelected(updated);
      load();
      onDataChange();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: number) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await api.rejectProposal(id, 'Rejected by administrator');
      if (selected?.id === id) setSelected(updated);
      load();
      onDataChange();
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Resource Redistribution Engine"
        subtitle="AI-matched surplus-to-shortage transfers enforcing safety stock, FEFO expiry, cold-chain, and transit constraints"
        actions={
          <>
            <Button variant="outline" onClick={handleRunMilp} disabled={solvingMilp}>
              <Cpu className="h-4 w-4 text-teal-600" /> {solvingMilp ? 'Solving MILP...' : 'Run MILP Optimizer'}
            </Button>
            <Button variant="teal" onClick={handleGenerate}>
              <RefreshCw className="h-4 w-4" /> Scan & Generate Proposals
            </Button>
          </>
        }
      />

      {milpResult && (
        <Card className="border-teal-200 bg-teal-50/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                {milpResult.solver} — Global Network Optimal Solution
              </h2>
              <Badge variant="Approved">{milpResult.solver_status}</Badge>
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-slate-700">
              <span>Units Redistributed: <strong>{milpResult.total_units_redistributed}</strong></span>
              <span>Shortage Coverage: <strong>{milpResult.shortage_coverage_pct}%</strong></span>
              <span>Transport Cost: <strong>₹{milpResult.total_transfer_cost}</strong></span>
              <span>Est. Savings: <strong className="text-emerald-700">₹{milpResult.total_estimated_savings}</strong></span>
            </div>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {milpResult.allocations?.slice(0, 6).map((a, idx) => (
              <div key={idx} className="rounded-lg border border-teal-200/70 bg-white px-3 py-2 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-900">
                  <span>{a.source_code} → {a.destination_code}</span>
                  <span className="text-teal-700">{a.quantity} {a.unit}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {a.medicine_name} • {a.dest_days_before}d → {a.dest_days_after}d
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {['All', 'Pending', 'Approved', 'Rejected'].map((st) => (
          <Button
            key={st}
            variant={statusFilter === st ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter(st)}
          >
            {st}
          </Button>
        ))}
      </div>

      <div className="grid gap-4">
        {proposals.map((p) => (
          <Card key={p.id} className="p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-teal-700">{p.proposal_code}</span>
                  <Badge variant={p.approval_status}>{p.approval_status}</Badge>
                  <Badge variant="blue">Est. Savings: ₹{p.estimated_savings.toFixed(2)}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                  <span>{p.source_facility_name}</span>
                  <ArrowRight className="h-4 w-4 text-teal-600" />
                  <span>{p.destination_facility_name}</span>
                </div>
                <p className="text-xs text-slate-600">
                  <strong>{p.medicine_name}</strong> ({p.medicine_sku}) • Batch{' '}
                  <span className="font-mono">{p.batch_number}</span> (Exp: {p.batch_expiry_date || 'N/A'}) •{' '}
                  <strong>{p.quantity} units</strong> • {p.distance_km} km ({p.estimated_transit_hours}h transit)
                </p>
                <p className="text-xs text-slate-500">{p.risk_reduction_summary}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setSelected(p)}>
                  <Eye className="h-3.5 w-3.5" /> View Details
                </Button>
                {p.approval_status === 'Pending' && (
                  <>
                    <Button
                      variant="teal"
                      size="sm"
                      disabled={busyId === p.id}
                      onClick={() => handleApprove(p.id)}
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busyId === p.id}
                      onClick={() => handleReject(p.id)}
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Executed Transfers Log */}
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Truck className="h-4 w-4 text-teal-600" />
          <h2 className="text-sm font-semibold text-slate-900">Completed Transfer Ledger ({transfers.length})</h2>
        </div>
        {transfers.length === 0 ? (
          <p className="text-xs text-slate-500">No transfers executed yet. Approve a proposal above to execute an atomic transfer.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-4">Route</th>
                  <th className="py-2 pr-4">Medicine</th>
                  <th className="py-2 pr-4">Batch</th>
                  <th className="py-2 pr-4">Qty</th>
                  <th className="py-2 pr-4">Approved By</th>
                  <th className="py-2">Executed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 pr-4 font-medium text-slate-800">
                      {t.source_facility_name} → {t.destination_facility_name}
                    </td>
                    <td className="py-2 pr-4">{t.medicine_name}</td>
                    <td className="py-2 pr-4 font-mono">{t.batch_number}</td>
                    <td className="py-2 pr-4 font-semibold">{t.quantity}</td>
                    <td className="py-2 pr-4">{t.executed_by}</td>
                    <td className="py-2 text-slate-500">{new Date(t.executed_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Details Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={`Proposal ${selected?.proposal_code}`}
        subtitle={`${selected?.medicine_name} • ${selected?.quantity} units`}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-teal-600" /> AI Reasoning & Safety Validation
              </div>
              <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">{selected.reason}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">SOURCE: {selected.source_facility_name}</div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span>Before Transfer:</span>
                  <strong>{selected.source_before_stock} units</strong>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-emerald-700">
                  <span>After Transfer:</span>
                  <strong>{selected.source_after_stock} units</strong>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">DESTINATION: {selected.destination_facility_name}</div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span>Before Transfer:</span>
                  <strong>{selected.dest_before_stock} units</strong>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-teal-700">
                  <span>After Transfer:</span>
                  <strong>{selected.dest_after_stock} units</strong>
                </div>
              </div>
            </div>

            {selected.approval_status === 'Pending' && (
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="danger" onClick={() => handleReject(selected.id)}>
                  Reject Proposal
                </Button>
                <Button variant="teal" onClick={() => handleApprove(selected.id)}>
                  Approve & Execute Transfer
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
