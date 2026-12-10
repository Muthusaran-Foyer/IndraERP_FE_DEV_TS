import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { AdminRouteGuard } from '@/components/auth/AdminRouteGuard';
import Dashboard from '@/views/Dashboard';
import Inventory from '@/views/Inventory';
import { Suspense } from 'react';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import LoginPage from '@/views/auth/LoginPage';
import RegistrationPage from '@/views/auth/RegistrationPage';
import WorkflowPage from '@/views/admin/WorkflowPage';
import WorkflowCreatePage from '@/views/admin/WorkflowCreatePage';
// Dashboard Module Imports
const CustomerOverviewPage = lazyWithRetry(() => import('@/views/dashboards/CustomerOverviewPage'));
const SupplierOverviewPage = lazyWithRetry(() => import('@/views/dashboards/SupplierOverviewPage'));
const StoreTradingDashboardPage = lazyWithRetry(() => import('@/views/dashboards/StoreTradingDashboardPage'));

// Marketing Module Imports
const MarketingDashboardPage = lazyWithRetry(() => import('@/views/marketing/MarketingDashboardPage'));
const LeadsPage = lazyWithRetry(() => import('@/views/marketing/LeadsPage'));
const LeadCreatePage = lazyWithRetry(() => import('@/views/marketing/LeadCreatePage'));
const LeadOverviewPage = lazyWithRetry(() => import('@/views/marketing/LeadOverviewPage'));
const OpportunityOverviewPage = lazyWithRetry(() => import('@/views/marketing/OpportunityOverviewPage'));
const AccountsPage = lazyWithRetry(() => import('@/views/marketing/AccountsPage'));
const AccountOverviewPage = lazyWithRetry(() => import('@/views/marketing/AccountOverview'));
const AccountFormPage = lazyWithRetry(() => import('@/views/marketing/AccountFormPage'));
const ContactsPage = lazyWithRetry(() => import('@/views/marketing/ContactsPage'));
const ContactCreatePage = lazyWithRetry(() => import('@/views/marketing/ContactCreatePage'));
const OpportunitiesPage = lazyWithRetry(() => import('@/views/marketing/OpportunitiesPage'));
const OpportunityCreatePage = lazyWithRetry(() => import('@/views/marketing/OpportunityCreatePage'));
const CampaignManagementPage = lazyWithRetry(() => import('@/views/marketing/CampaignManagementPage'));

// DATEV Module Imports
const DatevEnquiryPage = lazyWithRetry(() => import('@/views/datev/DatevEnquiryPage'));
const DatevEnquiryCreatePage = lazyWithRetry(() => import('@/views/datev/DatevEnquiryCreatePage'));
const DatevEnquiryEditPage = lazyWithRetry(() => import('@/views/datev/DatevEnquiryEditPage'));
const DatevEnquiryOverviewPage = lazyWithRetry(() => import('@/views/datev/DatevEnquiryOverviewPage'));

const TradingEnquiryPage = lazyWithRetry(() => import('@/views/trading/enquiry/EnquiryPage'));
const TradingRFQPage = lazyWithRetry(() => import('@/views/trading/RFQ/TradingRFQPage'));
const TradingEnquiryCreatePage = lazyWithRetry(() => import('@/views/trading/enquiry/EnquiryCreatePage'));
const TradingEnquiryEditPage = lazyWithRetry(() => import('@/views/trading/enquiry/EnquiryEditPage'));
const TradingCustomerOfferPage = lazyWithRetry(() => import('@/views/trading/CustomerOffer/CustomerOfferPage'));
const TradingCustomerOfferCreatePage = lazyWithRetry(() => import('@/views/trading/CustomerOffer/CustomerOfferCreatePage'));
const TradingCustomerOfferEditPage = lazyWithRetry(() => import('@/views/trading/CustomerOffer/CustomerOfferEditPage'));
const TradingCustomerOrderPage = lazyWithRetry(() => import('@/views/trading/CustomerOrder/CustomerOrderPage'));
const TradingCustomerOrderCreatePage = lazyWithRetry(() => import('@/views/trading/CustomerOrder/CustomerOrderCreatePage'));
const TradingSupplierOfferPage = lazyWithRetry(() => import('@/views/trading/SupplierOffer/SupplierOfferPage'));
const TradingSupplierOfferCreatePage = lazyWithRetry(() => import('@/views/trading/SupplierOffer/SupplierOfferCreatePage'));
const TradingSupplierPriceListPage = lazyWithRetry(() => import('@/views/trading/SupplierPriceList/SupplierPriceListPage'));
const TradingSupplierPriceListCreatePage = lazyWithRetry(() => import('@/views/trading/SupplierPriceList/SupplierPriceListCreatePage'));
const TradingSupplierPOPage = lazyWithRetry(() => import('@/views/trading/SupplierPO/SupplierPOPage'));
const TradingSupplierPOCreatePage = lazyWithRetry(() => import('@/views/trading/SupplierPO/SupplierPOCreatePage'));
const TradingPackingListPage = lazyWithRetry(() => import('@/views/trading/PackingList/PackingListPage'));
const TradingPackingListCreatePage = lazyWithRetry(() => import('@/views/trading/PackingList/PackingListCreatePage'));
const TradingSchedulePage = lazyWithRetry(() => import('@/views/trading/Schedule/SchedulePage'));
const TradingScheduleCreatePage = lazyWithRetry(() => import('@/views/trading/Schedule/ScheduleCreatePage'));
const TradingShipmentDetailsPage = lazyWithRetry(() => import('@/views/trading/ShipmentDetails/ShipmentDetailsPage'));
const TradingShipmentDetailsCreatePage = lazyWithRetry(() => import('@/views/trading/ShipmentDetails/ShipmentDetailsCreatePage'));
const TradingOneOneInvoicePage = lazyWithRetry(() => import('@/views/trading/OneOneInvoice/OneOneInvoicePage'));
const TradingOneOneInvoiceCreatePage = lazyWithRetry(() => import('@/views/trading/OneOneInvoice/OneOneInvoiceCreatePage'));
const TradingEnquiryOverviewPage = lazyWithRetry(() => import('@/views/trading/enquiry/EnquiryOverviewPage'));
const TradingCustomerOfferOverviewPage = lazyWithRetry(() => import('@/views/trading/CustomerOffer/CustomerOfferOverviewPage'));
const TradingCustomerOrderOverviewPage = lazyWithRetry(() => import('@/views/trading/CustomerOrder/CustomerOrderOverviewPage'));
const TradingSupplierOfferOverviewPage = lazyWithRetry(() => import('@/views/trading/SupplierOffer/SupplierOfferOverviewPage'));
const TradingSupplierPriceListOverviewPage = lazyWithRetry(() => import('@/views/trading/SupplierPriceList/SupplierPriceListOverviewPage'));
const TradingSupplierPOOverviewPage = lazyWithRetry(() => import('@/views/trading/SupplierPO/SupplierPOOverviewPage'));
const TradingPackingListOverviewPage = lazyWithRetry(() => import('@/views/trading/PackingList/PackingListOverviewPage'));
const TradingScheduleOverviewPage = lazyWithRetry(() => import('@/views/trading/Schedule/ScheduleOverviewPage'));
const TradingShipmentDetailsOverviewPage = lazyWithRetry(() => import('@/views/trading/ShipmentDetails/ShipmentDetailsOverviewPage'));
const TradingShipmentDebitNotePrintPage = lazyWithRetry(() => import('@/views/trading/ShipmentDetails/ShipmentDebitNotePrintPage'));
const TradingOneOneInvoiceOverviewPage = lazyWithRetry(() => import('@/views/trading/OneOneInvoice/OneOneInvoiceOverviewPage'));
const TradingOneOneInvoicePrintPage = lazyWithRetry(() => import('@/views/trading/OneOneInvoice/OneOneInvoicePrintPage'));
const TradingCustomerOrderPrintPage = lazyWithRetry(() => import('@/views/trading/CustomerOrder/CustomerOrderPrintPage'));
const TradingSupplierPOPrintPage = lazyWithRetry(() => import('@/views/trading/SupplierPO/SupplierPOPrintPage'));
const TradingPackingListPrintPage = lazyWithRetry(() => import('@/views/trading/PackingList/PackingListPrintPage'));
const TradingPaymentPage = lazyWithRetry(() => import('@/views/trading/Payment/PaymentPage'));
const TradingPaymentCreatePage = lazyWithRetry(() => import('@/views/trading/Payment/PaymentCreatePage'));
const TradingPaymentOverviewPage = lazyWithRetry(() => import('@/views/trading/Payment/PaymentOverviewPage'));
const ExecutiveDashboardPage = lazyWithRetry(() => import('@/views/analytics/ExecutiveDashboardPage'));
const SalesAnalyticsPage = lazyWithRetry(() => import('@/views/analytics/SalesAnalyticsPage'));
const ProductAnalyticsPage = lazyWithRetry(() => import('@/views/analytics/ProductAnalyticsPage'));
const CustomerAnalyticsPage = lazyWithRetry(() => import('@/views/analytics/CustomerAnalyticsPage'));
const ProfitabilityAnalyticsPage = lazyWithRetry(() => import('@/views/analytics/ProfitabilityAnalyticsPage'));
const InventoryAnalyticsPage = lazyWithRetry(() => import('@/views/analytics/InventoryAnalyticsPage'));
const CollectionAnalyticsPage = lazyWithRetry(() => import('@/views/analytics/CollectionAnalyticsPage'));
const EmployeePerformancePage = lazyWithRetry(() => import('@/views/analytics/EmployeePerformancePage'));
const BranchAnalyticsPage = lazyWithRetry(() => import('@/views/analytics/BranchAnalyticsPage'));
const ForecastAnalyticsPage = lazyWithRetry(() => import('@/views/analytics/ForecastAnalyticsPage'));

// Store Module Imports
const StoreEnquiryPage = lazyWithRetry(() => import('@/views/store/Enquiry/EnquiryPage'));
const StoreRFQPage = lazyWithRetry(() => import('@/views/store/RFQ/StoreRFQPage'));
const StoreEnquiryCreatePage = lazyWithRetry(() => import('@/views/store/Enquiry/EnquiryCreatePage'));
const StoreEnquiryOverviewPage = lazyWithRetry(() => import('@/views/store/Enquiry/EnquiryOverviewPage'));
const StoreCustomerOfferPage = lazyWithRetry(() => import('@/views/store/CustomerOffer/CustomerOfferPage'));
const StoreCustomerOfferCreatePage = lazyWithRetry(() => import('@/views/store/CustomerOffer/CustomerOfferCreatePage'));
const StoreCustomerOfferOverviewPage = lazyWithRetry(() => import('@/views/store/CustomerOffer/CustomerOfferOverviewPage'));
const StoreSupplierOfferPage = lazyWithRetry(() => import('@/views/store/SupplierOffer/SupplierOfferPage'));
const StoreSupplierOfferCreatePage = lazyWithRetry(() => import('@/views/store/SupplierOffer/SupplierOfferCreatePage'));
const StoreSupplierOfferOverviewPage = lazyWithRetry(() => import('@/views/store/SupplierOffer/SupplierOfferOverviewPage'));
const StoreSupplierPriceListPage = lazyWithRetry(() => import('@/views/store/SupplierPriceList/SupplierPriceListPage'));
const StoreSupplierPriceListCreatePage = lazyWithRetry(() => import('@/views/store/SupplierPriceList/SupplierPriceListCreatePage'));
const StoreSupplierPriceListOverviewPage = lazyWithRetry(() => import('@/views/store/SupplierPriceList/SupplierPriceListOverviewPage'));
const StoreOrderPage = lazyWithRetry(() => import('@/views/store/StoreOrder/StoreOrderPage'));
const StoreOrderCreatePage = lazyWithRetry(() => import('@/views/store/StoreOrder/StoreOrderCreatePage'));
const StoreOrderOverviewPage = lazyWithRetry(() => import('@/views/store/StoreOrder/StoreOrderOverviewPage'));
const StoreOrderPrintPage = lazyWithRetry(() => import('@/views/store/StoreOrder/StoreOrderPrintPage'));
const StorePurchaseOrderPage = lazyWithRetry(() => import('@/views/store/StorePurchaseOrder/StorePurchaseOrderPage'));
const StorePurchaseOrderCreatePage = lazyWithRetry(() => import('@/views/store/StorePurchaseOrder/StorePurchaseOrderCreatePage'));
const StorePurchaseOrderOverviewPage = lazyWithRetry(() => import('@/views/store/StorePurchaseOrder/StorePurchaseOrderOverviewPage'));
const StorePurchaseOrderPrintPage = lazyWithRetry(() => import('@/views/store/StorePurchaseOrder/StorePurchaseOrderPrintPage'));
const StoreSchedulePage = lazyWithRetry(() => import('@/views/store/Schedule/SchedulePage'));
const StoreScheduleCreatePage = lazyWithRetry(() => import('@/views/store/Schedule/ScheduleCreatePage'));
const StoreScheduleOverviewPage = lazyWithRetry(() => import('@/views/store/Schedule/ScheduleOverviewPage'));
const StorePackingListPage = lazyWithRetry(() => import('@/views/store/PackingList/PackingListPage'));
const StorePackingListCreatePage = lazyWithRetry(() => import('@/views/store/PackingList/PackingListCreatePage'));
const StorePackingListOverviewPage = lazyWithRetry(() => import('@/views/store/PackingList/PackingListOverviewPage'));
const StorePackingListPrintPage = lazyWithRetry(() => import('@/views/store/PackingList/StorePackingListPrintPage'));
const StoreCreditNotePage = lazyWithRetry(() => import('@/views/store/StoreCreditNote/StoreCreditNotePage'));
const StoreCreditNoteCreatePage = lazyWithRetry(() => import('@/views/store/StoreCreditNote/StoreCreditNoteCreatePage'));
const StoreCreditNoteOverviewPage = lazyWithRetry(() => import('@/views/store/StoreCreditNote/StoreCreditNoteOverviewPage'));
const SupplierSchedulePage = lazyWithRetry(() => import('@/views/store/SupplierSchedule/SupplierSchedulePage'));
const SupplierScheduleCreatePage = lazyWithRetry(() => import('@/views/store/SupplierSchedule/SupplierScheduleCreatePage'));
const SupplierScheduleOverviewPage = lazyWithRetry(() => import('@/views/store/SupplierSchedule/SupplierScheduleOverviewPage'));
const ShipmentPage = lazyWithRetry(() => import('@/views/store/Shipment/ShipmentPage'));
const ShipmentCreatePage = lazyWithRetry(() => import('@/views/store/Shipment/ShipmentCreatePage'));
const StoreShipmentOverviewPage = lazyWithRetry(() => import('@/views/store/Shipment/ShipmentOverviewPage'));
const StoreShipmentPrintPage = lazyWithRetry(() => import('@/views/store/Shipment/ShipmentPrintPage'));
const GoodsInwardPage = lazyWithRetry(() => import('@/views/store/GoodsInward/GoodsInwardPage'));
const GoodsInwardCreatePage = lazyWithRetry(() => import('@/views/store/GoodsInward/GoodsInwardCreatePage'));
const StoreGoodsInwardOverviewPage = lazyWithRetry(() => import('@/views/store/GoodsInward/GoodsInwardOverviewPage'));
const ItemTransferPage = lazyWithRetry(() => import('@/views/store/ItemTransfer/ItemTransferPage'));
const ItemTransferCreatePage = lazyWithRetry(() => import('@/views/store/ItemTransfer/ItemTransferCreatePage'));
const StoreItemTransferOverviewPage = lazyWithRetry(() => import('@/views/store/ItemTransfer/ItemTransferOverviewPage'));
const StoreYepPage = lazyWithRetry(() => import('@/views/store/YepPage'));
const StoreYepCreatePage = lazyWithRetry(() => import('@/views/store/Yep/YepCreatePage'));
const StoreYepOverviewPage = lazyWithRetry(() => import('@/views/store/Yep/YepOverviewPage'));
const ItemTransferOverviewPage = lazyWithRetry(() => import('@/views/store/ItemTransfer/ItemTransferOverviewPage'));
const StoreOneManyInvoicePage = lazyWithRetry(() => import('@/views/store/OneManyInvoice/OneManyInvoicePage'));
const StoreOneManyInvoiceOverviewPage = lazyWithRetry(() => import('@/views/store/OneManyInvoice/OneManyInvoiceOverviewPage'));
const StoreOneManyInvoiceCreatePage = lazyWithRetry(() => import('@/views/store/OneManyInvoice/OneManyInvoiceCreatePage'));
const StoreOneManyInvoicePrintPage = lazyWithRetry(() => import('@/views/store/OneManyInvoice/OneManyInvoicePrintPage'));
const StorePaymentPage = lazyWithRetry(() => import('@/views/store/Payment/StorePaymentPage'));
const StorePaymentCreatePage = lazyWithRetry(() => import('@/views/store/Payment/StorePaymentCreatePage'));
const StorePaymentOverviewPage = lazyWithRetry(() => import('@/views/store/Payment/StorePaymentOverviewPage'));
const StockAdjustmentPage = lazyWithRetry(() => import('@/views/store/StockAdjustment/StockAdjustmentPage'));
const StockAdjustmentOverviewPage = lazyWithRetry(() => import('@/views/store/StockAdjustment/StockAdjustmentOverviewPage'));
const StockAdjustmentCreatePage = lazyWithRetry(() => import('@/views/store/StockAdjustment/StockAdjustmentCreatePage'));
const StoreReconciliationPage = lazyWithRetry(() => import('@/views/store/StoreReconciliation/StoreReconciliationPage'));
const StoreReconciliationOverviewPage = lazyWithRetry(() => import('@/views/store/StoreReconciliation/StoreReconciliationOverviewPage'));
const StoreReconciliationCreatePage = lazyWithRetry(() => import('@/views/store/StoreReconciliation/StoreReconciliationCreatePage'));
const CustomerProfilePage = lazyWithRetry(() => import('@/views/customer/CompanyProfilePage'));
const SupplierProfilePage = lazyWithRetry(() => import('@/views/supplier/SupplierProfilePage'));
const MailPage = lazyWithRetry(() => import('@/views/mail/MailPage'));
const AssignmentPage = lazyWithRetry(() => import('@/views/assignment/AssignmentPage'));
const TaskStatusPage = lazyWithRetry(() => import('@/views/assignment/TaskStatusPage'));
const ScheduleCalendarPage = lazyWithRetry(() => import('@/views/calendars/ScheduleCalendarPage'));

// Inspection Module Imports
const InspectionDashboardPage = lazyWithRetry(() => import('@/views/inspection/InspectionDashboardPage'));
const InspectionListPage = lazyWithRetry(() => import('@/views/inspection/InspectionListPage'));
const InspectionCreatePage = lazyWithRetry(() => import('@/views/inspection/InspectionCreatePage'));
const InspectionOverviewPage = lazyWithRetry(() => import('@/views/inspection/InspectionOverviewPage'));

// Approvals Module Imports
const AdmissionApprovalsPage = lazyWithRetry(() => import('@/views/approvals/AdmissionApprovalsPage'));
const DocumentApprovalsPage = lazyWithRetry(() => import('@/views/approvals/DocumentApprovalsPage'));
const VerificationDetailsPage = lazyWithRetry(() => import('@/views/approvals/VerificationDetailsPage'));

// Complaints Module Imports
const ComplaintDashboardPage = lazyWithRetry(() => import('@/views/complaints/ComplaintDashboardPage'));
const ComplaintsListPage = lazyWithRetry(() => import('@/views/complaints/ComplaintsListPage'));
const ComplaintCreatePage = lazyWithRetry(() => import('@/views/complaints/ComplaintCreatePage'));
const ComplaintEditPage = lazyWithRetry(() => import('@/views/complaints/ComplaintEditPage'));
const ComplaintOverviewPage = lazyWithRetry(() => import('@/views/complaints/ComplaintOverviewPage'));

// Task Management Imports
const TaskListPage = lazyWithRetry(() => import('@/views/task-management/TaskListPage'));
const TaskCalendarPage = lazyWithRetry(() => import('@/views/task-management/TaskCalendarPage'));
const TaskManagementStatusPage = lazyWithRetry(() => import('@/views/task-management/TaskStatusPage'));
const TaskOverduePage = lazyWithRetry(() => import('@/views/task-management/TaskOverduePage'));
const TaskFormPage = lazyWithRetry(() => import('@/views/task-management/TaskFormPage'));
const TaskOverviewPage = lazyWithRetry(() => import('@/views/task-management/TaskOverviewPage'));
const ShipmentCalendarPage = lazyWithRetry(() => import('@/views/calendars/ShipmentCalendarPage'));
const DocumentCalendarPage = lazyWithRetry(() => import('@/views/calendars/DocumentCalendarPage'));
const ReportsLayout = lazyWithRetry(() => import('@/views/reports/ReportsLayout'));
const BookingDetailsPage = lazyWithRetry(() => import('@/views/reports/BookingDetailsPage'));
const AllScheduleDetailsPage = lazyWithRetry(() => import('@/views/reports/AllScheduleDetailsPage'));
const PendingSchedulePage = lazyWithRetry(() => import('@/views/reports/PendingSchedulePage'));
const PendingShipmentDetailsPage = lazyWithRetry(() => import('@/views/reports/PendingShipmentDetailsPage'));
const ShipmentDetailsReportPage = lazyWithRetry(() => import('@/views/reports/ShipmentDetailsReportPage'));
const ShipmentOrderStatusTrackerPage = lazyWithRetry(() => import('@/views/reports/ShipmentOrderStatusTrackerPage'));
const SupplierOpenOrderStatusPage = lazyWithRetry(() => import('@/views/reports/SupplierOpenOrderStatusPage'));
const CustomerOpenOrderStatusPage = lazyWithRetry(() => import('@/views/reports/CustomerOpenOrderStatusPage'));
const CommissionReceiptPage = lazyWithRetry(() => import('@/views/reports/CommissionReceiptPage'));
const PendingCommissionPage = lazyWithRetry(() => import('@/views/reports/PendingCommissionPage'));
const SupplierPOStatusPage = lazyWithRetry(() => import('@/views/reports/SupplierPOStatusPage'));
const StockSummaryPage = lazyWithRetry(() => import('@/views/reports/StockSummaryPage'));
const CheckStockQtyPage = lazyWithRetry(() => import('@/views/reports/CheckStockQtyPage'));
const ArticleReportPage = lazyWithRetry(() => import('@/views/reports/ArticleReportPage'));
const StockAdjustmentReportPage = lazyWithRetry(() => import('@/views/reports/StockAdjustmentReportPage'));
const SystemSetupPage = lazyWithRetry(() => import('@/views/admin/SystemSetupPage'));
const DocumentSetupPage = lazyWithRetry(() => import('@/views/admin/DocumentSetupPage'));
const DocumentSetupFormPage = lazyWithRetry(() => import('@/views/admin/DocumentSetupFormPage'));
const RolesPrivilegesPage = lazyWithRetry(() => import('@/views/admin/RolesPrivilegesPage'));
const RolesPrivilegesFormPage = lazyWithRetry(() => import('@/views/admin/RolesPrivilegesFormPage'));
const RolesPrivilegesOverviewPage = lazyWithRetry(() => import('@/views/admin/RolesPrivilegesOverviewPage'));
const UserMasterPage = lazyWithRetry(() => import('@/views/admin/UserMasterPage'));
const UserMasterFormPage = lazyWithRetry(() => import('@/views/admin/UserMasterFormPage'));
const UserMasterOverviewPage = lazyWithRetry(() => import('@/views/admin/UserMasterOverviewPage'));
const PrintTemplatePage = lazyWithRetry(() => import('@/views/admin/PrintTemplatePage'));
const PrintTemplateFormPage = lazyWithRetry(() => import('@/views/admin/PrintTemplateFormPage'));
const PrintTemplateOverviewPage = lazyWithRetry(() => import('@/views/admin/PrintTemplateOverviewPage'));
const WorkflowOverviewPage = lazyWithRetry(() => import('@/views/admin/WorkflowOverviewPage'));
const NotificationEventPage = lazyWithRetry(() => import('@/views/admin/NotificationEventPage'));
const NotificationNamePage = lazyWithRetry(() => import('@/views/admin/NotificationNamePage'));
const NotificationRecipientPage = lazyWithRetry(() => import('@/views/admin/NotificationRecipientPage'));
const NotificationConditionPage = lazyWithRetry(() => import('@/views/admin/NotificationConditionPage'));
const NotificationLogPage = lazyWithRetry(() => import('@/views/admin/NotificationLogPage'));
const NotificationRuleNotificationPage = lazyWithRetry(() => import('@/views/admin/NotificationRuleNotificationPage'));
const NotificationRuleNotificationCreatePage = lazyWithRetry(() => import('@/views/admin/NotificationRuleNotificationCreatePage'));
const NotificationRuleNotificationEditPage = lazyWithRetry(() => import('@/views/admin/NotificationRuleNotificationEditPage'));
const ApprovalEventPage = lazyWithRetry(() => import('@/views/admin/ApprovalEventPage'));
const ApprovalNamePage = lazyWithRetry(() => import('@/views/admin/ApprovalNamePage'));
const ApprovalRulePage = lazyWithRetry(() => import('@/views/admin/ApprovalRulePage'));
const ApprovalRuleCreatePage = lazyWithRetry(() => import('@/views/admin/ApprovalRuleCreatePage'));
const ApprovalRuleEditPage = lazyWithRetry(() => import('@/views/admin/ApprovalRuleEditPage'));
const ApprovalApproverPage = lazyWithRetry(() => import('@/views/admin/ApprovalApproverPage'));
const ApprovalConditionPage = lazyWithRetry(() => import('@/views/admin/ApprovalConditionPage'));
const ApprovalLogPage = lazyWithRetry(() => import('@/views/admin/ApprovalLogPage'));
const LookupManagementPage = lazyWithRetry(() => import('@/views/admin/LookupManagementPage'));
const SalesOrganizationOverviewPage = lazyWithRetry(() => import('@/views/config/SalesOrganizationOverviewPage'));
const SalesOrganizationPage = lazyWithRetry(() => import('@/views/config/SalesOrganizationPage'));
const SalesOrganizationFormPage = lazyWithRetry(() => import('@/views/config/SalesOrganizationFormPage'));
const SalesTargetPage = lazyWithRetry(() => import('@/views/config/SalesTargetPage'));
const SalesTargetFormPage = lazyWithRetry(() => import('@/views/config/SalesTargetFormPage'));
const SalesTargetOverviewPage = lazyWithRetry(() => import('@/views/config/SalesTargetOverviewPage'));
const CompanyMasterOverviewPage = lazyWithRetry(() => import('@/views/config/CompanyMasterOverviewPage'));
const CompanyMasterPage = lazyWithRetry(() => import('@/views/config/CompanyMasterPage'));
const CompanyMasterFormPage = lazyWithRetry(() => import('@/views/config/CompanyMasterFormPage'));
const ProductMasterPage = lazyWithRetry(() => import('@/views/config/ProductMasterPage'));
const StoreMasterPage = lazyWithRetry(() => import('@/views/config/StoreMasterPage'));
const StoreMasterFormPage = lazyWithRetry(() => import('@/views/config/StoreMasterFormPage'));
const StoreMasterOverviewPage = lazyWithRetry(() => import('@/views/config/StoreMasterOverviewPage'));
const ProductCatalogPage = lazyWithRetry(() => import('@/views/config/ProductCatalogPage'));
const ProductCatalogFormPage = lazyWithRetry(() => import('@/views/config/ProductCatalogFormPage'));
const ProductCatalogOverviewPage = lazyWithRetry(() => import('@/views/config/ProductCatalogOverviewPage'));
const PaymentTermsPage = lazyWithRetry(() => import('@/views/config/PaymentTermsPage'));
const PaymentTermsFormPage = lazyWithRetry(() => import('@/views/config/PaymentTermsFormPage'));
const PaymentTermsOverviewPage = lazyWithRetry(() => import('@/views/config/PaymentTermsOverviewPage'));
const RemindersPage = lazyWithRetry(() => import('@/views/config/RemindersPage'));
const RemindersFormPage = lazyWithRetry(() => import('@/views/config/RemindersFormPage'));
const ForwarderTrackContainerPage = lazyWithRetry(() => import('@/views/config/ForwarderTrackContainerPage'));
const ForwarderTrackContainerFormPage = lazyWithRetry(() => import('@/views/config/ForwarderTrackContainerFormPage'));
const ForwarderTrackContainerOverviewPage = lazyWithRetry(() => import('@/views/config/ForwarderTrackContainerOverviewPage'));

// Placeholder components for other routes
const PlaceholderPage = ({ title }: { title: string }) => (
  <div className="flex flex-col items-center justify-center h-[60vh] text-muted-foreground animate-in fade-in slide-in-from-bottom-4 duration-500">
    <div className="bg-muted p-6 rounded-full mb-6">
      <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin opacity-20" />
    </div>
    <h2 className="text-2xl font-semibold mb-2 text-slate-800">{title}</h2>
    <p className="text-slate-500">This module is currently under development.</p>
  </div>
);

const LoadingPage = () => (
  <div className="flex items-center justify-center h-[60vh]">
    <div className="flex flex-col items-center gap-4">
      <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      <p className="text-sm font-medium text-slate-500">Loading module...</p>
    </div>
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingPage />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegistrationPage />} />
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="store-trading-dashboard" element={<StoreTradingDashboardPage />} />
            <Route path="customer-overview" element={<CustomerOverviewPage />} />
            <Route path="supplier-overview" element={<SupplierOverviewPage />} />

            {/* Marketing Routes */}
            <Route path="marketing">
              <Route path="dashboard" element={<MarketingDashboardPage />} />
              <Route path="leads" element={<LeadsPage />} />
              <Route path="leads/create" element={<LeadCreatePage />} />
              <Route path="leads/overview/:id" element={<LeadOverviewPage />} />
              <Route path="leads/edit/:id" element={<LeadCreatePage />} />

              <Route path="accounts" element={<AccountsPage />} />
              <Route path="accounts/create" element={<AccountFormPage />} />
              <Route path="accounts/edit/:id" element={<AccountFormPage />} />
              <Route path="accounts/overview/:id" element={<AccountOverviewPage />} />
              <Route path="contacts" element={<ContactsPage />} />
              <Route path="contacts/create" element={<ContactCreatePage />} />
              <Route path="contacts/edit/:id" element={<ContactCreatePage />} />
              <Route path="opportunities" element={<OpportunitiesPage />} />
              <Route path="opportunities/create" element={<OpportunityCreatePage />} />
              <Route path="opportunities/edit/:id" element={<OpportunityCreatePage />} />
              <Route path="opportunities/overview/:id" element={<OpportunityOverviewPage />} />
              <Route path="deals" element={<OpportunitiesPage />} />
              <Route path="deals/create" element={<OpportunityCreatePage />} />
              <Route path="deals/edit/:id" element={<OpportunityCreatePage />} />
              <Route path="deals/overview/:id" element={<OpportunityOverviewPage />} />
              <Route path="campaigns" element={<CampaignManagementPage />} />
              <Route path="" element={<Navigate to="/marketing/dashboard" replace />} />
            </Route>

            {/* DATEV Routes */}
            <Route path="datev">
              <Route path="enquiry" element={<DatevEnquiryPage />} />
              <Route path="enquiry/create" element={<DatevEnquiryCreatePage />} />
              <Route path="enquiry/edit/:id" element={<DatevEnquiryEditPage />} />
              <Route path="enquiry/overview/:id" element={<DatevEnquiryOverviewPage />} />
              <Route path="" element={<Navigate to="/datev/enquiry" replace />} />
              <Route path="*" element={<PlaceholderPage title="DATEV Module" />} />
            </Route>

            {/* Trading Routes */}
            <Route path="trading">
              <Route path="enquiry" element={<TradingEnquiryPage />} />
              <Route path="rfq" element={<TradingRFQPage />} />
              <Route path="enquiry/create" element={<TradingEnquiryCreatePage />} />
              <Route path="enquiry/edit/:id" element={<TradingEnquiryEditPage />} />
              <Route path="customer-offer" element={<TradingCustomerOfferPage />} />
              <Route path="customer-offer/create" element={<TradingCustomerOfferCreatePage />} />
              <Route path="customer-offer/edit/:id" element={<TradingCustomerOfferEditPage />} />
              <Route path="customer-order" element={<TradingCustomerOrderPage />} />
              <Route path="customer-order/create" element={<TradingCustomerOrderCreatePage />} />
              <Route path="customer-order/edit/:id" element={<TradingCustomerOrderCreatePage />} />
              <Route path="customer-order/print/:id" element={<TradingCustomerOrderPrintPage />} />
              <Route path="customer-order/print" element={<TradingCustomerOrderPrintPage />} />
              <Route path="supplier-offer" element={<TradingSupplierOfferPage />} />
              <Route path="supplier-offer/create" element={<TradingSupplierOfferCreatePage />} />
              <Route path="supplier-offer/edit/:id" element={<TradingSupplierOfferCreatePage />} />
              <Route path="price-list" element={<TradingSupplierPriceListPage />} />
              <Route path="price-list/create" element={<TradingSupplierPriceListCreatePage />} />
              <Route path="price-list/edit/:id" element={<TradingSupplierPriceListCreatePage />} />
              <Route path="supplier-po" element={<TradingSupplierPOPage />} />
              <Route path="supplier-po/create" element={<TradingSupplierPOCreatePage />} />
              <Route path="supplier-po/edit/:id" element={<TradingSupplierPOCreatePage />} />
              <Route path="supplier-po/print/:id" element={<TradingSupplierPOPrintPage />} />
              <Route path="supplier-po/print" element={<TradingSupplierPOPrintPage />} />
              <Route path="packing-list" element={<TradingPackingListPage />} />
              <Route path="packing-list/create" element={<TradingPackingListCreatePage />} />
              <Route path="packing-list/edit/:id" element={<TradingPackingListCreatePage />} />
              <Route path="packing-list/print/:id" element={<TradingPackingListPrintPage />} />
              <Route path="packing-list/print" element={<TradingPackingListPrintPage />} />
              <Route path="schedule" element={<TradingSchedulePage />} />
              <Route path="schedule/create" element={<TradingScheduleCreatePage />} />
              <Route path="schedule/edit/:id" element={<TradingScheduleCreatePage />} />
              <Route path="shipment-details" element={<TradingShipmentDetailsPage />} />
              <Route path="shipment-details/create" element={<TradingShipmentDetailsCreatePage />} />
              <Route path="shipment-details/edit/:id" element={<TradingShipmentDetailsCreatePage />} />
              <Route path="shipment-details/overview/:id" element={<TradingShipmentDetailsOverviewPage />} />
              <Route path="shipment-details/print-debit-note/:id" element={<TradingShipmentDebitNotePrintPage />} />
              <Route path="invoice-one-one" element={<TradingOneOneInvoicePage />} />
              <Route path="invoice-one-one/create" element={<TradingOneOneInvoiceCreatePage />} />
              <Route path="invoice-one-one/edit/:id" element={<TradingOneOneInvoiceCreatePage />} />
              <Route path="invoice-one-one/print" element={<TradingOneOneInvoicePrintPage />} />
              <Route path="invoice-one-one/print/:id" element={<TradingOneOneInvoicePrintPage />} />
              <Route path="enquiry/overview/:id" element={<TradingEnquiryOverviewPage />} />
              <Route path="customer-offer/overview/:id" element={<TradingCustomerOfferOverviewPage />} />
              <Route path="customer-order/overview/:id" element={<TradingCustomerOrderOverviewPage />} />
              <Route path="supplier-offer/overview/:id" element={<TradingSupplierOfferOverviewPage />} />
              <Route path="price-list/overview/:id" element={<TradingSupplierPriceListOverviewPage />} />
              <Route path="supplier-po/overview/:id" element={<TradingSupplierPOOverviewPage />} />
              <Route path="packing-list/overview/:id" element={<TradingPackingListOverviewPage />} />
              <Route path="schedule/overview/:id" element={<TradingScheduleOverviewPage />} />
              <Route path="shipment-details/overview/:id" element={<TradingShipmentDetailsOverviewPage />} />
              <Route path="invoice-one-one/overview/:id" element={<TradingOneOneInvoiceOverviewPage />} />
              <Route path="payment" element={<TradingPaymentPage />} />
              <Route path="payment/create" element={<TradingPaymentCreatePage />} />
              <Route path="payment/edit/:id" element={<TradingPaymentCreatePage />} />
              <Route path="payment/overview/:id" element={<TradingPaymentOverviewPage />} />
              <Route path="*" element={<PlaceholderPage title="Trading Module" />} />
            </Route>

            {/* Redirect old Analytics Routes to reports layout */}
            <Route path="analytics">
              <Route path="executive" element={<Navigate to="/reports/executive" replace />} />
              <Route path="sales" element={<Navigate to="/reports/sales" replace />} />
              <Route path="product" element={<Navigate to="/reports/product" replace />} />
              <Route path="customer" element={<Navigate to="/reports/customer" replace />} />
              <Route path="profitability" element={<Navigate to="/reports/profitability" replace />} />
              <Route path="inventory" element={<Navigate to="/reports/inventory" replace />} />
              <Route path="collection" element={<Navigate to="/reports/collection" replace />} />
              <Route path="employee" element={<Navigate to="/reports/employee" replace />} />
              <Route path="branch" element={<Navigate to="/reports/branch" replace />} />
              <Route path="forecast" element={<Navigate to="/reports/forecast" replace />} />
              <Route path="" element={<Navigate to="/reports" replace />} />
            </Route>

            {/* Store Routes */}
            <Route path="store">
              <Route path="enquiry" element={<StoreEnquiryPage />} />
              <Route path="rfq" element={<StoreRFQPage />} />
              <Route path="enquiry/create" element={<StoreEnquiryCreatePage />} />
              <Route path="enquiry/edit/:id" element={<StoreEnquiryCreatePage />} />
              <Route path="enquiry/overview/:id" element={<StoreEnquiryOverviewPage />} />

              <Route path="customer-offer" element={<StoreCustomerOfferPage />} />
              <Route path="customer-offer/create" element={<StoreCustomerOfferCreatePage />} />
              <Route path="customer-offer/edit/:id" element={<StoreCustomerOfferCreatePage />} />
              <Route path="customer-offer/overview/:id" element={<StoreCustomerOfferOverviewPage />} />

              <Route path="supplier-offer" element={<StoreSupplierOfferPage />} />
              <Route path="supplier-offer/create" element={<StoreSupplierOfferCreatePage />} />
              <Route path="supplier-offer/edit/:id" element={<StoreSupplierOfferCreatePage />} />
              <Route path="supplier-offer/overview/:id" element={<StoreSupplierOfferOverviewPage />} />

              <Route path="price-list" element={<StoreSupplierPriceListPage />} />
              <Route path="price-list/create" element={<StoreSupplierPriceListCreatePage />} />
              <Route path="price-list/edit/:id" element={<StoreSupplierPriceListCreatePage />} />
              <Route path="price-list/overview/:id" element={<StoreSupplierPriceListOverviewPage />} />

              <Route path="order" element={<StoreOrderPage />} />
              <Route path="order/create" element={<StoreOrderCreatePage />} />
              <Route path="order/edit/:id" element={<StoreOrderCreatePage />} />
              <Route path="order/overview/:id" element={<StoreOrderOverviewPage />} />
              <Route path="order/print/:id" element={<StoreOrderPrintPage />} />
              <Route path="order/print" element={<StoreOrderPrintPage />} />

              <Route path="purchase-order" element={<StorePurchaseOrderPage />} />
              <Route path="purchase-order/create" element={<StorePurchaseOrderCreatePage />} />
              <Route path="purchase-order/edit/:id" element={<StorePurchaseOrderCreatePage />} />
              <Route path="purchase-order/overview/:id" element={<StorePurchaseOrderOverviewPage />} />
              <Route path="purchase-order/print/:id" element={<StorePurchaseOrderPrintPage />} />
              <Route path="purchase-order/print" element={<StorePurchaseOrderPrintPage />} />

              <Route path="schedule" element={<StoreSchedulePage />} />
              <Route path="schedule/create" element={<StoreScheduleCreatePage />} />
              <Route path="schedule/edit/:id" element={<StoreScheduleCreatePage />} />
              <Route path="schedule/overview/:id" element={<StoreScheduleOverviewPage />} />

              <Route path="packing-list" element={<StorePackingListPage />} />
              <Route path="packing-list/create" element={<StorePackingListCreatePage />} />
              <Route path="packing-list/edit/:id" element={<StorePackingListCreatePage />} />
              <Route path="packing-list/overview/:id" element={<StorePackingListOverviewPage />} />
              <Route path="packing-list/print/:id" element={<StorePackingListPrintPage />} />
              <Route path="packing-list/print" element={<StorePackingListPrintPage />} />

              <Route path="credit-note" element={<StoreCreditNotePage />} />
              <Route path="credit-note/create" element={<StoreCreditNoteCreatePage />} />
              <Route path="credit-note/edit/:id" element={<StoreCreditNoteCreatePage />} />
              <Route path="credit-note/overview/:id" element={<StoreCreditNoteOverviewPage />} />

              <Route path="supplier-schedule" element={<SupplierSchedulePage />} />
              <Route path="supplier-schedule/create" element={<SupplierScheduleCreatePage />} />
              <Route path="supplier-schedule/edit/:id" element={<SupplierScheduleCreatePage />} />
              <Route path="supplier-schedule/overview/:id" element={<SupplierScheduleOverviewPage />} />

              <Route path="shipment" element={<ShipmentPage />} />
              <Route path="shipment/create" element={<ShipmentCreatePage />} />
              <Route path="shipment/edit/:id" element={<ShipmentCreatePage />} />
              <Route path="shipment/overview/:id" element={<StoreShipmentOverviewPage />} />
              <Route path="shipment/print/:id" element={<StoreShipmentPrintPage />} />
              <Route path="shipment/print" element={<StoreShipmentPrintPage />} />

              <Route path="gi" element={<GoodsInwardPage />} />
              <Route path="gi/create" element={<GoodsInwardCreatePage />} />
              <Route path="gi/edit/:id" element={<GoodsInwardCreatePage />} />
              <Route path="gi/overview/:id" element={<StoreGoodsInwardOverviewPage />} />

              <Route path="transfer" element={<ItemTransferPage />} />
              <Route path="transfer/create" element={<ItemTransferCreatePage />} />
              <Route path="transfer/edit/:id" element={<ItemTransferCreatePage />} />
              <Route path="transfer/overview/:id" element={<StoreItemTransferOverviewPage />} />

              <Route path="invoice">
                <Route index element={<StoreOneManyInvoicePage />} />
                <Route path="create" element={<StoreOneManyInvoiceCreatePage />} />
                <Route path="edit/:id" element={<StoreOneManyInvoiceCreatePage />} />
                <Route path="overview/:id" element={<StoreOneManyInvoiceOverviewPage />} />
                <Route path="print/:id" element={<StoreOneManyInvoicePrintPage />} />
                <Route path="print" element={<StoreOneManyInvoicePrintPage />} />
              </Route>
              <Route path="invoice-one-many/print/:id" element={<StoreOneManyInvoicePrintPage />} />
              <Route path="invoice-one-many/print" element={<StoreOneManyInvoicePrintPage />} />

              <Route path="payment">
                <Route index element={<StorePaymentPage />} />
                <Route path="create" element={<StorePaymentCreatePage />} />
                <Route path="edit/:id" element={<StorePaymentCreatePage />} />
                <Route path="overview/:id" element={<StorePaymentOverviewPage />} />
              </Route>

              <Route path="yep">
                <Route index element={<StoreYepPage />} />
                <Route path="create" element={<StoreYepCreatePage />} />
                <Route path="edit/:id" element={<StoreYepCreatePage />} />
                <Route path="overview/:id" element={<StoreYepOverviewPage />} />
              </Route>

              <Route path="stock-adjustment">
                <Route index element={<StockAdjustmentPage />} />
                <Route path="create" element={<StockAdjustmentCreatePage />} />
                <Route path="edit/:id" element={<StockAdjustmentCreatePage />} />
                <Route path="overview/:id" element={<StockAdjustmentOverviewPage />} />
              </Route>

              <Route path="reconciliation">
                <Route index element={<StoreReconciliationPage />} />
                <Route path="create" element={<StoreReconciliationCreatePage />} />
                <Route path="edit/:id" element={<StoreReconciliationCreatePage />} />
                <Route path="overview/:id" element={<StoreReconciliationOverviewPage />} />
              </Route>

              <Route path="*" element={<PlaceholderPage title="Store Module" />} />

            </Route>

            <Route path="yep" element={<Navigate to="/store/transfer" replace />} />

            {/* Inspection Routes */}
            <Route path="inspection">
              <Route path="dashboard" element={<InspectionDashboardPage />} />
              <Route path="list" element={<InspectionListPage />} />
              <Route path="create" element={<InspectionCreatePage />} />
              <Route path="edit/:id" element={<InspectionCreatePage />} />
              <Route path="overview/:id" element={<InspectionOverviewPage />} />
              <Route path="" element={<Navigate to="/inspection/dashboard" replace />} />
            </Route>

            {/* Mail Routes */}
            <Route path="mail">
              <Route path=":subPage" element={<MailPage />} />
              <Route path="" element={<Navigate to="/mail/inbox" replace />} />
            </Route>

            {/* Calendar Routes */}
            <Route path="calendars">
              <Route path="schedule" element={<ScheduleCalendarPage />} />
              <Route path="shipment" element={<ShipmentCalendarPage />} />
              <Route path="documents" element={<DocumentCalendarPage />} />
              <Route path="" element={<Navigate to="/calendars/schedule" replace />} />
            </Route>

            {/* Assignment Routes */}
            <Route path="assignment" element={<AssignmentPage />} />
            <Route path="task-status" element={<TaskStatusPage />} />

            {/* Approvals Routes */}
            <Route path="approvals">
              <Route index element={<AdmissionApprovalsPage />} />
              <Route path="admission" element={<AdmissionApprovalsPage />} />
              <Route path="document/:id" element={<DocumentApprovalsPage />} />
              <Route path="document" element={<DocumentApprovalsPage />} />
              <Route path="verification-details/:id" element={<VerificationDetailsPage />} />
              <Route path="verification-details" element={<VerificationDetailsPage />} />
            </Route>

            {/* Complaints Routes */}
            <Route path="complaints">
              <Route index element={<ComplaintsListPage />} />
              <Route path="dashboard" element={<ComplaintDashboardPage />} />
              <Route path="list" element={<ComplaintsListPage />} />
              <Route path="create" element={<ComplaintCreatePage />} />
              <Route path="edit/:id" element={<ComplaintEditPage />} />
              <Route path="overview/:id" element={<ComplaintOverviewPage />} />
            </Route>

            {/* Task Management Routes */}
            <Route path="task-management">
              <Route path="list" element={<TaskListPage />} />
              <Route path="create" element={<TaskFormPage />} />
              <Route path="new" element={<TaskFormPage />} />
              <Route path="edit/:id" element={<TaskFormPage />} />
              <Route path="overview/:id" element={<TaskOverviewPage />} />
              <Route path="calendar" element={<TaskCalendarPage />} />
              <Route path="status" element={<TaskManagementStatusPage />} />
              <Route path="overdue" element={<Navigate to="/task-management/list" replace />} />
              <Route index element={<Navigate to="list" replace />} />
            </Route>
            <Route path="task management/*" element={<Navigate to="/task-management/calendar" replace />} />
            <Route path="task management" element={<Navigate to="/task-management/calendar" replace />} />
            <Route path="assignment" element={<Navigate to="/task-management/list" replace />} />
            <Route path="task-status" element={<Navigate to="/task-management/status" replace />} />


            {/* Customer Routes */}
            <Route path="customer" element={<CustomerProfilePage />} />
            <Route path="customer/:code" element={<CustomerProfilePage />} />

            {/* Supplier Routes */}
            <Route path="supplier" element={<SupplierProfilePage />} />

            {/* Other Routes */}
            <Route path="inventory" element={<Inventory />} />
            <Route path="calendars/*" element={<PlaceholderPage title="Calendars" />} />
            <Route path="reports" element={<ReportsLayout />}>
              <Route index element={<Navigate to="booking" replace />} />

              {/* Reports submenus */}
              <Route path="booking" element={<BookingDetailsPage />} />
              <Route path="all-schedule" element={<AllScheduleDetailsPage />} />
              <Route path="pending-schedule" element={<PendingSchedulePage />} />
              <Route path="shipment" element={<ShipmentDetailsReportPage />} />
              <Route path="shipment-order-tracker" element={<ShipmentOrderStatusTrackerPage />} />
              <Route path="supplier-open-order-status" element={<SupplierOpenOrderStatusPage />} />
              <Route path="customer-open-order-status" element={<CustomerOpenOrderStatusPage />} />
              <Route path="shipment-pending" element={<PendingShipmentDetailsPage />} />
              <Route path="commission-receipt" element={<CommissionReceiptPage />} />
              <Route path="commission-pending" element={<PendingCommissionPage />} />
              <Route path="po-status" element={<SupplierPOStatusPage />} />
              <Route path="stock-summary" element={<StockSummaryPage />} />
              <Route path="stock-qty" element={<CheckStockQtyPage />} />
              <Route path="article-reports" element={<ArticleReportPage />} />
              <Route path="stock-adjustment" element={<StockAdjustmentReportPage />} />

              {/* Analytics submenus under reports */}
              <Route path="executive" element={<ExecutiveDashboardPage />} />
              <Route path="sales" element={<SalesAnalyticsPage />} />
              <Route path="product" element={<ProductAnalyticsPage />} />
              <Route path="customer" element={<CustomerAnalyticsPage />} />
              <Route path="profitability" element={<ProfitabilityAnalyticsPage />} />
              <Route path="inventory" element={<InventoryAnalyticsPage />} />
              <Route path="collection" element={<CollectionAnalyticsPage />} />
              <Route path="employee" element={<EmployeePerformancePage />} />
              <Route path="branch" element={<BranchAnalyticsPage />} />
              <Route path="forecast" element={<ForecastAnalyticsPage />} />

              <Route path="*" element={<PlaceholderPage title="Reports" />} />
            </Route>
            {/* Redirect old article-reports path to reports layout */}
            <Route path="article-reports" element={<Navigate to="/reports/article-reports" replace />} />

            {/* Admin Routes (Protected with AdminRouteGuard) */}
            <Route path="admin" element={<AdminRouteGuard />}>
              <Route path="system-setup" element={<SystemSetupPage />} />
              <Route path="doc-setup" element={<DocumentSetupPage />} />
              <Route path="doc-setup/create" element={<Navigate to="/admin/doc-setup" replace />} />
              <Route path="doc-setup/edit/:id" element={<DocumentSetupFormPage />} />
              <Route path="roles" element={<RolesPrivilegesPage />} />
              <Route path="roles/create" element={<RolesPrivilegesFormPage />} />
              <Route path="roles/edit/:id" element={<RolesPrivilegesFormPage />} />
              <Route path="roles/overview/:id" element={<RolesPrivilegesOverviewPage />} />
              <Route path="user-master" element={<UserMasterPage />} />
              <Route path="user-master/create" element={<UserMasterFormPage />} />
              <Route path="user-master/edit/:id" element={<UserMasterFormPage />} />
              <Route path="user-master/overview/:id" element={<UserMasterOverviewPage />} />
              <Route path="print-template" element={<PrintTemplatePage />} />
              <Route path="print-template/create" element={<PrintTemplateFormPage />} />
              <Route path="print-template/edit/:id" element={<PrintTemplateFormPage />} />
              <Route path="print-template/overview/:id" element={<PrintTemplateOverviewPage />} />
              <Route path="notification-rule" element={<WorkflowPage workflowType="NOTIFICATION" />} />
              <Route path="notification-rule/create" element={<WorkflowCreatePage defaultWorkflowType="NOTIFICATION" />} />
              <Route path="notification-rule/edit/:id" element={<WorkflowCreatePage defaultWorkflowType="NOTIFICATION" />} />
              <Route path="notification-rule/overview/:id" element={<WorkflowOverviewPage workflowType="NOTIFICATION" />} />
              <Route path="approval-rule" element={<WorkflowPage workflowType="APPROVAL" />} />
              <Route path="approval-rule/create" element={<WorkflowCreatePage defaultWorkflowType="APPROVAL" />} />
              <Route path="approval-rule/edit/:id" element={<WorkflowCreatePage defaultWorkflowType="APPROVAL" />} />
              <Route path="approval-rule/overview/:id" element={<WorkflowOverviewPage workflowType="APPROVAL" />} />
              <Route path="workflow/overview/:id" element={<WorkflowOverviewPage />} />
              <Route path="notification-workflow" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="approval-workflow" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="workflow" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="workflow/create" element={<Navigate to="/admin/notification-rule/create" replace />} />
              <Route path="notifications" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notifications/notification-rule" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notifications/notification-rule/create" element={<Navigate to="/admin/notification-rule/create" replace />} />
              <Route path="notifications/notification-rule/edit/:id" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notifications/notification-name" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notification-name" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notifications/notification-event" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notification-event" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notifications/notification-recipient" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notification-recipient" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notifications/notification-condition" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notification-condition" element={<Navigate to="/admin/notification-rule" replace />} />
              <Route path="notifications/notification-log" element={<NotificationLogPage />} />
              <Route path="notification-log" element={<Navigate to="/admin/notifications/notification-log" replace />} />
              <Route path="approvals" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approvals/approval-event" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approval-event" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approvals/approval-name" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approval-name" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approvals/approval-rule" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approvals/approval-rule/create" element={<Navigate to="/admin/approval-rule/create" replace />} />
              <Route path="approvals/approval-rule/edit/:id" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approvals/approval-approver" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approval-approver" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approvals/approval-condition" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approval-condition" element={<Navigate to="/admin/approval-rule" replace />} />
              <Route path="approvals/approval-log" element={<ApprovalLogPage />} />
              <Route path="approval-log" element={<Navigate to="/admin/approvals/approval-log" replace />} />
              <Route path="lookup-management" element={<LookupManagementPage />} />
            </Route>

            {/* Config Routes */}
            <Route path="config">
              <Route path="sales-org" element={<SalesOrganizationPage />} />
              <Route path="sales-org/create" element={<SalesOrganizationFormPage />} />
              <Route path="sales-org/edit/:id" element={<SalesOrganizationFormPage />} />
              <Route path="sales-org/overview/:id" element={<SalesOrganizationOverviewPage />} />
              <Route path="sales-target" element={<SalesTargetPage />} />
              <Route path="sales-target/create" element={<SalesTargetFormPage />} />
              <Route path="sales-target/edit/:id" element={<SalesTargetFormPage />} />
              <Route path="sales-target/overview/:id" element={<SalesTargetOverviewPage />} />
              <Route path="payment-terms" element={<PaymentTermsPage />} />
              <Route path="payment-terms/create" element={<PaymentTermsFormPage />} />
              <Route path="payment-terms/edit/:id" element={<PaymentTermsFormPage />} />
              <Route path="payment-terms/overview/:id" element={<PaymentTermsOverviewPage />} />
              <Route path="company-master" element={<CompanyMasterPage />} />
              <Route path="company-master/create" element={<CompanyMasterFormPage />} />
              <Route path="company-master/edit/:id" element={<CompanyMasterFormPage />} />
              <Route path="company-master/overview/:id" element={<CompanyMasterOverviewPage />} />
              <Route path="product" element={<ProductMasterPage />} />
              <Route path="store-master" element={<StoreMasterPage />} />
              <Route path="store-master/create" element={<StoreMasterFormPage />} />
              <Route path="store-master/edit/:id" element={<StoreMasterFormPage />} />
              <Route path="store-master/overview/:id" element={<StoreMasterOverviewPage />} />
              <Route path="product-catalog" element={<ProductCatalogPage />} />
              <Route path="product-catalog/create" element={<ProductCatalogFormPage />} />
              <Route path="product-catalog/edit/:id" element={<ProductCatalogFormPage />} />
              <Route path="product-catalog/overview/:id" element={<ProductCatalogOverviewPage />} />
              <Route path="reminders" element={<RemindersPage />} />
              <Route path="reminders/create" element={<RemindersFormPage />} />
              <Route path="reminders/edit/:id" element={<RemindersFormPage />} />
              <Route path="forwarder-track-container" element={<ForwarderTrackContainerPage />} />
              <Route path="forwarder-track-container/create" element={<ForwarderTrackContainerFormPage />} />
              <Route path="forwarder-track-container/edit/:id" element={<ForwarderTrackContainerFormPage />} />
              <Route path="forwarder-track-container/overview/:id" element={<ForwarderTrackContainerOverviewPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
