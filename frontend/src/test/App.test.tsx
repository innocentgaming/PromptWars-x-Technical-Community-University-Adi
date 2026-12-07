import { describe, expect, it, vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import App from '../App';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: any }) => (
      <div style={{ width: 800, height: 320 }}>{children}</div>
    ),
  };
});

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

const mockDashboard = {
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
  recent_recommendations: [],
  critical_alerts: [],
};

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(globalThis, 'fetch').mockImplementation((input: any) => {
    const url = String(input);
    let body: any = [];
    if (url.includes('/api/auth/login')) {
      body = {
        access_token: 'mock-jwt-token',
        token_type: 'bearer',
        user: { id: 1, username: 'admin', full_name: 'Dr. Elena Vance', role: 'Admin', facility_id: null },
      };
    } else if (url.includes('/api/dashboard')) body = mockDashboard;
    else if (url.includes('/api/facilities')) body = mockFacilities;
    else if (url.includes('/api/expiry'))
      body = {
        summary: {
          expired_batches: 1,
          expiring_7d_batches: 2,
          expiring_30d_batches: 2,
          potential_wastage_units: 50,
          potential_wastage_value: 200,
        },
        items: [],
      };
    else if (url.includes('/api/digital-twin'))
      body = {
        nodes: [
          {
            id: 1,
            code: 'FAC-01',
            name: 'Metro General Hospital',
            facility_type: 'Hospital',
            region: 'Metro Central',
            latitude: 37.77,
            longitude: -122.41,
            has_cold_chain: true,
            status: 'Healthy',
            total_stock: 2500,
            utilization_pct: 2.1,
            daily_consumption_rate: 12.5,
            incoming_supplies_units: 100,
            expiry_risk_batches: 0,
            shortage_points: [],
          },
        ],
        connections: [],
      };
    else if (url.includes('/api/reports/analytics'))
      body = {
        heatmap: [],
        procurement_by_category: [],
        network_links: [],
        distance_matrix: [],
        total_active_po_spend: 1200,
      };
    else if (url.includes('/api/agents/orchestrate'))
      body = {
        orchestrator: 'Central AI Orchestrator',
        execution_mode: 'Deterministic Multi-Agent Coordination',
        agent_traces: [],
        safety_guardrails: [],
      };
    else if (url.includes('/api/settings'))
      body = {
        thresholds: {
          critical_days_threshold: 7,
          high_days_threshold: 14,
          medium_days_threshold: 30,
          min_shelf_life_after_transit_days: 14,
        },
        users: [],
        audit_logs: [],
      };
    else if (url.includes('/api/simulation/state'))
      body = {
        ready: true,
        facility_a: {
          name: 'District Community Clinic',
          current_stock: 5,
          avg_daily_demand: 2,
          predicted_days_remaining: 2.5,
          risk_level: 'Critical',
        },
        facility_b: {
          name: 'Metro General Hospital',
          current_stock: 140,
          safety_stock: 30,
          predicted_days_remaining: 46,
          transferable_surplus: 68,
        },
        medicine: { name: 'Amoxicillin 500mg', sku: 'MED-002', unit: 'boxes', storage_requirement: 'Ambient' },
        logistics: {
          distance_km: 13.4,
          estimated_transit_hours: 1.3,
          selected_batch: 'BTH-002-1005',
          selected_batch_expiry: '2027-06-01',
        },
        proposal: { id: 1, proposal_code: 'RED-001', quantity: 25, approval_status: 'Pending', estimated_savings: 98 },
      };

    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  });
});

describe('MediStock AI App', () => {
  it('renders Executive Dashboard, navigates across key routes, and passes axe accessibility checks', async () => {
    const { container } = render(<App />);
    expect(await screen.findByText('Executive Supply Intelligence', {}, { timeout: 15000 })).toBeInTheDocument();
    expect(await screen.findByText('7,500', {}, { timeout: 5000 })).toBeInTheDocument();

    const axeResults = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } }, // jsdom has no computed CSS layout
    });
    expect(axeResults.violations).toEqual([]);

    fireEvent.click(screen.getByText('Facilities Management'));
    expect(await screen.findByText('Healthcare Facilities Network', {}, { timeout: 5000 })).toBeInTheDocument();

    fireEvent.click(screen.getByText('Smart Redistribution'));
    expect(await screen.findByText('Smart Resource Redistribution Engine', {}, { timeout: 5000 })).toBeInTheDocument();

    fireEvent.click(screen.getByText('Digital Twin'));
    expect(await screen.findByText('Healthcare Supply Network Digital Twin', {}, { timeout: 5000 })).toBeInTheDocument();

    fireEvent.click(screen.getByText('What-If Simulator'));
    expect(await screen.findByText('What-If Stress Simulator & PuLP LP Intervention', {}, { timeout: 5000 })).toBeInTheDocument();
  }, 25000);

  it('supports accessible JWT Sign-In modal, authenticates, signs out, and handles Escape close', async () => {
    render(<App />);
    fireEvent.click(await screen.findByText('Sign In (JWT)'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    fireEvent.click(screen.getByText('Admin'));
    expect(await screen.findByText('Sign Out')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Sign Out'));
    expect(await screen.findByText('Sign In (JWT)')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Sign In (JWT)'));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('opens Live Simulation modal and displays facility data', async () => {
    render(<App />);
    fireEvent.click(await screen.findByText('Live Simulation'));
    expect(
      await screen.findByText('Interactive Live Simulation — Last-Mile Shortage Prevention')
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('District Community Clinic')).toBeInTheDocument();
    });
  });
});
