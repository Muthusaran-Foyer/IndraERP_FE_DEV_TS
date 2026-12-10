export interface ForwarderTrackContainer {
  id: number;
  forwarder_code?: string | null;
  forwarder_name: string;
  tracking_url?: string | null;
  description?: string | null;
  status: boolean;
  created_by?: any;
  created_date?: string | null;
  last_updated_by?: any;
  last_updated_date?: string | null;
  deleted?: boolean;
  deleted_by?: any;
  deleted_date?: string | null;
  com_key?: number | null;
}

export interface ForwarderFilterParams {
  from?: string;
  to?: string;
  status?: string;
  code?: string;
  search?: string;
  page?: number;
}

export interface ForwarderKPIResponse {
  total_forwarders: number;
  active_forwarders: number;
  inactive_forwarders: number;
}

export interface ForwarderDropdownItem {
  id: number;
  forwarder_code?: string | null;
  forwarder_name: string;
  tracking_url?: string | null;
  status: boolean;
}
