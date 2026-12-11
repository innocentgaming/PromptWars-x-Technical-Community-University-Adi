import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Play,
  RotateCcw,
  ShieldCheck,
  Truck,
  AlertTriangle,
} from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { SimulationExecuteResponse, SimulationState } from '../types';
import { Badge, Button, Card, Modal } from './ui';

const STEPS = [
  { num: 1, title: 'Detect Low Stock at Facility A', desc: 'District Community Clinic holds critical inventory.' },
  { num: 2, title: 'Forecasting Engine Risk Alert', desc: 'ML time-series predicts imminent stockout.' },
  { num: 3, title: 'Scan Regional Facilities', desc: 'Evaluate all connected hospitals & clinics.' },
  { num: 4, title: 'Identify Donor Surplus (Facility B)', desc: 'Metro General Hospital holds excess stock.' },
  { num: 5, title: 'Safety & Cold-Chain Verification', desc: 'Validate safety stock, FEFO expiry, & transit.' },
  { num: 6, title: 'Generate Transfer Proposal', desc: 'Compute optimal quantity & risk reduction.' },
  { num: 7, title: 'Administrator Approval', desc: 'Human-in-the-loop authorization.' },
  { num: 8, title: 'Atomic Inventory Update', desc: 'Database transaction updates both facilities.' },
  { num: 9, title: 'Recalculate Risk & Impact', desc: 'Before-and-after stockout risk comparison.' },
];

export function LiveSimulationModal({
  open,
  onClose,
  onCompleted,
}: {
  open: boolean;
  onClose: () => void;
  onCompleted: () => void;
}) {
  const [step, setStep] = useState(1);
  const [state, setState] = useState<SimulationState | null>(null);
  const [result, setResult] = useState<SimulationExecuteResponse | null>(null);
  const [fetching, setFetching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadState = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const data = await api.getSimulationState();
      if (!mountedRef.current) return;
      setState(data);
      if (data?.proposal?.approval_status === 'Approved') {
        setStep(9);
      } else {
        setStep(1);
        setResult(null);
      }
    } catch (e: unknown) {
      if (mountedRef.current) {
        setError(getErrorMessage(e, 'Unable to load simulation state.'));
      }
    } finally {
      if (mountedRef.current) {
        setFetching(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    api
      .getSimulationState()
      .then((data) => {
        if (!active || !mountedRef.current) return;
        setError(null);
        setState(data);
        if (data?.proposal?.approval_status === 'Approved') {
          setStep(9);
        } else {
          setStep(1);
          setResult(null);
        }
      })
      .catch((e: unknown) => {
        if (active && mountedRef.current) {
          setError(getErrorMessage(e, 'Unable to load simulation state.'));
        }
      })
      .finally(() => {
        if (active && mountedRef.current) setFetching(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const handleApproveTransfer = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.executeSimulationTransfer();
      if (!mountedRef.current) return;
      setResult(res);
      setState(res.after);
      setStep(9);
      onCompleted();
    } catch (e: unknown) {
      if (mountedRef.current) setError(getErrorMessage(e, 'Failed to execute simulation transfer.'));
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleReset = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const fresh = await api.resetSimulation();
      if (!mountedRef.current) return;
      setState(fresh);
      setResult(null);
      setStep(1);
      onCompleted();
    } catch (e: unknown) {
      if (mountedRef.current) setError(getErrorMessage(e, 'Failed to reset simulation.'));
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const facA = state?.facility_a;
  const facB = state?.facility_b;
  const med = state?.medicine;
  const log = state?.logistics;
  const prop = state?.proposal;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Interactive Live Simulation — Last-Mile Shortage Prevention"
      subtitle="9-step repeatable workflow backed by real backend ML forecasting and database transactions (Simulated Data)"
      maxWidth="max-w-4xl"
    >
      {error && (
        <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </div>
      )}

      {fetching && !state ? (
        <div role="status" aria-live="polite" className="py-12 text-center text-sm text-slate-600">
          Loading simulation state...
        </div>
      ) : !state || !facA || !facB ? (
        <div className="space-y-4 py-8 text-center">
          <p className="text-sm text-slate-700">
            {error
              ? 'The live simulation service could not be reached right now.'
              : 'Simulation scenario data is not ready yet.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            <Button variant="teal" size="sm" onClick={loadState} disabled={fetching}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
            </Button>
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Stepper Progress */}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-9">
            {STEPS.map((s) => {
              const active = s.num === step;
              const done = s.num < step || (step === 9 && s.num === 9 && prop?.approval_status === 'Approved');
              return (
                <button
                  key={s.num}
                  onClick={() => setStep(s.num)}
                  className={`flex flex-col items-center rounded-lg border p-2 text-center transition-colors cursor-pointer ${
                    active
                      ? 'border-teal-600 bg-teal-50 text-teal-900'
                      : done
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <span className="text-[11px] font-semibold">Step {s.num}</span>
                </button>
              );
            })}
          </div>

          {/* Active Step Detail */}
          <Card className="border-teal-200/80 bg-slate-50/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Badge variant="teal">Step {step} of 9</Badge>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900">{STEPS[step - 1].title}</h3>
                <p className="text-xs text-slate-500">{STEPS[step - 1].desc}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleReset} disabled={loading}>
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Simulation
                </Button>
                {step < 7 && (
                  <Button variant="teal" size="sm" onClick={() => setStep(step + 1)} disabled={loading}>
                    Next Step <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                )}
                {step >= 7 && prop?.approval_status === 'Pending' && (
                  <Button variant="teal" size="sm" onClick={handleApproveTransfer} disabled={loading}>
                    <Play className="h-3.5 w-3.5" /> Approve & Execute Transfer
                  </Button>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {/* Facility A */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Destination (Facility A)
                  </span>
                  <Badge variant={facA?.risk_level}>{facA?.risk_level} Risk</Badge>
                </div>
                <p className="mt-1 font-semibold text-slate-900">{facA?.name}</p>
                <p className="text-xs text-slate-500">
                  Medicine: <strong className="text-slate-800">{med?.name}</strong> ({med?.sku})
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
                  <div>
                    <div className="text-[11px] text-slate-500">Stock</div>
                    <div className="text-base font-semibold text-slate-900">
                      {facA?.current_stock} {med?.unit}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Demand/day</div>
                    <div className="text-base font-semibold text-slate-900">{facA?.avg_daily_demand}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Days Left</div>
                    <div className="text-base font-semibold text-rose-600">{facA?.predicted_days_remaining}d</div>
                  </div>
                </div>
              </div>

              {/* Facility B */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Donor (Facility B)
                  </span>
                  <Badge variant="Low">{facB?.transferable_surplus} {med?.unit} Surplus</Badge>
                </div>
                <p className="mt-1 font-semibold text-slate-900">{facB?.name}</p>
                <p className="text-xs text-slate-500">
                  Distance: <strong>{log?.distance_km} km</strong> • Transit: <strong>{log?.estimated_transit_hours} hrs</strong>
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
                  <div>
                    <div className="text-[11px] text-slate-500">Stock</div>
                    <div className="text-base font-semibold text-slate-900">
                      {facB?.current_stock} {med?.unit}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Safety Stock</div>
                    <div className="text-base font-semibold text-slate-900">{facB?.safety_stock}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Days Left</div>
                    <div className="text-base font-semibold text-emerald-600">{facB?.predicted_days_remaining}d</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Step-specific insight */}
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
              {step <= 2 && (
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <div>
                    <strong>Forecast Detection:</strong> {facA?.name} has only {facA?.current_stock} {med?.unit} of{' '}
                    {med?.name}. At {facA?.avg_daily_demand} {med?.unit}/day, stockout is projected in{' '}
                    <strong>{facA?.predicted_days_remaining} days</strong> — well inside supplier lead time.
                  </div>
                </div>
              )}
              {step >= 3 && step <= 5 && (
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                  <div>
                    <strong>Safety & Logistics Check Passed:</strong> {facB?.name} has {facB?.transferable_surplus}{' '}
                    {med?.unit} transferable surplus above its {facB?.safety_stock}-unit safety stock. Batch{' '}
                    <strong>{log?.selected_batch}</strong> expires {log?.selected_batch_expiry} ({med?.storage_requirement}),
                    meeting shelf-life and {log?.estimated_transit_hours}h transit requirements.
                  </div>
                </div>
              )}
              {step >= 6 && step <= 8 && prop && (
                <div className="flex items-start gap-2.5">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <div>
                    <strong>Proposal {prop.proposal_code}:</strong> Transfer{' '}
                    <strong>
                      {prop.quantity} {med?.unit}
                    </strong>{' '}
                    from {facB?.name} to {facA?.name}. Estimated savings: <strong>₹{prop.estimated_savings}</strong>.
                    Status: <Badge variant={prop.approval_status}>{prop.approval_status}</Badge>
                  </div>
                </div>
              )}
              {step === 9 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-emerald-700 font-medium">
                    <CheckCircle2 className="h-4.5 w-4.5" />
                    Simulation Complete — Redistribution Executed & Forecasts Recalculated
                  </div>
                  {result?.before.facility_a && result?.after.facility_a ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 text-xs">
                        <div className="font-semibold text-rose-800">BEFORE TRANSFER ({facA?.name})</div>
                        <div className="mt-1">
                          Stock: <strong>{result.before.facility_a.current_stock} {med?.unit}</strong> • Coverage:{' '}
                          <strong>{result.before.facility_a.predicted_days_remaining}d</strong> • Risk:{' '}
                          <Badge variant={result.before.facility_a.risk_level}>
                            {result.before.facility_a.risk_level}
                          </Badge>
                        </div>
                      </div>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                        <div className="font-semibold text-emerald-800">AFTER TRANSFER ({facA?.name})</div>
                        <div className="mt-1">
                          Stock: <strong>{result.after.facility_a.current_stock} {med?.unit}</strong> • Coverage:{' '}
                          <strong>{result.after.facility_a.predicted_days_remaining}d</strong> • Risk:{' '}
                          <Badge variant={result.after.facility_a.risk_level}>
                            {result.after.facility_a.risk_level}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600">
                      {facA?.name} now holds {facA?.current_stock} {med?.unit} ({facA?.predicted_days_remaining}d
                      coverage, {facA?.risk_level} risk). Click "Reset Simulation" to run again.
                    </p>
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </Modal>
  );
}
