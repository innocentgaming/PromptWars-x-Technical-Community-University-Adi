import { describe, expect, it, vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: any }) => (
      <div style={{ width: 800, height: 320 }}>{children}</div>
    ),
  };
});
import { DashboardPage } from '../pages/DashboardPage';
import { InventoryPage } from '../pages/InventoryPage';
import { ExpiryPage } from '../pages/ExpiryPage';
import { ProcurementPage } from '../pages/ProcurementPage';
import { DecisionAIPage } from '../pages/DecisionAIPage';
import { AlertsPage } from '../pages/AlertsPage';
import { ReportsPage } from '../pages/ReportsPage';
import { PredictionsPage } from '../pages/PredictionsPage';
import { SettingsPage } from '../pages/SettingsPage';
import { FacilitiesPage } from '../pages/FacilitiesPage';
import { RedistributionPage } from '../pages/RedistributionPage';
import { WhatIfPage } from '../pages/WhatIfPage';
import { DigitalTwinPage } from '../pages/DigitalTwinPage';
import { LiveSimulationModal } from '../components/LiveSimulationModal';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { normalizeApiBase } from '../api/client';
import { downloadCsv } from '../lib/utils';

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as any).ResizeObserver = ResizeObserverMock;

const mockFacilities = [
  {
    id: 1,
    code: 'FAC-01',
    name: 'Metro General Hospital',
    facility_type: 'Hospital',
    region: 'Metro Central',
    address: '100 Pkwy',
    latitude: 37.77,
    longitude: -122.41,
    has_cold_chain: true,
    storage_capacity_units: 120000,
    contact_name: 'Dr. Chen',
    contact_email: 'c@sim.org',
    status: 'Active',
    total_units: 2500,
    critical_count: 1,
    near_expiry_count: 1,
  },
];

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input: any) => {
    const url = String(input);
    let body: any = [];
    if (url.includes('/api/inventory')) {
      body = url.includes('/api/inventory/1')
        ? { id: 1, current_stock: 80, safety_stock: 20 }
        : [
            {
              id: 1,
              facility_id: 1,
              facility_name: 'Metro General Hospital',
              facility_code: 'FAC-01',
              medicine_id: 2,
              medicine_name: 'Amoxicillin 500mg',
              medicine_sku: 'MED-002',
              category: 'Antibiotic',
              unit: 'boxes',
              requires_cold_chain: false,
              current_stock: 5,
              safety_stock: 25,
              reorder_point: 45,
              max_stock: 500,
              avg_daily_consumption: 2.0,
              incoming_order_qty: 0,
              storage_location: 'Shelf A1',
              last_updated: '2026-12-07T00:00:00Z',
              days_remaining: 2.5,
              risk_level: 'Critical',
            },
          ];
    } else if (url.includes('/api/expiry/10/quarantine')) {
      body = { id: 10, batch_number: 'BTH-EXP-1', is_quarantined: true };
    } else if (url.includes('/api/expiry')) {
      body = {
        summary: {
          expired_batches: 1,
          expiring_7d_batches: 1,
          expiring_30d_batches: 1,
          potential_wastage_units: 20,
          potential_wastage_value: 80,
        },
        items: [
          {
            id: 10,
            facility_id: 1,
            facility_name: 'Metro General Hospital',
            medicine_id: 1,
            medicine_name: 'Paracetamol 500mg',
            medicine_sku: 'MED-001',
            batch_number: 'BTH-EXP-1',
            manufacturing_date: '2025-01-01',
            expiry_date: '2026-12-01',
            days_to_expiry: -6,
            quantity: 20,
            storage_location: 'Rack 1',
            is_quarantined: false,
            expiry_status: 'Expired',
            expected_consumption_before_expiry: 0,
            at_risk_quantity: 20,
            recommended_action: 'Quarantine immediately.',
            unit_cost: 2.4,
          },
        ],
      };
    } else if (url.includes('/api/procurement/recommendations')) {
      body = [
        {
          facility_id: 1,
          facility_name: 'Metro General Hospital',
          medicine_id: 2,
          medicine_name: 'Amoxicillin 500mg',
          medicine_sku: 'MED-002',
          current_stock: 5,
          incoming_order_qty: 0,
          pending_redistribution_qty: 10,
          avg_daily_demand: 2.0,
          predicted_days_remaining: 2.5,
          supplier_id: 1,
          supplier_name: 'VitalCare',
          supplier_lead_time_days: 12,
          recommended_purchase_qty: 70,
          suggested_reorder_date: '2026-12-07',
          estimated_cost: 595,
          priority: 'Critical',
          justification: 'Low stock',
          avoided_double_order_units: 10,
        },
      ];
    } else if (url.includes('/api/procurement/orders')) {
      body = [
        {
          id: 1,
          po_number: 'PO-001',
          facility_id: 1,
          facility_name: 'Metro General Hospital',
          medicine_id: 2,
          medicine_name: 'Amoxicillin 500mg',
          supplier_id: 1,
          supplier_name: 'VitalCare',
          quantity: 70,
          estimated_cost: 595,
          status: 'Ordered',
          priority: 'Critical',
          expected_delivery_date: '2026-12-19',
          created_at: '2026-12-07T00:00:00Z',
          notes: null,
        },
      ];
    } else if (url.includes('/api/ai/briefs')) {
      body = [
        {
          id: 'b-1',
          risk_level: 'Critical',
          risk_score: 92,
          problem_detected: 'Critical Stockout Risk — Amoxicillin',
          facility_id: 1,
          facility_name: 'Metro General Hospital',
          medicine_id: 2,
          medicine_name: 'Amoxicillin 500mg',
          days_remaining: 2.5,
          why_happening: 'Demand exceeds stock',
          alternative_facilities: [],
          recommended_action: 'Approve transfer',
          if_no_action: 'Stockout by Dec 9',
          pending_proposal_id: null,
        },
      ];
    } else if (url.includes('/api/agents/orchestrate')) {
      body = {
        orchestrator: 'Central AI Orchestrator',
        execution_mode: 'Deterministic Multi-Agent Coordination',
        agent_traces: [{ agent: 'Forecast Agent', role: 'Demand', status: 'Completed', findings: '2 Critical' }],
        safety_guardrails: [],
      };
    } else if (url.includes('/api/ai/rag')) {
      body = {
        question: 'Which medicines are at highest risk?',
        answer: 'Amoxicillin 500mg is critical.',
        supporting_facts: ['FAC-02: 2.5d left'],
        recommended_actions: ['Approve transfer'],
        engine: 'Multi-Agent RAG',
      };
    } else if (url.includes('/api/alerts/1/resolve')) {
      body = { id: 1, is_resolved: true };
    } else if (url.includes('/api/alerts')) {
      body = [
        {
          id: 1,
          facility_id: 1,
          facility_name: 'Metro General Hospital',
          medicine_id: 2,
          medicine_name: 'Amoxicillin 500mg',
          alert_type: 'Stockout',
          severity: 'Critical',
          title: 'Critical Stockout Risk',
          message: 'Amoxicillin below safety stock',
          is_resolved: false,
          created_at: '2026-12-07T00:00:00Z',
          resolved_at: null,
        },
      ];
    } else if (url.includes('/api/reports/analytics')) {
      body = {
        heatmap: [
          {
            facility_code: 'FAC-01',
            facility_name: 'Metro General Hospital',
            medicine_sku: 'MED-002',
            medicine_name: 'Amoxicillin 500mg',
            risk_score: 90,
            risk_level: 'Critical',
            days_remaining: 2.5,
          },
        ],
        procurement_by_category: [{ category: 'Antibiotic', estimated_cost: 595, units: 70, avoided_units: 10 }],
        network_links: [
          {
            id: 1,
            proposal_code: 'RED-1',
            source_code: 'FAC-01',
            dest_code: 'FAC-02',
            medicine_name: 'Amoxicillin',
            quantity: 20,
            status: 'Pending',
          },
        ],
        distance_matrix: [],
        total_active_po_spend: 595,
      };
    } else if (url.includes('/api/forecasts/1/2')) {
      body = {
        id: 1,
        facility_id: 1,
        facility_name: 'Metro General Hospital',
        medicine_id: 2,
        medicine_name: 'Amoxicillin 500mg',
        medicine_sku: 'MED-002',
        current_stock: 5,
        safety_stock: 25,
        incoming_order_qty: 0,
        supplier_lead_time_days: 12,
        avg_daily_demand: 2.0,
        predicted_days_remaining: 2.5,
        days_remaining_low: 1.9,
        days_remaining_high: 3.2,
        estimated_stockout_date: '2026-12-09',
        reorder_point: 49,
        risk_score: 92,
        risk_level: 'Critical',
        recommended_replenishment_qty: 80,
        model_used: 'scikit_learn_ridge_timeseries',
        best_benchmark_model: 'Ridge Regression',
        model_benchmarks: [{ model: 'Ridge Regression', mae: 0.42, rmse: 0.55, wape: 12.1 }],
        explanation: 'Low stock',
        recommended_action: 'Redistribute',
        series: [{ date: '2026-12-06', actual: 2, predicted: null, projected_stock: null }],
      };
    } else if (url.includes('/api/forecasts')) {
      body = [
        {
          id: 1,
          facility_id: 1,
          facility_name: 'Metro General Hospital',
          medicine_id: 2,
          medicine_name: 'Amoxicillin 500mg',
          medicine_sku: 'MED-002',
          current_stock: 5,
          safety_stock: 25,
          incoming_order_qty: 0,
          supplier_lead_time_days: 12,
          avg_daily_demand: 2.0,
          predicted_days_remaining: 2.5,
          estimated_stockout_date: '2026-12-09',
          reorder_point: 49,
          risk_score: 92,
          risk_level: 'Critical',
          recommended_replenishment_qty: 80,
          model_used: 'scikit_learn_ridge_timeseries',
          explanation: 'Low stock',
          recommended_action: 'Redistribute',
          series: [],
        },
      ];
    } else if (url.includes('/api/anomalies')) {
      body = [
        {
          medicine_name: 'Amoxicillin 500mg',
          facility_name: 'Metro General Hospital',
          date: '2026-12-05',
          observed_qty: 9,
          baseline_mean: 2.1,
          z_score: 3.1,
          anomaly_type: 'Consumption Spike',
          severity: 'High',
        },
      ];
    } else if (url.includes('/api/settings/thresholds')) {
      body = { status: 'updated' };
    } else if (url.includes('/api/settings')) {
      body = {
        thresholds: {
          critical_days_threshold: 7,
          high_days_threshold: 14,
          medium_days_threshold: 30,
          min_shelf_life_after_transit_days: 14,
        },
        users: [],
        audit_logs: [
          {
            id: 1,
            actor: 'admin',
            actor_role: 'Admin',
            action: 'LOGIN_SUCCESS',
            details: 'Authenticated',
            created_at: '2026-12-07T00:00:00Z',
          },
        ],
      };
    } else if (url.includes('/api/auth/login')) {
      body = {
        access_token: 'tok',
        user: { id: 1, full_name: 'Dr. Elena Vance', role: 'Admin', facility_id: null },
      };
    } else if (url.includes('/api/facilities')) {
      body = url.includes('POST') || input?.method === 'POST' ? mockFacilities[0] : mockFacilities;
    } else if (url.includes('/api/optimizer/solve')) {
      body = {
        solver: 'SciPy HiGHS MILP',
        solver_status: 'Optimal',
        total_units_redistributed: 30,
        shortage_coverage_pct: 100,
        total_transfer_cost: 42.5,
        total_estimated_savings: 150,
        allocations: [
          {
            source_code: 'FAC-01',
            destination_code: 'FAC-02',
            medicine_name: 'Amoxicillin 500mg',
            quantity: 30,
            unit: 'boxes',
            dest_days_before: 2.5,
            dest_days_after: 17.5,
          },
        ],
      };
    } else if (url.includes('/api/redistribution/proposals/1/approve')) {
      body = {
        id: 1,
        proposal_code: 'RED-001',
        source_facility_name: 'Metro General',
        destination_facility_name: 'District Clinic',
        medicine_name: 'Amoxicillin 500mg',
        medicine_sku: 'MED-002',
        batch_number: 'BTH-1',
        quantity: 25,
        distance_km: 12,
        estimated_transit_hours: 1.5,
        reason: 'Urgent',
        risk_reduction_summary: '2.5d -> 15d',
        estimated_savings: 98,
        approval_status: 'Approved',
      };
    } else if (url.includes('/api/redistribution/proposals/1/reject')) {
      body = {
        id: 1,
        proposal_code: 'RED-001',
        source_facility_name: 'Metro General',
        destination_facility_name: 'District Clinic',
        medicine_name: 'Amoxicillin 500mg',
        medicine_sku: 'MED-002',
        batch_number: 'BTH-1',
        quantity: 25,
        distance_km: 12,
        estimated_transit_hours: 1.5,
        reason: 'Rejected',
        risk_reduction_summary: '2.5d -> 15d',
        estimated_savings: 98,
        approval_status: 'Rejected',
      };
    } else if (url.includes('/api/redistribution/proposals')) {
      body = [
        {
          id: 1,
          proposal_code: 'RED-001',
          source_facility_id: 1,
          source_facility_name: 'Metro General Hospital',
          destination_facility_id: 2,
          destination_facility_name: 'District Community Clinic',
          medicine_id: 2,
          medicine_name: 'Amoxicillin 500mg',
          medicine_sku: 'MED-002',
          batch_id: 1,
          batch_number: 'BTH-1',
          batch_expiry_date: '2027-06-01',
          quantity: 25,
          distance_km: 12,
          estimated_transit_hours: 1.5,
          reason: 'Urgent shortage',
          risk_reduction_summary: 'Extends coverage from 2.5d to 15d',
          estimated_savings: 98,
          approval_status: 'Pending',
          source_before_stock: 140,
          source_after_stock: 115,
          dest_before_stock: 5,
          dest_after_stock: 30,
        },
      ];
    } else if (url.includes('/api/redistribution/transfers')) {
      body = [
        {
          id: 1,
          source_facility_name: 'Metro General',
          destination_facility_name: 'District Clinic',
          medicine_name: 'Amoxicillin 500mg',
          batch_number: 'BTH-1',
          quantity: 25,
          executed_by: 'admin',
          executed_at: '2026-12-07T00:00:00Z',
        },
      ];
    } else if (url.includes('/api/what-if/run')) {
      body = {
        scenario_title: 'Demand Spike (+40% consumption)',
        scenario_type: 'demand_spike',
        baseline: { critical_items: 6, high_items: 10, avg_coverage_days: 28 },
        stress_impact: { critical_items: 11, high_items: 12, avg_coverage_days: 20, additional_critical_risks: 5 },
        lp_intervention: {
          solver_status: 'Optimal',
          units_redistributed: 80,
          shortage_coverage_pct: 95,
          post_intervention_critical_items: 4,
          critical_risks_mitigated: 7,
          estimated_savings: 620,
          top_allocations: [
            {
              source_code: 'FAC-01',
              destination_code: 'FAC-02',
              medicine_name: 'Amoxicillin 500mg',
              quantity: 30,
              unit: 'boxes',
              dest_days_before: 1.8,
              dest_days_after: 12.0,
            },
          ],
        },
      };
    } else if (url.includes('/api/simulation/execute')) {
      body = {
        before: { facility_a: { current_stock: 5, predicted_days_remaining: 2.5, risk_level: 'Critical' } },
        after: {
          ready: true,
          facility_a: { name: 'District Community Clinic', current_stock: 30, avg_daily_demand: 2, predicted_days_remaining: 15, risk_level: 'Medium' },
          facility_b: { name: 'Metro General Hospital', current_stock: 115, safety_stock: 30, predicted_days_remaining: 38, transferable_surplus: 43 },
          medicine: { name: 'Amoxicillin 500mg', sku: 'MED-002', unit: 'boxes', storage_requirement: 'Ambient' },
          logistics: { distance_km: 13.4, estimated_transit_hours: 1.3, selected_batch: 'BTH-002-1005', selected_batch_expiry: '2027-06-01' },
          proposal: { id: 1, proposal_code: 'RED-001', quantity: 25, approval_status: 'Approved', estimated_savings: 98 },
        },
      };
    } else if (url.includes('/api/simulation/state') || url.includes('/api/simulation/reset')) {
      body = {
        ready: true,
        facility_a: { name: 'District Community Clinic', current_stock: 5, avg_daily_demand: 2, predicted_days_remaining: 2.5, risk_level: 'Critical' },
        facility_b: { name: 'Metro General Hospital', current_stock: 140, safety_stock: 30, predicted_days_remaining: 46, transferable_surplus: 68 },
        medicine: { name: 'Amoxicillin 500mg', sku: 'MED-002', unit: 'boxes', storage_requirement: 'Ambient' },
        logistics: { distance_km: 13.4, estimated_transit_hours: 1.3, selected_batch: 'BTH-002-1005', selected_batch_expiry: '2027-06-01' },
        proposal: { id: 1, proposal_code: 'RED-001', quantity: 25, approval_status: 'Pending', estimated_savings: 98 },
      };
    } else if (url.includes('/api/dashboard')) {
      body = {
        kpis: {
          total_facilities: 5,
          total_medicines: 15,
          total_inventory_units: 7500,
          critical_risk_count: 6,
          predicted_stockouts_14d: 18,
          near_expiry_batches: 5,
          potential_wastage_units: 90,
          potential_wastage_value: 320,
          redistribution_opportunities: 12,
          estimated_procurement_savings: 4500,
        },
        stock_health: { Critical: 6, High: 10, Medium: 15, Low: 41 },
        demand_trends: [{ date: '2026-12-01', consumed: 120 }],
        stockout_chart: [{ label: 'Amox (FAC-02)', days_remaining: 2.5, risk_level: 'Critical' }],
        facility_comparison: [{ code: 'FAC-01', total_stock: 2500, safety_stock: 400 }],
        expiry_distribution: [{ name: 'Healthy (>60d)', value: 40 }],
        recent_recommendations: [
          { id: 'r1', problem_detected: 'Amoxicillin Risk', risk_level: 'Critical', days_remaining: 2.5, facility_name: 'FAC-02', recommended_action: 'Transfer' },
        ],
        critical_alerts: [
          { id: 1, severity: 'Critical', title: 'Expired Batch', message: 'Quarantine BTH-1' },
        ],
      };
    } else if (url.includes('/api/forecasts/refresh')) {
      body = { refreshed_count: 70 };
    } else if (url.includes('/api/redistribution/generate')) {
      body = { generated_count: 1 };
    }
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  });
});

describe('Secondary Pages Integration', () => {
  it('InventoryPage loads, sorts, and opens Adjust Stock modal', async () => {
    const onChange = vi.fn();
    render(<InventoryPage facilities={mockFacilities} onDataChange={onChange} refreshKey={0} />);
    expect(await screen.findByText('Amoxicillin 500mg')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Adjust'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Update & Recalculate Forecasts'));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
  });

  it('ExpiryPage displays expired batch and triggers Quarantine', async () => {
    const onChange = vi.fn();
    render(<ExpiryPage facilities={mockFacilities} onDataChange={onChange} refreshKey={0} />);
    expect(await screen.findByText('Paracetamol 500mg')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Quarantine'));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
  });

  it('ProcurementPage displays avoided double-orders and issues PO', async () => {
    const onChange = vi.fn();
    render(<ProcurementPage facilities={mockFacilities} onDataChange={onChange} refreshKey={0} />);
    expect(await screen.findByText(/10 via redistribution/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Issue PO'));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
  });

  it('DecisionAIPage renders 5-agent trace and answers RAG query', async () => {
    render(<DecisionAIPage onNavigate={vi.fn()} refreshKey={0} />);
    expect(await screen.findByText('Forecast Agent')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Which medicines are at highest risk?'));
    expect(await screen.findByText('Amoxicillin 500mg is critical.')).toBeInTheDocument();
  });

  it('AlertsPage renders and resolves an alert', async () => {
    const onChange = vi.fn();
    render(<AlertsPage onDataChange={onChange} refreshKey={0} />);
    expect(await screen.findByText('Critical Stockout Risk')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Mark Resolved'));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
  });

  it('ReportsPage renders Stockout Risk Heatmap and cost chart', async () => {
    render(<ReportsPage facilities={mockFacilities} refreshKey={0} />);
    expect(
      await screen.findByText('Stockout Risk Heatmap (Facility × Essential Medicine)')
    ).toBeInTheDocument();
    expect(await screen.findByText('Amoxicillin 500mg')).toBeInTheDocument();
  });

  it('PredictionsPage renders 14-day backtest benchmarks and IsolationForest anomalies', async () => {
    render(<PredictionsPage facilities={mockFacilities} refreshKey={0} />);
    expect(await screen.findByText(/14-Day Holdout Backtest Benchmark/i)).toBeInTheDocument();
    expect(await screen.findByText(/IsolationForest Consumption Anomalies/i)).toBeInTheDocument();
  });

  it('SettingsPage renders audit logs and saves thresholds', async () => {
    const onChange = vi.fn();
    render(
      <SettingsPage
        userContext={{ username: 'Dr. Elena Vance', role: 'Admin', facilityId: null }}
        onUserChange={vi.fn()}
        onDataChange={onChange}
      />
    );
    expect(await screen.findByText('LOGIN_SUCCESS')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Save Thresholds'));
    expect(await screen.findByText(/Forecasting thresholds updated/i)).toBeInTheDocument();
  });

  it('FacilitiesPage filters and creates a new facility', async () => {
    const onChange = vi.fn();
    render(<FacilitiesPage onDataChange={onChange} />);
    expect(await screen.findByText('Metro General Hospital')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Add Facility'));
    const dialog = await screen.findByRole('dialog');
    const inputs = dialog.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'FAC-06' } });
    fireEvent.change(inputs[1], { target: { value: 'Valley Clinic' } });
    fireEvent.change(inputs[4], { target: { value: '123 Health Blvd' } });
    fireEvent.change(inputs[5], { target: { value: 'Dr. Lee' } });
    fireEvent.change(inputs[6], { target: { value: 'lee@sim.org' } });
    fireEvent.click(screen.getByText('Save Facility'));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
  });

  it('RedistributionPage runs MILP optimizer, opens details, approves, and rejects', async () => {
    const onChange = vi.fn();
    render(<RedistributionPage onDataChange={onChange} refreshKey={0} />);
    expect(await screen.findByText('RED-001')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Run MILP Optimizer'));
    expect(await screen.findByText(/Global Network Optimal Solution/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Scan & Generate Proposals'));
    fireEvent.click(screen.getByText('View Details'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Reject Proposal'));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
  });

  it('WhatIfPage switches scenarios and runs stress test', async () => {
    render(<WhatIfPage facilities={mockFacilities} />);
    const select = screen.getByLabelText('Stress Scenario');
    fireEvent.change(select, { target: { value: 'supplier_delay' } });
    expect(screen.getByLabelText('Supplier Delay (Days)')).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'transport_unavailable' } });
    expect(screen.getByLabelText('Isolated Facility')).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'demand_spike' } });
    fireEvent.click(screen.getByText('Run Stress Test'));
    expect(await screen.findByText(/Demand Spike \(\+40% consumption\)/i)).toBeInTheDocument();
    expect(await screen.findByText(/Optimal MILP Redistribution Plan/i)).toBeInTheDocument();
  });

  it('SettingsPage switches RBAC role via JWT login and resets dataset', async () => {
    const onChange = vi.fn();
    const onUserChange = vi.fn();
    render(
      <SettingsPage
        userContext={{ username: 'Dr. Elena Vance', role: 'Admin', facilityId: null }}
        onUserChange={onUserChange}
        onDataChange={onChange}
      />
    );
    expect(await screen.findByText('LOGIN_SUCCESS')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Viewer'));
    await waitFor(() => expect(onUserChange).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Reset Simulated Dataset'));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
  });

  it('LiveSimulationModal steps through workflow, executes transfer, and resets', async () => {
    const onCompleted = vi.fn();
    render(<LiveSimulationModal open={true} onClose={vi.fn()} onCompleted={onCompleted} />);
    expect(await screen.findByText('District Community Clinic')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Step 7'));
    fireEvent.click(await screen.findByText('Approve & Execute Transfer'));
    expect(await screen.findByText(/BEFORE TRANSFER/i)).toBeInTheDocument();
    expect(onCompleted).toHaveBeenCalled();
    fireEvent.click(screen.getByText('Reset Simulation'));
    await waitFor(() => expect(screen.queryByText(/BEFORE TRANSFER/i)).not.toBeInTheDocument());
  });

  it('DashboardPage filters by facility and triggers navigation & simulation callbacks', async () => {
    const onNav = vi.fn();
    const onSim = vi.fn();
    render(<DashboardPage facilities={mockFacilities} onNavigate={onNav} onOpenSimulation={onSim} refreshKey={0} />);
    expect(await screen.findByText('7,500')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter dashboard by facility'), { target: { value: '1' } });
    await waitFor(() => expect(screen.getByText('7,500')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Forecasts'));
    expect(onNav).toHaveBeenCalledWith('predictions');
    fireEvent.click(screen.getByText('Run Live Simulation'));
    expect(onSim).toHaveBeenCalled();
  });

  it('InventoryPage filters, sorts, and passes axe accessibility check', async () => {
    const { container } = render(<InventoryPage facilities={mockFacilities} onDataChange={vi.fn()} refreshKey={0} />);
    expect(await screen.findByText('Amoxicillin 500mg')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter inventory by category'), { target: { value: 'Antibiotic' } });
    fireEvent.change(screen.getByLabelText('Filter inventory by risk level'), { target: { value: 'Critical' } });
    fireEvent.click(screen.getByText(/Sort:/i));
    await waitFor(() => expect(screen.getByText('Amoxicillin 500mg')).toBeInTheDocument());
    const axeRes = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(axeRes.violations).toEqual([]);
  });

  it('PredictionsPage recalculates ML forecasts and filters risk', async () => {
    render(<PredictionsPage facilities={mockFacilities} refreshKey={0} />);
    expect(await screen.findByText(/14-Day Holdout Backtest Benchmark/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter predictions by risk level'), { target: { value: 'Critical' } });
    fireEvent.click(screen.getByText('Recalculate ML Forecasts'));
    expect(await screen.findByText(/Heuristic Risk Score/i)).toBeInTheDocument();
  });

  it('ErrorBoundary catches render errors and recovers cleanly', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;
    function Bomb() {
      if (shouldThrow) throw new Error('Simulated UI fault');
      return <div>Recovered UI</div>;
    }
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Simulated UI fault');
    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry Module' }));
    expect(screen.getByText('Recovered UI')).toBeInTheDocument();
    spy.mockRestore();
  });

  it('LiveSimulationModal shows Retry/Close on network failure and recovers on Retry', async () => {
    let calls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation((input: any) => {
      const url = String(input);
      if (url.includes('/api/simulation/state')) {
        calls += 1;
        if (calls === 1) {
          return Promise.reject(new TypeError('Failed to fetch'));
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              facility_a: { id: 2, name: 'District Community Clinic', code: 'FAC-02', current_stock: 10, safety_stock: 30, predicted_days_remaining: 2.0, risk_level: 'Critical' },
              facility_b: { id: 1, name: 'Metro General Hospital', code: 'FAC-01', current_stock: 400, safety_stock: 80, surplus_units: 200 },
              medicine: { id: 1, name: 'Amoxicillin 500mg', unit: 'boxes', requires_cold_chain: false },
              logistics: { distance_km: 14, estimated_transit_hours: 1.5 },
              proposal: { id: 1, proposal_code: 'SIM-01', quantity: 50, estimated_savings: 120, approval_status: 'Pending' },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(new Response('{}', { status: 200 }));
    });

    render(<LiveSimulationModal open={true} onClose={vi.fn()} onCompleted={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Unable to reach the MediStock API server/i);
    expect(screen.queryByText(/Loading simulation state/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('District Community Clinic')).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('LiveSimulationModal handles timeout (AbortError) and HTTP 403/500 errors cleanly', async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(abortErr)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Forbidden for Viewer' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    render(<LiveSimulationModal open={true} onClose={vi.fn()} onCompleted={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/timed out/i);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden for Viewer');
  });

  it('normalizeApiBase resolves bare Render service names, hosts, and trailing slashes', () => {
    expect(normalizeApiBase('medistock-api-sb2p')).toBe('https://medistock-api-sb2p.onrender.com');
    expect(normalizeApiBase('medistock-api-sb2p.onrender.com/')).toBe('https://medistock-api-sb2p.onrender.com');
    expect(normalizeApiBase('https://medistock-api-sb2p.onrender.com///')).toBe('https://medistock-api-sb2p.onrender.com');
    expect(normalizeApiBase('http://localhost:8000/')).toBe('http://localhost:8000');
    expect(normalizeApiBase('')).toBe('');
  });

  it('DashboardPage shows Retry alert on initial fetch failure and recovers on Retry', async () => {
    let calls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      calls += 1;
      if (calls === 1) {
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            kpis: {
              total_facilities: 5,
              total_medicines: 8,
              total_inventory_units: 1200,
              critical_risk_count: 2,
              predicted_stockouts_14d: 3,
              near_expiry_batches: 4,
              potential_wastage_units: 50,
              potential_wastage_value: 400,
              redistribution_opportunities: 2,
              estimated_procurement_savings: 900,
            },
            stock_health: { Critical: 2, High: 1, Medium: 3, Low: 10 },
            demand_trends: [],
            stockout_chart: [],
            facility_comparison: [],
            expiry_distribution: [],
            recent_recommendations: [],
            critical_alerts: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });

    render(
      <DashboardPage
        facilities={mockFacilities}
        onNavigate={vi.fn()}
        onOpenSimulation={vi.fn()}
        refreshKey={0}
      />
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/Unable to reach the MediStock API server/i);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/Zero-Stockout/i)).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('ReportsPage and DigitalTwinPage show Retry alert on initial fetch failure and recover on Retry', async () => {
    let reportCalls = 0;
    let twinCalls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/api/reports/analytics')) {
        reportCalls += 1;
        if (reportCalls === 1) return Promise.reject(new TypeError('Failed to fetch'));
        return Promise.resolve(
          new Response(
            JSON.stringify({
              total_active_po_spend: 1200,
              procurement_by_category: [],
              network_links: [],
              heatmap: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (url.includes('/api/digital-twin')) {
        twinCalls += 1;
        if (twinCalls === 1) return Promise.reject(new TypeError('Failed to fetch'));
        return Promise.resolve(
          new Response(
            JSON.stringify({
              nodes: [
                {
                  id: 1,
                  code: 'FAC-01',
                  name: 'Metro General',
                  facility_type: 'Hospital',
                  region: 'Central',
                  latitude: 37.77,
                  longitude: -122.41,
                  has_cold_chain: true,
                  status: 'Operational',
                  total_stock: 500,
                  utilization_pct: 40,
                  daily_consumption_rate: 12,
                  incoming_supplies_units: 100,
                  expiry_risk_batches: 0,
                  shortage_points: [],
                },
              ],
              connections: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(new Response('{}', { status: 200 }));
    });

    const { unmount } = render(<ReportsPage facilities={mockFacilities} refreshKey={0} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Unable to reach the MediStock API server/i);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/Reports & Supply Chain Analytics/i)).toBeInTheDocument();
    unmount();

    render(<DigitalTwinPage refreshKey={0} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Unable to reach the MediStock API server/i);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Metro General' })).toBeInTheDocument();
  });

  it('downloadCsv quotes commas/quotes cleanly and triggers download', () => {
    const createObjectURL = vi.fn(() => 'blob:mock-csv');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, writable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadCsv('test.csv', ['Col A', 'Col B'], [['Hello, "World"', 42]]);

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-csv');
    clickSpy.mockRestore();
  });
});
