import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, CreditCard, Building2, User, FileText, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { tradingPaymentService } from '@/services/trading/tradingPaymentService';
import { tradingOneOneInvoiceService } from '@/services/trading/tradingOneOneInvoiceService';
import { dropdownService } from '@/services/dropdownService';

export default function TradingPaymentCreatePage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();

  const initialValuesRef = useRef<any>(null);

  const [paymentCode, setPaymentCode] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState<number | string>(0);
  const [paymentMode, setPaymentMode] = useState('NEFT');
  const [referenceNo, setReferenceNo] = useState('');
  const [bankName, setBankName] = useState('');
  const [remarks, setRemarks] = useState('');
  const [status, setStatus] = useState('Pending');
  const [comKey, setComKey] = useState(1001);
  const [isLoadingInvoiceDetail, setIsLoadingInvoiceDetail] = useState(false);

  // Fetch customers for dropdown
  const { data: custData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers()
  });

  const customerOptions = useMemo(() => {
    const raw = custData?.data !== undefined ? custData.data : custData;
    const list = Array.isArray(raw)
      ? raw
      : (Array.isArray(raw?.results)
        ? raw.results
        : (Array.isArray(custData?.results) ? custData.results : []));

    return list.map((c: any, idx: number) => {
      const val = c.id !== undefined && c.id !== null
        ? c.id
        : (c.value !== undefined && c.value !== null
          ? c.value
          : (c.c_id !== undefined ? c.c_id : idx));
      const label = c.com_displayname || c.com_name || c.c_name || c.customer_name || c.display_name || c.company_name || c.c_company_name || c.name || c.label || `Customer #${val}`;
      return {
        label: String(label),
        value: String(val)
      };
    });
  }, [custData]);

  // Fetch invoices for dropdown filtered by selected Customer
  const { data: invoicesData, isLoading: isLoadingInvoices } = useQuery({
    queryKey: ['tradingInvoicesDropdown', customerId],
    queryFn: () => tradingPaymentService.getInvoicesDropdown(customerId, 'Trading'),
    enabled: !!customerId
  });

  // Load record if editing
  const { data: existingData } = useQuery({
    queryKey: ['tradingPaymentEdit', id],
    queryFn: () => tradingPaymentService.getPaymentById(id!),
    enabled: isEdit,
  });

  const existingInvoiceObj = useMemo(() => {
    if (!existingData) return null;
    const root = existingData.data !== undefined ? existingData.data : existingData;
    const rec = Array.isArray(root) ? root[0] : (root?.results ? root.results[0] : root);
    return rec?.ip_invoice_id && typeof rec.ip_invoice_id === 'object' ? rec.ip_invoice_id : null;
  }, [existingData]);

  const invoiceOptions = useMemo(() => {
    const list = Array.isArray(invoicesData)
      ? invoicesData
      : (Array.isArray(invoicesData?.data)
        ? invoicesData.data
        : (Array.isArray(invoicesData?.results)
          ? invoicesData.results
          : (Array.isArray(invoicesData?.data?.results) ? invoicesData.data.results : [])));

    const mapped = list.map((inv: any) => {
      const code = inv.invoice_code || inv.otoi_code || inv.otmi_code || inv.invoice_number || inv.invoice_no || inv.code || inv.inv_code || `INV-${inv.id}`;
      const custName = (inv.customer_name || inv.com_name || inv.com_displayname || inv.customer?.com_name || inv.customer?.com_displayname || '').trim();
      const parts = [code];
      if (custName) parts.push(custName);
      const total = inv.otoi_invoice_amount ?? inv.invoice_amount ?? inv.grand_total ?? inv.total_amount ?? inv.amount ?? inv.otoi_shipment_amount;
      if (total !== undefined && total !== null && total !== '') {
        parts.push(`₹${Number(total).toLocaleString()}`);
      }
      return {
        label: parts.join(' - ').replace(/[()]/g, '').toUpperCase(),
        value: String(inv.id),
        raw: inv
      };
    });

    if (invoiceId && !mapped.some((opt: any) => opt.value === String(invoiceId))) {
      const fallbackCode = existingInvoiceObj?.otoi_code || existingInvoiceObj?.otmi_code || existingInvoiceObj?.code || `INV #${invoiceId}`;
      mapped.unshift({
        label: String(fallbackCode).toUpperCase(),
        value: String(invoiceId),
        raw: existingInvoiceObj
      });
    }

    return mapped;
  }, [invoicesData, invoiceId, existingInvoiceObj]);

  const handleInvoiceChange = async (val: string) => {
    const selectedId = val || '';
    setInvoiceId(selectedId);

    if (!selectedId) {
      return;
    }

    // Immediate fallback from dropdown item raw payload if available
    const matchedOpt = invoiceOptions.find((opt: any) => String(opt.value) === String(selectedId));
    const optRaw = matchedOpt?.raw;
    const initialAmt = optRaw?.otoi_invoice_amount ?? optRaw?.invoice_amount ?? optRaw?.grand_total ?? optRaw?.total_amount ?? optRaw?.amount ?? optRaw?.otoi_shipment_amount;
    if (initialAmt !== undefined && initialAmt !== null && initialAmt !== '') {
      setAmount(initialAmt);
    }

    // Pass selected invoice id to get full invoice details and set payment amount
    try {
      setIsLoadingInvoiceDetail(true);
      const res = await tradingOneOneInvoiceService.getInvoiceById(selectedId);
      let invDetail = res?.data !== undefined ? res.data : res;
      if (invDetail?.results && Array.isArray(invDetail.results) && invDetail.results.length > 0) {
        invDetail = invDetail.results[0];
      } else if (Array.isArray(invDetail) && invDetail.length > 0) {
        invDetail = invDetail[0];
      }

      if (invDetail) {
        const invAmount = invDetail.otoi_invoice_amount ?? invDetail.invoice_amount ?? invDetail.grand_total ?? invDetail.total_amount ?? invDetail.amount ?? invDetail.otoi_shipment_amount;
        if (invAmount !== undefined && invAmount !== null && invAmount !== '') {
          setAmount(invAmount);
        }
      }
    } catch (err) {
      console.error('Failed to get invoice details by id:', err);
    } finally {
      setIsLoadingInvoiceDetail(false);
    }
  };

  useEffect(() => {
    if (isEdit && existingData) {
      const root = existingData.data !== undefined ? existingData.data : existingData;
      const rec = Array.isArray(root) ? root[0] : (root?.results ? root.results[0] : root);
      if (rec) {
        const pCodeVal = rec.ip_code || rec.code || rec.payment_no || `IP-${rec.id || id}`;
        setPaymentCode(pCodeVal);

        const invVal = rec.ip_invoice_id ? (typeof rec.ip_invoice_id === 'object' ? rec.ip_invoice_id.id : rec.ip_invoice_id) : '';
        if (invVal) setInvoiceId(String(invVal));

        const custVal = rec.ip_customer_id ? (typeof rec.ip_customer_id === 'object' ? rec.ip_customer_id.id : rec.ip_customer_id) : '';
        if (custVal) setCustomerId(String(custVal));

        const pDate = rec.ip_payment_date ? rec.ip_payment_date.split('T')[0] : new Date().toISOString().split('T')[0];
        setPaymentDate(pDate);

        const amt = rec.ip_amount !== undefined ? rec.ip_amount : 0;
        setAmount(amt);

        const pMode = rec.ip_payment_mode || 'NEFT';
        setPaymentMode(pMode);

        const refNo = rec.ip_reference_no || '';
        setReferenceNo(refNo);

        const bName = rec.ip_bank_name || '';
        setBankName(bName);

        const rem = rec.ip_remarks || '';
        setRemarks(rem);

        const st = rec.ip_status || 'Pending';
        setStatus(st);

        const ck = rec.com_key || 1001;
        setComKey(ck);

        // Store initial state snapshot for PATCH diff calculation
        initialValuesRef.current = {
          invoiceId: String(invVal),
          customerId: String(custVal),
          paymentDate: pDate,
          amount: amt,
          paymentMode: pMode,
          referenceNo: refNo,
          bankName: bName,
          remarks: rem,
          status: st
        };
      }
    }
  }, [isEdit, existingData]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!customerId) {
        throw new Error('Please select a Customer');
      }
      if (!invoiceId) {
        throw new Error('Please select an Invoice');
      }
      if (amount === '' || amount === undefined || Number(amount) < 0) {
        throw new Error('Payment Amount cannot be negative');
      }
      if (Number(amount) <= 0) {
        throw new Error('Please enter a valid Payment Amount greater than 0');
      }

      if (isEdit) {
        const initial = initialValuesRef.current;
        const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '1', 10);
        const payload: any = {
          last_updated_by: currentUserId,
          last_updated_date: new Date().toISOString()
        };
        const updatedFields: string[] = [];

        if (initial) {
          if (invoiceId && String(invoiceId) !== String(initial.invoiceId)) {
            payload.ip_invoice_id = Number(invoiceId);
            updatedFields.push('ip_invoice_id');
          }
          if (customerId !== undefined && String(customerId) !== String(initial.customerId)) {
            payload.ip_customer_id = customerId ? Number(customerId) : null;
            updatedFields.push('ip_customer_id');
          }
          if (paymentDate && paymentDate !== initial.paymentDate) {
            payload.ip_payment_date = paymentDate;
            updatedFields.push('ip_payment_date');
          }
          if (amount !== undefined && Number(amount) !== Number(initial.amount)) {
            payload.ip_amount = Number(amount);
            updatedFields.push('ip_amount');
          }
          if (paymentMode && paymentMode !== initial.paymentMode) {
            payload.ip_payment_mode = paymentMode;
            updatedFields.push('ip_payment_mode');
          }
          if ((referenceNo || '') !== (initial.referenceNo || '')) {
            payload.ip_reference_no = referenceNo || null;
            updatedFields.push('ip_reference_no');
          }
          if ((bankName || '') !== (initial.bankName || '')) {
            payload.ip_bank_name = bankName || null;
            updatedFields.push('ip_bank_name');
          }
          if ((remarks || '') !== (initial.remarks || '')) {
            payload.ip_remarks = remarks || null;
            updatedFields.push('ip_remarks');
          }
          if (status && status !== initial.status) {
            payload.ip_status = status;
            updatedFields.push('ip_status');
          }
        } else {
          payload.ip_invoice_id = Number(invoiceId);
          payload.ip_customer_id = customerId ? Number(customerId) : null;
          payload.ip_payment_date = paymentDate;
          payload.ip_amount = Number(amount);
          payload.ip_payment_mode = paymentMode;
          payload.ip_reference_no = referenceNo || null;
          payload.ip_bank_name = bankName || null;
          payload.ip_remarks = remarks || null;
          payload.ip_status = status;
        }

        if (updatedFields.length > 0) {
          if (!updatedFields.includes('last_updated_by')) updatedFields.push('last_updated_by');
          if (!updatedFields.includes('last_updated_date')) updatedFields.push('last_updated_date');
          payload.updated_fields = updatedFields;
        }

        return tradingPaymentService.updatePayment(id!, payload);
      }

      const payload = {
        ip_invoice_id: Number(invoiceId),
        ip_customer_id: customerId ? Number(customerId) : null,
        ip_payment_date: paymentDate,
        ip_amount: Number(amount),
        ip_payment_mode: paymentMode,
        ip_reference_no: referenceNo || null,
        ip_bank_name: bankName || null,
        ip_remarks: remarks || null,
        ip_status: status,
        com_key: comKey || 1001
      };

      return tradingPaymentService.createPayment(payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Payment updated successfully' : 'Payment created successfully');
      queryClient.invalidateQueries({ queryKey: ['tradingPayments'] });
      navigate('/trading/payment');
    },
    onError: (err: any) => {
      toast.error(err?.message || err?.response?.data?.message || 'Failed to save payment entry');
    }
  });

  return (
    <div className="p-6 space-y-6 max-w-[1200px] mx-auto">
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
            <BreadcrumbPage>{isEdit ? 'Edit Payment' : 'New Payment'}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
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
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {isEdit ? 'Edit Trading Payment Entry' : 'Create Invoice Payment'}
            </h1>
            <p className="text-xs text-slate-500">
              Enter payment details against invoice according to REST API specification
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/trading/payment')}
            className="h-9 text-xs"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            style={{ backgroundColor: primaryColor }}
            className="h-9 text-xs text-white gap-2 px-4 hover:opacity-90"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saveMutation.isPending ? 'Saving...' : 'Save Payment'}</span>
          </Button>
        </div>
      </div>

      {/* Master Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-rose-500" />
          INVOICE PAYMENT SPECIFICATIONS
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Payment Reference Code (Disabled/ReadOnly - Only shown in Edit mode) */}
          {isEdit && (
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                PAYMENT REFERENCE CODE
              </label>
              <Input
                value={paymentCode || `IP-${id}`}
                disabled
                readOnly
                className="h-9 text-xs bg-slate-100 dark:bg-slate-800/80 text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed font-mono"
              />
            </div>
          )}

          {/* Customer Select */}
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
              CUSTOMER <span className="text-rose-500">*</span>
            </label>
            <CustomSearchSelect
              options={customerOptions}
              value={customerId}
              onChange={(val) => {
                setCustomerId(val || '');
                setInvoiceId('');
              }}
              placeholder="SELECT CUSTOMER..."
              className="w-full h-9 text-xs"
            />
          </div>

          {/* Invoice Select */}
          <div className="col-span-1">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
              TRADING INVOICE <span className="text-rose-500">*</span>
            </label>
            <CustomSearchSelect
              options={invoiceOptions}
              value={invoiceId}
              onChange={handleInvoiceChange}
              placeholder={!customerId ? "SELECT CUSTOMER FIRST..." : (isLoadingInvoices ? "LOADING INVOICES..." : "SEARCH & SELECT INVOICE...")}
              disabled={!customerId || isLoadingInvoices}
              className="w-full h-9 text-xs"
            />
          </div>

          {/* Payment Date */}
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
              PAYMENT DATE <span className="text-rose-500">*</span>
            </label>
            <Input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          {/* Amount */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block">
                PAYMENT AMOUNT <span className="text-rose-500">*</span>
              </label>
              {isLoadingInvoiceDetail && (
                <span className="text-[10px] text-blue-500 font-medium animate-pulse">
                  Fetching invoice amount...
                </span>
              )}
            </div>
            <Input
              type="number"
              min="0"
              step="0.001"
              value={amount}
              onKeyDown={(e) => {
                if (e.key === '-' || e.key === 'Minus') {
                  e.preventDefault();
                }
              }}
              onPaste={(e) => {
                const pasteData = e.clipboardData.getData('text');
                if (pasteData.includes('-') || Number(pasteData) < 0) {
                  e.preventDefault();
                }
              }}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '') {
                  setAmount('');
                  return;
                }
                if (val.includes('-') || Number(val) < 0) {
                  return;
                }
                setAmount(val);
              }}
              placeholder="0.000"
              className="h-9 text-xs font-bold"
            />
            {amount !== '' && Number(amount) < 0 && (
              <p className="text-[11px] text-rose-500 font-medium mt-1">
                Payment amount cannot be negative
              </p>
            )}
          </div>

          {/* Payment Mode */}
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
              PAYMENT MODE <span className="text-rose-500">*</span>
            </label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs font-medium"
            >
              <option value="NEFT">NEFT</option>
              <option value="RTGS">RTGS</option>
              <option value="IMPS">IMPS</option>
              <option value="UPI">UPI</option>
              <option value="BANK TRANSFER">BANK TRANSFER</option>
              <option value="CHEQUE">CHEQUE</option>
              <option value="CASH">CASH</option>
              <option value="DD">DD</option>
              <option value="OTHER">OTHER</option>
            </select>
          </div>

          {/* Reference No */}
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
              TRANSACTION / UTR / REF NO.
            </label>
            <Input
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="E.G. UTR9876543210"
              className="h-9 text-xs"
            />
          </div>

          {/* Bank Name */}
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
              BANK NAME
            </label>
            <Input
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="E.G. HDFC BANK"
              className="h-9 text-xs"
            />
          </div>

          {/* Status */}
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
              STATUS
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs font-medium"
            >
              <option value="Pending">PENDING</option>
              <option value="Received">RECEIVED</option>
              <option value="Verified">VERIFIED</option>
              <option value="Rejected">REJECTED</option>
              <option value="Cancelled">CANCELLED</option>
            </select>
          </div>

          {/* Remarks */}
          <div className="col-span-1 md:col-span-3">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1">
              REMARKS
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="ADVANCE PAYMENT AGAINST INVOICE..."
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
