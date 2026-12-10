export interface Enquiry {
  id: string;
  enquiryDate: string;
  enquiryCode: string;
  customerName: string;
  contactNumber: string;
  salesPerson: string;
  totalQuantity: number;
  totalProductCount?: number;
  status: 'pending' | 'offered' | 'ordered' | 'cancelled';
  type?: string;
  contactPerson?: string;
  is_offer?: boolean;
  customerId?: any;
  currency?: string;
  TblenquiryheaderinEnquirydetailsStore?: any[];
  attachments?: { name: string; url: string; size?: string }[];
}

export interface EnquiryItem {
  id: string;
  articleNo: string;
  uom: string;
  package: string;
  description: string;
  quantity: number;
}

export interface EnquiryFormValues {
  enquiryCode: string;
  type: string;
  customerName: string;
  contactPerson: string;
  salesPerson: string;
  enquiryDate: Date;
  items: EnquiryItem[];
}

export interface EnquiryFilters {
  searchQuery?: string;
  salesPerson?: string;
  dateFrom?: Date | undefined;
  dateTo?: Date | undefined;
  filterField?: string;
  enquiryNo?: string;
  customerNames?: string[];
  contactName?: string;
  salesPersons?: string[];
  minQuantity?: number;
  maxQuantity?: number;
  status?: string;

  // Store Enquiry Backend Payload Keys
  from_date?: string;
  to_date?: string;
  code?: string;
  enquiry_code?: string;
  customer?: string | number | (string | number)[];
  customer_id?: number | string;
  customer_ids?: (number | string)[];
  customerName?: string;
  customer_name?: string;
  sales_person?: number | string;
  sales_person_name?: string;
  min_qty?: number | string;
  max_qty?: number | string;
  qty?: number | string;
  approvalstatus?: string;
}

export interface CustomerOffer {
  id: string;
  offerDate: string;
  quotationCode: string;
  enquiryCode: string;
  customerName: string;
  salesPerson: string;
  paymentTerms: string;
  deliveryTerms: string;
  validUntil: string;
  enclosures: string;
  quoteDescription: string;
  approvalStatus: 'Auto Approved' | 'Default Approve' | 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'draft' | 'pending' | 'approved' | 'rejected' | 'cancelled' | 'expired';
  currency?: string;
  currencySymbol?: string;
  hasEdit?: boolean;
}

export interface CustomerOfferFilters {
  searchQuery: string;
  status: string;
  dateFrom: Date | undefined;
  dateTo: Date | undefined;
  page?: number;
  filterField?: string;
  quotationCode?: string;
  enquiryCode?: string;
  customer_id?: string | number;
  customerNames?: string[];
  sales_person_id?: string | number;
  salesPersons?: string[];
  minTotalValue?: number;
  maxTotalValue?: number;
  approvalstatus?: string;
}

export interface CustomerOrder {
  id: string;
  orderType?: string;
  orderDate: string;
  orderCode: string;
  customerPoNo: string;
  customerPoDate: string;
  supplierScNo: string;
  supplierScDate: string;
  supplierName: string;
  customerName: string;
  salesPerson: string;
  discountPercentage: number;
  totalValue: number;
  remarks: string;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  approvalstatus?: string | null;
  approvalflow?: boolean | null;
  currency?: string;
  customerId?: string | number;
  supplierId?: string | number;
  supplierPoNo?: string;
  salesPersonId?: string | number;
  so_code?: string;
}

export interface CustomerOrderFilters {
  searchQuery: string;
  status: string;
  dateFrom: Date | undefined;
  dateTo: Date | undefined;
  filterField?: string;
  orderCode?: string;
  customerPoNo?: string;
  supplierScNo?: string;
  customerNames?: string[];
  supplierNames?: string[];
  salesPersons?: string[];
  minTotalValue?: number;
  maxTotalValue?: number;
  approvalstatus?: string;
}

export interface SupplierOffer {
  id: number | string;
  offer_date: string;
  offer_code: string;
  offer_no: string;
  place_dest: string;
  destination: string;
  validity_date: string;
  description: string;
  payment: string;
  shipment: string;
  validity_days: string;
  com_id?: {
    id: number;
    com_name: string;
    com_displayname: string;
  };
  cust_id?: {
    id: number;
    com_name: string;
    com_displayname: string;
  };
  OFFER_ID_inTblOffersMaster?: any[];
  approvalstatus?: string | null;
  approvalflow?: boolean | null;
}

export interface SupplierOfferFilters {
  searchQuery: string;
  status: string;
  dateFrom: Date | undefined;
  dateTo: Date | undefined;
  filterField?: string;
  offerCode?: string;
  offerNo?: string;
  placeDest?: string;
  destination?: string;
  supplierNames?: string[];
  supplier_id?: string | number;
  supplierId?: string | number;
  customerNames?: string[];
  salesPersons?: string[];
  minAmount?: number;
  maxAmount?: number;
  approvalstatus?: string;
  validityDateFrom?: Date | undefined;
  validityDateTo?: Date | undefined;
}

export interface PaginatedResponse<T> {
  data?: T[];
  results?: T[];
  total?: number;
  count?: number;
  page: number;
  pageSize: number;
}

export interface AgencySchedule {
  id: string;
  scheduleDate: string;
  scheduleCode: string;
  orderNo: string;
  scNo: string;
  customerPoNo: string;
  customerName: string;
  supplierPoNo: string;
  supplierName: string;
  customerScheduleDate: string;
  supplierScheduleDate: string;
  salesPerson: string;
  hasFullActions?: boolean;
  approvalStatus?: string;
  approvalflow?: boolean | null;
  approvalstatus?: string | null;
  sh_approvalflow?: boolean | null;
  sh_approvalstatus?: string | null;
  totalProducts?: number;
  totalOrderQuantity?: number;
  totalScheduledQuantity?: number;
  pendingQuantity?: number;
  rawOrder?: any;
}

export interface AgencyScheduleFilters {
  searchQuery: string;
  dateField?: string;
  dateFrom: Date | undefined;
  dateTo: Date | undefined;
  filterField?: string;
  scheduleCode?: string;
  orderNo?: string;
  scNo?: string;
  customerPoNo?: string;
  supplierPoNo?: string;
  customerNames?: string[];
  supplierNames?: string[];
  salesPersons?: string[];
  customerScheduleDateFrom?: Date | undefined;
  customerScheduleDateTo?: Date | undefined;
  supplierScheduleDateFrom?: Date | undefined;
  supplierScheduleDateTo?: Date | undefined;
  status?: string;
  approvalstatus?: string;
}

export interface AgencyShipment {
  id: string;
  etd: string;
  eta: string;
  code: string;
  customerName: string;
  supplierName: string;
  orderNo: string;
  supplierPoNo: string;
  supplierScNo: string;
  blNo: string;
  blDate: string;
  invoiceNo: string;
  invoiceDate: string;
  customerPoNo: string;
  invoiceAmount: number;
  isLocked?: boolean;
  approvalStatus?: string;
  approvalflow?: boolean | null;
  approvalstatus?: string | null;
  seh_approvalflow?: boolean | null;
  seh_approvalstatus?: string | null;
}

export interface AgencyShipmentFilters {
  searchQuery: string;
  dateField?: string;
  dateFrom: Date | undefined;
  dateTo: Date | undefined;
  filterField?: string;
  code?: string;
  orderNo?: string;
  blNo?: string;
  invoiceNo?: string;
  customerPoNo?: string;
  supplierPoNo?: string;
  supplierScNo?: string;
  customerNames?: string[];
  supplierNames?: string[];
  blDateFrom?: Date | undefined;
  blDateTo?: Date | undefined;
  invoiceDateFrom?: Date | undefined;
  invoiceDateTo?: Date | undefined;
  minInvoiceAmount?: number;
  maxInvoiceAmount?: number;
  status?: string;
  approvalstatus?: string;
}
