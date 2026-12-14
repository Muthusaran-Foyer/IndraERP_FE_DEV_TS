export type ComplaintType = 'Agency' | 'Trading' | 'Store';

export type ComplaintCategory = 
  | 'Quality' 
  | 'Packing' 
  | 'Logistics' 
  | 'Documentation' 
  | 'Shortage' 
  | 'Others';

export type ComplaintPriority = 
  | 'Low' 
  | 'Medium' 
  | 'High' 
  | 'Critical';

export type ComplaintStatus = 
  | 'Open' 
  | 'Under Investigation' 
  | 'Supplier Responded' 
  | 'Settled' 
  | 'Closed' 
  | 'Rejected';

export interface CompanyRef {
  id: string | number;
  com_name?: string;
  com_displayname?: string;
  com_code?: string;
  name?: string;
  company_name?: string;
  code?: string;
}

export interface OrderRef {
  id: string | number;
  order_no?: string;
  co_code?: string;
  so_code?: string;
  code?: string;
  name?: string;
}

export interface ScheduleRef {
  id: string | number;
  schedule_no?: string;
  sch_code?: string;
  sh_code?: string;
  code?: string;
  name?: string;
}

export interface ShipmentRef {
  id: string | number;
  shipment_no?: string;
  shp_code?: string;
  s_code?: string;
  d_code?: string;
  code?: string;
  name?: string;
}

export interface ComplaintAttachment {
  id: string | number;
  file_name?: string;
  file_url?: string;
  file?: string;
  file_type?: string;
  size?: string;
  created_at?: string;
}

export interface Complaint {
  id: string | number;
  complaint_no: string;
  
  // Master Company details
  customer: string | number | CompanyRef;
  supplier: string | number | CompanyRef;
  
  complaint_type: ComplaintType;

  // Trading Relationships
  trading_order?: string | number | OrderRef | null;
  trading_shipment?: string | number | ShipmentRef | null;
  trading_schedule?: string | number | ScheduleRef | null;

  // Agency Relationships
  agency_order?: string | number | OrderRef | null;
  agency_shipment?: string | number | ShipmentRef | null;
  agency_schedule?: string | number | ScheduleRef | null;

  // Store Relationships
  store_order?: string | number | OrderRef | null;
  store_shipment?: string | number | ShipmentRef | null;
  store_schedule?: string | number | ScheduleRef | null;

  complaint_date: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  subject: string;
  description: string;
  
  supplier_reply?: string | null;
  root_cause?: string | null;
  corrective_action?: string | null;
  closed_date?: string | null;
  remarks?: string | null;
  ticket_responsible_person?: number | string | Record<string, any> | null;
  reporting_manager?: number | string | Record<string, any> | null;
  
  complaintattachment?: ComplaintAttachment[];
  
  created_by?: any;
  created_by_name?: string;
  updated_by?: any;
  created_at?: string;
  updated_at?: string;
  is_active?: boolean;

  // Helper strings for UI rendering when populated
  customerName?: string;
  supplierName?: string;
  orderNo?: string;
  scheduleNo?: string;
  shipmentNo?: string;
}

export interface ComplaintFilters {
  searchQuery?: string;
  status?: string;
  priority?: string;
  category?: string;
  complaint_type?: string;
  customer?: string;
  supplier?: string;
  dateFrom?: Date;
  dateTo?: Date;
  assignment_view?: 'all' | 'assigned_to_me' | 'assigned_by_me';
}

export interface CreateComplaintPayload {
  customer: string | number | CompanyRef;
  supplier: string | number | CompanyRef;
  complaint_type: ComplaintType;
  
  trading_order?: string | number | OrderRef | null;
  trading_shipment?: string | number | ShipmentRef | null;
  trading_schedule?: string | number | ScheduleRef | null;
  
  agency_order?: string | number | OrderRef | null;
  agency_shipment?: string | number | ShipmentRef | null;
  agency_schedule?: string | number | ScheduleRef | null;
  
  store_order?: string | number | OrderRef | null;
  store_shipment?: string | number | ShipmentRef | null;
  store_schedule?: string | number | ScheduleRef | null;
  
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status?: ComplaintStatus;
  subject: string;
  description: string;
  remarks?: string;
  supplier_reply?: string;
  root_cause?: string;
  corrective_action?: string;
  closed_date?: string;
  complaintattachment?: any[];
  ticket_responsible_person?: number | string | null;
  reporting_manager?: number | string | null;
}

export interface UpdateComplaintPayload extends Partial<CreateComplaintPayload> {
  supplier_reply?: string;
  root_cause?: string;
  corrective_action?: string;
  closed_date?: string;
  status?: ComplaintStatus;
}

export interface ComplaintKPI {
  total_complaints: number;
  open: number;
  under_investigation: number;
  settled_closed: number;
}

export interface ComplaintDashboardKPIs {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
  rejected: number;
  resolution_rate: number;
  avg_resolution_days: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export interface MonthlyTrendItem {
  month: string;
  total: number;
  resolved: number;
  open: number;
}

export interface CategoryDistributionItem {
  category: string;
  count: number;
  percentage: number;
}

export interface PriorityDistributionItem {
  priority: string;
  count: number;
  color: string;
}

export interface ModuleDistributionItem {
  name: string;
  count: number;
}

export interface TopSupplierItem {
  id: number | string;
  name: string;
  code: string;
  count: number;
  resolution_rate: number;
}

export interface TopCustomerItem {
  id: number | string;
  name: string;
  code: string;
  count: number;
}

export interface DashboardRecentComplaint {
  id: number | string;
  complaint_no: string;
  complaint_date: string;
  customer_name: string;
  supplier_name: string;
  complaint_type: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
}

export interface ComplaintDashboardStats {
  kpis: ComplaintDashboardKPIs;
  monthly_trend: MonthlyTrendItem[];
  category_distribution: CategoryDistributionItem[];
  priority_distribution: PriorityDistributionItem[];
  module_distribution: ModuleDistributionItem[];
  top_suppliers: TopSupplierItem[];
  top_customers: TopCustomerItem[];
  recent_complaints?: DashboardRecentComplaint[];
}
