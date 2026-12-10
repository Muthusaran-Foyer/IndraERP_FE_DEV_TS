export type AuditActionType = 'ALL' | 'CREATE' | 'UPDATE' | 'DELETE' | 'SOFT_DELETE';

export interface AuditUserDetail {
  id?: number | string;
  username?: string;
  display_name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
}

export interface AuditChangeValue {
  old: any;
  new: any;
}

export interface AuditLogItem {
  id: number;
  action: string;
  module_name?: string;
  model_name: string;
  object_id?: string | number;
  object_repr: string;
  description?: string;
  timestamp: string;
  user?: number | null;
  user_detail?: AuditUserDetail | null;
  user_ip?: string | null;
  changes: Record<string, AuditChangeValue>;
}

export interface AuditLogResponse {
  results: AuditLogItem[];
  count: number;
  page?: number;
  page_size?: number;
  total_pages?: number;
}

export interface AuditLogQueryParams {
  action?: AuditActionType;
  module_name?: string;
  model_name?: string;
  search?: string;
  page?: number;
  page_size?: number;
  object_id?: string | number;
  object_repr?: string;
  date_from?: string;
  date_to?: string;
  from_date?: string;
  end_date?: string;
}
