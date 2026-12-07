export type Role = 'Admin' | 'FacilityManager' | 'Viewer';

export interface UserContext {
  username: string;
  role: Role;
  facilityId: number | null;
}

export type PageId =
  | 'dashboard'
  | 'facilities'
  | 'inventory'
  | 'predictions'
  | 'expiry'
  | 'redistribution'
  | 'procurement'
  | 'decision-ai'
  | 'alerts'
  | 'reports'
  | 'digital-twin'
  | 'what-if'
  | 'settings';

export interface Facility {
  id: number;
  code: string;
  name: string;
  facility_type: string;
  region: string;
  address: string;
  latitude: number;
  longitude: number;
  has_cold_chain: boolean;
  storage_capacity_units: number;
  contact_name: string;
  contact_email: string;
  status: string;
  total_units: number;
  critical_count: number;
  near_expiry_count: number;
}

export interface InventoryItem {
  id: number;
  facility_id: number;
  facility_name: string;
  facility_code: string;
  medicine_id: number;
  medicine_name: string;
  medicine_sku: string;
  category: string;
  unit: string;
  requires_cold_chain: boolean;
  current_stock: number;
  safety_stock: number;
  reorder_point: number;
  max_stock: number;
  avg_daily_consumption: number;
  incoming_order_qty: number;
  storage_location: string;
  last_updated: string;
  days_remaining: number | null;
  risk_level: string | null;
}

export interface ForecastSeriesPoint {
  date: string;
  actual: number | null;
  predicted: number | null;
  projected_stock: number | null;
}

export interface ForecastItem {
  id: number | null;
  facility_id: number;
  facility_name: string;
  medicine_id: number;
  medicine_name: string;
  medicine_sku: string;
  current_stock: number;
  safety_stock: number;
  incoming_order_qty: number;
  supplier_lead_time_days: number;
  avg_daily_demand: number;
  predicted_days_remaining: number;
  estimated_stockout_date: string | null;
  reorder_point: number;
  risk_score: number;
  risk_level: 'Critical' | 'High' | 'Medium' | 'Low';
  recommended_replenishment_qty: number;
  model_used: string;
  explanation: string;
  recommended_action: string;
  series: ForecastSeriesPoint[];
  days_remaining_low?: number;
  days_remaining_high?: number;
  best_benchmark_model?: string;
  model_benchmarks?: Array<{ model: string; mae: number; rmse: number; wape?: number }>;
}

export interface BatchExpiryItem {
  id: number;
  facility_id: number;
  facility_name: string;
  medicine_id: number;
  medicine_name: string;
  medicine_sku: string;
  batch_number: string;
  manufacturing_date: string;
  expiry_date: string;
  days_to_expiry: number;
  quantity: number;
  storage_location: string;
  is_quarantined: boolean;
  expiry_status: 'Expired' | 'Within 7 Days' | 'Within 30 Days' | 'Within 60 Days' | 'Healthy';
  expected_consumption_before_expiry: number;
  at_risk_quantity: number;
  recommended_action: string;
  unit_cost: number;
}

export interface RedistributionProposal {
  id: number;
  proposal_code: string;
  source_facility_id: number;
  source_facility_name: string;
  destination_facility_id: number;
  destination_facility_name: string;
  medicine_id: number;
  medicine_name: string;
  medicine_sku: string;
  batch_id: number;
  batch_number: string;
  batch_expiry_date: string | null;
  quantity: number;
  distance_km: number;
  estimated_transit_hours: number;
  reason: string;
  risk_reduction_summary: string;
  estimated_savings: number;
  approval_status: 'Pending' | 'Approved' | 'Rejected';
  approved_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  source_before_stock: number | null;
  source_after_stock: number | null;
  dest_before_stock: number | null;
  dest_after_stock: number | null;
}

export interface ProcurementRecommendation {
  facility_id: number;
  facility_name: string;
  medicine_id: number;
  medicine_name: string;
  medicine_sku: string;
  current_stock: number;
  incoming_order_qty: number;
  pending_redistribution_qty: number;
  avg_daily_demand: number;
  predicted_days_remaining: number;
  supplier_id: number;
  supplier_name: string;
  supplier_lead_time_days: number;
  recommended_purchase_qty: number;
  suggested_reorder_date: string;
  estimated_cost: number;
  priority: string;
  justification: string;
  avoided_double_order_units: number;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  facility_id: number;
  facility_name: string;
  medicine_id: number;
  medicine_name: string;
  supplier_id: number;
  supplier_name: string;
  quantity: number;
  estimated_cost: number;
  status: string;
  priority: string;
  expected_delivery_date: string;
  created_at: string;
  notes: string | null;
}

export interface DecisionBrief {
  id: string;
  risk_level: string;
  risk_score: number;
  problem_detected: string;
  facility_id: number;
  facility_name: string;
  medicine_id: number;
  medicine_name: string;
  days_remaining: number;
  why_happening: string;
  alternative_facilities: Array<{
    facility_id: number;
    facility_name: string;
    surplus_units: number;
    current_stock: number;
  }>;
  recommended_action: string;
  if_no_action: string;
  pending_proposal_id: number | null;
}

export interface AlertItem {
  id: number;
  facility_id: number | null;
  facility_name: string | null;
  medicine_id: number | null;
  medicine_name: string | null;
  alert_type: string;
  severity: string;
  title: string;
  message: string;
  is_resolved: boolean;
  created_at: string;
  resolved_at: string | null;
}

export interface DashboardData {
  kpis: {
    total_facilities: number;
    total_medicines: number;
    total_inventory_units: number;
    critical_risk_count: number;
    predicted_stockouts_14d: number;
    near_expiry_batches: number;
    potential_wastage_units: number;
    potential_wastage_value: number;
    redistribution_opportunities: number;
    estimated_procurement_savings: number;
  };
  stock_health: Record<string, number>;
  demand_trends: Array<{ date: string; consumed: number }>;
  stockout_chart: Array<{ label: string; days_remaining: number; risk_level: string }>;
  facility_comparison: Array<{ code: string; total_stock: number; safety_stock: number }>;
  expiry_distribution: Array<{ name: string; value: number }>;
  recent_recommendations: DecisionBrief[];
  critical_alerts: AlertItem[];
}

export interface OrchestrationResponse {
  orchestrator: string;
  status?: string;
  failed_agents?: string[];
  execution_mode: string;
  agent_traces: Array<{
    agent: string;
    role: string;
    status: string;
    findings: string;
    metrics?: Record<string, number | string>;
  }>;
  safety_guardrails: string[];
}

export interface DigitalTwinData {
  nodes: Array<{
    id: number;
    code: string;
    name: string;
    facility_type: string;
    region: string;
    latitude: number;
    longitude: number;
    has_cold_chain: boolean;
    status: string;
    total_stock: number;
    utilization_pct: number;
    daily_consumption_rate: number;
    incoming_supplies_units: number;
    expiry_risk_batches: number;
    shortage_points: Array<{ medicine_name: string; days_remaining: number; risk_level: string }>;
  }>;
  connections: Array<{
    id: number;
    proposal_code: string;
    from_id: number;
    from_code: string;
    to_id: number;
    to_code: string;
    medicine_name: string;
    quantity: number;
    distance_km: number;
    transit_hours: number;
    status: string;
  }>;
}

export interface WhatIfResponse {
  scenario_title: string;
  scenario_type: string;
  baseline: { critical_items: number; high_items: number; avg_coverage_days: number };
  stress_impact: {
    critical_items: number;
    high_items: number;
    avg_coverage_days: number;
    additional_critical_risks: number;
  };
  lp_intervention: {
    solver_status: string;
    units_redistributed: number;
    shortage_coverage_pct: number;
    post_intervention_critical_items: number;
    critical_risks_mitigated: number;
    estimated_savings: number;
    top_allocations: Array<{
      source_code: string;
      destination_code: string;
      medicine_name: string;
      quantity: number;
      unit: string;
      dest_days_before: number;
      dest_days_after: number;
    }>;
  };
}

export interface AuthUser {
  username: string;
  role: Role;
  facility_id: number | null;
  full_name: string;
}

export interface FacilityCreatePayload {
  code: string;
  name: string;
  facility_type: string;
  region: string;
  address: string;
  latitude: number;
  longitude: number;
  has_cold_chain: boolean;
  storage_capacity_units: number;
  contact_name: string;
  contact_email: string;
}

export interface Medicine {
  id: number;
  name: string;
  sku: string;
  category: string;
  unit: string;
  unit_cost: number;
  requires_cold_chain: boolean;
  supplier_lead_time_days: number;
}

export interface ExpirySummary {
  expired_batches: number;
  expiring_7d_batches: number;
  expiring_30d_batches: number;
  potential_wastage_units: number;
  potential_wastage_value: number;
}

export interface TransferLogItem {
  id: number;
  source_facility_name: string;
  destination_facility_name: string;
  medicine_name: string;
  batch_number: string;
  quantity: number;
  executed_by: string;
  executed_at: string;
}

export interface ReportsAnalyticsData {
  total_active_po_spend: number;
  procurement_by_category: Array<{
    category: string;
    estimated_cost: number;
  }>;
  network_links: Array<{
    id: number;
    source_code: string;
    dest_code: string;
    medicine_name: string;
    quantity: number;
    status: string;
    distance_km?: number;
    transit_hours?: number;
  }>;
  heatmap: Array<{
    medicine_name: string;
    medicine_sku: string;
    facility_code: string;
    facility_name: string;
    risk_level: string;
    risk_score: number;
    days_remaining: number;
  }>;
}

export interface ThresholdSettings {
  critical_days_threshold: number;
  high_days_threshold: number;
  medium_days_threshold: number;
  min_shelf_life_after_transit_days: number;
}

export interface SettingsData {
  thresholds: ThresholdSettings;
  ai_status?: {
    gemini_configured?: boolean;
    model?: string;
  };
  environment?: string;
  audit_logs?: Array<{
    id: number;
    actor: string;
    actor_role: string;
    action: string;
    entity_type: string;
    entity_id?: string | number | null;
    details?: string | null;
    created_at: string;
  }>;
}

export interface SimulationFacilitySnapshot {
  code?: string;
  name: string;
  current_stock: number;
  safety_stock?: number;
  transferable_surplus?: number;
  avg_daily_demand: number;
  predicted_days_remaining: number;
  risk_level: string;
}

export interface SimulationProposal {
  id: number;
  proposal_code: string;
  quantity: number;
  batch_number: string;
  approval_status: string;
  estimated_savings: number;
  risk_reduction_summary: string;
}

export interface SimulationState {
  ready: boolean;
  message?: string;
  medicine?: {
    id?: number;
    name: string;
    sku: string;
    unit?: string;
    storage_requirement?: string;
  };
  logistics?: {
    distance_km?: number;
    estimated_transit_hours?: number;
    cold_chain?: boolean;
    selected_batch?: string;
    selected_batch_expiry?: string;
  };
  facility_a?: SimulationFacilitySnapshot;
  facility_b?: SimulationFacilitySnapshot;
  proposal?: SimulationProposal | null;
}

export interface SimulationExecuteResponse {
  before: SimulationState;
  after: SimulationState;
  message?: string;
}

export interface AnomalyItem {
  id: number;
  facility_id: number;
  facility_name: string;
  medicine_id: number;
  medicine_name: string;
  z_score: number;
  severity: string;
  detected_date: string;
  description: string;
}

export interface LpOptimizerResponse {
  solver?: string;
  solver_status: string;
  transfers_recommended: number;
  total_units_redistributed: number;
  shortage_coverage_pct?: number;
  total_transfer_cost?: number;
  total_estimated_savings?: number;
  estimated_savings: number;
  allocations?: Array<{
    source_code: string;
    destination_code: string;
    medicine_name: string;
    quantity: number;
    unit?: string;
    dest_days_before?: number;
    dest_days_after?: number;
  }>;
}

export interface RagAskResponse {
  question: string;
  answer: string;
  engine: string;
  supporting_facts: string[];
  recommended_actions: string[];
}
