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
    else if (url.includes('/api/auth/register'))
      body = { id: 9, username: 'viewer_new', role: 'Viewer' };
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
  beforeEach(() => {
    window.history.pushState({}, '', '/app');
  });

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
      await screen.findByText(
        'Interactive Live Simulation — Last-Mile Shortage Prevention',
        {},
        { timeout: 5000 }
      )
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('District Community Clinic')).toBeInTheDocument();
    });
  });

  it('renders public website at / with 13 capabilities, routes to /features, /solutions, /about, /contact, passes axe, and launches /app', async () => {
    window.history.pushState({}, '', '/');
    const { container } = render(<App />);

    expect(await screen.findByText(/Smarter Healthcare\. Zero Stockout Surprises\./i)).toBeInTheDocument();
    expect(screen.getByText(/13 Healthcare Supply-Chain Modules/i)).toBeInTheDocument();
    expect(screen.getByText(/Build a Smarter, More Resilient Healthcare Supply Chain\./i)).toBeInTheDocument();

    const axeResults = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(axeResults.violations).toEqual([]);

    fireEvent.click(screen.getAllByRole('button', { name: 'Features' })[0]);
    expect(await screen.findByText('Complete Platform Capabilities')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Solutions' })[0]);
    expect(await screen.findByText(/Built for Every Node in the Last-Mile Network/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'About' })[0]);
    expect(await screen.findByText(/Transparency & Simulated Data Notice/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Contact' })[0]);
    expect(await screen.findByText('Connect with MediStock AI')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Explore Platform/i })[0]);
    expect(await screen.findByText('Executive Supply Intelligence', {}, { timeout: 10000 })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/app');
  });

  it('supports /register Viewer account creation and /login JWT sign-in into /app', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);

    expect(await screen.findByText('Sign in to MediStock AI')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Register here' }));
    expect(await screen.findByText('Create a MediStock AI Account')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'viewer_new' } });
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'New Viewer' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'viewer@sim.org' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'StrongPass@2026' } });
    fireEvent.click(screen.getByRole('button', { name: /Register Viewer Account/i }));

    expect(await screen.findByText(/Viewer account "viewer_new" created/i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Sign In' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Admin' }));

    expect(await screen.findByText('Executive Supply Intelligence', {}, { timeout: 10000 })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/app');
  });

  it('supports expanded, collapsed, and mobile drawer sidebar states without clipping', async () => {
    window.history.pushState({}, '', '/app');
    render(<App />);

    expect(await screen.findByText('PREDICT')).toBeInTheDocument();
    expect(screen.getByText('PREVENT')).toBeInTheDocument();
    expect(screen.getByText('REDISTRIBUTE')).toBeInTheDocument();
    expect(screen.getByText('OPERATIONS')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
    expect(screen.queryByText('REDISTRIBUTE')).not.toBeInTheDocument();
    expect(screen.queryByText('OPERATIONS')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Medicine Inventory' })).toHaveAttribute(
      'title',
      'Medicine Inventory'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByText('REDISTRIBUTE')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    expect(screen.getByRole('dialog', { name: 'Mobile navigation' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close navigation menu' }));
    expect(screen.queryByRole('dialog', { name: 'Mobile navigation' })).not.toBeInTheDocument();
  });
});
