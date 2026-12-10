import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { Button } from '@/components/ui/button';
import {
  ArrowLeft,
  FileText,
  User,
  Calendar,
  Tag,
  Edit3,
  CheckCircle2,
  Clock,
  CreditCard,
  Printer,
  DollarSign,
  Building2
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { tradingPaymentService } from '@/services/trading/tradingPaymentService';
import { format } from 'date-fns';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';
import { TradingTransactionWorkflowTimeline } from '@/components/trading/TradingTransactionWorkflowTimeline';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function TradingPaymentOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  // Load payment details (GET /tradingapp/tblinvoicepaymenttrading/?id={ip_id})
  const { data: rawData, isLoading } = useQuery({
    queryKey: ['tradingPayment', id],
    queryFn: () => tradingPaymentService.getPaymentById(id!),
    enabled: !!id,
  });

  const payment = useMemo(() => {
    if (!rawData) return null;
    const data = rawData.data !== undefined ? rawData.data : rawData;
    if (data && typeof data === 'object' && Array.isArray(data.results)) {
      return data.results[0] || null;
    }
    if (Array.isArray(data)) {
      return data[0] || null;
    }
    return data;
  }, [rawData]);

  const autogenCode = useMemo(
    () => resolveDocumentTransactionCode(payment, [payment?.ip_code, payment?.payment_no, payment?.code], id),
    [payment, id]
  );

  // Load transaction workflow (/api/tradingapp/transaction-workflow/{id}/?type=payment)
  const { data: workflowRes, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingPaymentWorkflow', autogenCode],
    queryFn: () => tradingPaymentService.getTransactionWorkflow(autogenCode!, 'payment'),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'payment', payment);

  const pCode = useMemo(() => {
    return payment?.ip_code || payment?.payment_no || `IP-${id}`;
  }, [payment, id]);

  const invoiceInfo = useMemo(() => {
    if (!payment?.ip_invoice_id) return 'N/A';
    if (typeof payment.ip_invoice_id === 'object') {
      return payment.ip_invoice_id.otoi_code || payment.ip_invoice_id.code || `INV-${payment.ip_invoice_id.id}`;
    }
    return `INV-${payment.ip_invoice_id}`;
  }, [payment]);

  const customerName = useMemo(() => {
    if (!payment?.ip_customer_id) return 'N/A';
    if (typeof payment.ip_customer_id === 'object') {
      return payment.ip_customer_id.com_displayname || payment.ip_customer_id.com_name || payment.ip_customer_id.name || 'N/A';
    }
    return `Customer #${payment.ip_customer_id}`;
  }, [payment]);

  const createdByName = useMemo(() => {
    if (!payment?.created_by) return 'System Admin';
    if (typeof payment.created_by === 'object') {
      return `${payment.created_by.first_name || ''} ${payment.created_by.last_name || ''}`.trim() || payment.created_by.username || 'System';
    }
    return `User #${payment.created_by}`;
  }, [payment]);

  const formattedPaymentDate = useMemo(() => {
    const d = payment?.ip_payment_date || payment?.created_date;
    if (!d) return 'N/A';
    return format(new Date(d), 'dd/MM/yyyy');
  }, [payment]);

  if (isLoading) {
    return (
      <div className="p-8 text-center text-slate-500 font-medium animate-pulse">
        Loading payment details...
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1400px] mx-auto">
      {/* Breadcrumbs */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink onClick={() => navigate('/trading/payment')} className="cursor-pointer">
              Trading
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink onClick={() => navigate('/trading/payment')} className="cursor-pointer">
              Payment
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{pCode}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate('/trading/payment')}
            className="h-9 w-9 border-slate-200 dark:border-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {pCode}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                {payment?.ip_status || 'Pending'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Invoice Payment Specification Overview
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/trading/payment/edit/${id}`)}
            className="h-9 text-xs gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Payment</span>
          </Button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab('OVERVIEW')}
          className={cn(
            "px-4 py-2.5 text-xs font-semibold border-b-2 transition-all",
            activeTab === 'OVERVIEW'
              ? "border-rose-500 text-rose-600 dark:text-rose-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          )}
        >
          OVERVIEW
        </button>
        <button
          onClick={() => setActiveTab('TRANSACTION')}
          className={cn(
            "px-4 py-2.5 text-xs font-semibold border-b-2 transition-all",
            activeTab === 'TRANSACTION'
              ? "border-rose-500 text-rose-600 dark:text-rose-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          )}
        >
          TRANSACTION
        </button>
        <button
          onClick={() => setActiveTab('HISTORY')}
          className={cn(
            "px-4 py-2.5 text-xs font-semibold border-b-2 transition-all",
            activeTab === 'HISTORY'
              ? "border-rose-500 text-rose-600 dark:text-rose-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          )}
        >
          HISTORY
        </button>
        {hasApprovalTab && (
          <button
            onClick={() => setActiveTab('APPROVAL_STATUS')}
            className={cn(
              "px-4 py-2.5 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 cursor-pointer",
              activeTab === 'APPROVAL_STATUS'
                ? "border-rose-500 text-rose-600 dark:text-rose-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            )}
          >
            APPROVAL STATUS
            {approvalData?.current_status === 'PENDING' && (
              <span className={cn("h-2 w-2 rounded-full", approvalData?.can_approve ? "bg-blue-500 animate-pulse" : "bg-amber-500")} />
            )}
          </button>
        )}
      </div>

      {/* Tab Contents */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* Master Details Grid Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800 pb-3 mb-4 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-rose-500" />
              GENERAL PAYMENT SPECIFICATIONS
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  PAYMENT REFERENCE CODE
                </span>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {pCode}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  INVOICE CODE
                </span>
                <p className="text-sm font-bold text-rose-600 dark:text-rose-400 uppercase">
                  {invoiceInfo}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  CUSTOMER
                </span>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {customerName}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  PAYMENT DATE
                </span>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {formattedPaymentDate}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  TOTAL AMOUNT
                </span>
                <p className="text-base font-bold text-rose-600 dark:text-rose-400">
                  ₹{Number(payment?.ip_amount || payment?.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  PAYMENT MODE
                </span>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 uppercase">
                  {payment?.ip_payment_mode || 'N/A'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  TRANSACTION / UTR NO
                </span>
                <p className="text-sm font-mono text-slate-800 dark:text-slate-200">
                  {payment?.ip_reference_no || 'N/A'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  BANK NAME
                </span>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 uppercase">
                  {payment?.ip_bank_name || 'N/A'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  FINANCIAL APPROVAL
                </span>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 uppercase">
                  {payment?.ip_approval === 1 ? 'APPROVED' : (payment?.ip_approval === -1 ? 'REJECTED' : 'PENDING 0')}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  CREATED BY
                </span>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 uppercase">
                  {createdByName}
                </p>
              </div>
            </div>

            {payment?.ip_remarks && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">
                  REMARKS
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-400 italic">
                  {payment.ip_remarks}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'TRANSACTION' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <TradingTransactionWorkflowTimeline workflowData={workflowRes?.data || workflowRes || payment} isLoading={isLoadingWorkflow || isLoading} />
        </div>
      )}

      {activeTab === 'HISTORY' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <AuditLogViewer objectId={String(id)} moduleName="Trading" modelName="InvoicePayment" showControls={false} showModuleColumn={false} />
        </div>
      )}

      {activeTab === 'APPROVAL_STATUS' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <DocumentApprovalStatusTab
            module="trading"
            transactionId={autogenCode || id || ''}
            stageType="payment"
            approvalData={approvalData}
            isLoading={isApprovalLoading}
            isFetching={isApprovalFetching}
            onRefresh={refetchApprovalStatus}
            invalidateQueryKeys={[['tradingPayment', id], ['tradingPayments']]}
          />
        </div>
      )}
    </div>
  );
}
