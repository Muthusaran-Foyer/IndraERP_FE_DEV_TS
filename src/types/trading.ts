export interface PackingList {
  id: string;
  code: string;
  type: string;
  date: string;
  customerName: string;
  orderNo: string;
  shipmentNo: string;
  remarks: string;
  packingSummary: string;
  items: PackingListItem[];
}

export interface PackingListItem {
  id: string;
  sNo: number;
  articleName: string;
  description: string;
  palletNo: string;
  noOfCones: number;
  lotNo: string;
  grossWt: number;
  netWt: number;
  remarks: string;
}

export interface Invoice {
  id: string;
  code: string;
  date: string;
  shipmentCode: string;
  customerName: string;
  salesPerson: string;
  containerNo: string;
  customerPoNo: string;
  orderCode: string;
  taxPercent: number;
  taxAmount: number;
  invoiceAmount: number;
  netAmount: number;
  blNo: string;
  approvalStatus: 'Pending' | 'Approved' | 'Draft';
  items: InvoiceItem[];
}

export interface InvoiceItem {
  id: string;
  sNo: number;
  articleNo: string;
  productName: string;
  uom: string;
  designDetail: string;
  remarks: string;
  productDescription: string;
  quantity: number;
  price: number;
}

export interface StoreSupplierCreditNote {
  id: string;
  scnCode: string;
  scnDate: string;
  storeName: string;
  items: StoreSupplierCreditNoteItem[];
}

export interface StoreSupplierCreditNoteItem {
  id: string;
  sNo: number;
  articleNo: string;
  uom: string;
  sign: string;
  quantity: number;
}

export interface SupplierSchedule {
  id: string;
  scheduleCode: string;
  scheduleDate: string;
  poNo: string;
  poDate: string;
  supplierName: string;
  poScheduleDate: string;
  items: SupplierScheduleItem[];
}

export interface SupplierScheduleItem {
  id: string;
  sNo: number;
  articleNo: string;
  productName: string;
  poQuantity: number;
  availableQty: number;
  scheduleQty: number;
}

export interface Shipment {
  id: string;
  shipmentCode: string;
  shipmentDate: string;
  customerName: string;
  storeName: string;
  scheduleCode: string;
  salesPerson: string;
  modeOfTransport: string;
  vehicleNo: string;
  transporterName: string;
  deliveryFrom: string;
  deliveryTo: string;
  remarks: string;
  orderCode: string;
  customerPo: string;
  items: ShipmentItem[];
}

export interface ShipmentItem {
  id: string;
  sNo: number;
  orderCode: string;
  articleNo: string;
  productName: string;
  uom: string;
  orderQuantity: number;
  pendingQuantity: number;
  availableStock: number;
  shipmentQuantity: number;
}

export interface GoodsInward {
  id: string;
  giCode: string;
  giDate: string;
  scNo: string;
  supplierName: string;
  supplierInvoiceNo: string;
  storeName: string;
  poCode: string;
  poDate: string;
  totalValue: number;
  items: GoodsInwardItem[];
}

export interface GoodsInwardItem {
  id: string;
  sNo: number;
  articleNo: string;
  productName: string;
  uom: string;
  unitPrice: number;
  lotNo: string;
  poQty: number;
  challanQty: number;
  giQty: number;
  balanceQty: number;
}

export interface ItemTransfer {
  id: string;
  transferCode: string;
  transferDate: string;
  fromStore: string;
  toStore: string;
  receivedBy: string;
  transferNote: string;
  items: ItemTransferItem[];
}

export interface ItemTransferItem {
  id: string;
  sNo: number;
  articleNo: string;
  productName: string;
  uom: string;
  transferQty: number;
  availableQty: number;
}
