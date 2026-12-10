import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useLocation, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbLink
} from '@/components/ui/breadcrumb';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  ChevronLeft,
  FileText,
  Hash,
  Save,
  Loader2,
  Sparkles,
  Layers,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import {
  documentMasterService,
  ApiDocument,
  computeDocumentPreview
} from '@/services/admin/documentMasterService';

const COMMON_DOC_NAMES = [
  'RFQ',
  'Enquiry',
  'Customer Offer',
  'General Order',
  'Sales Order',
  'Purchase Order',
  'Supplier Schedule',
  'Delivery Schedule',
  'Shipment Despatch',
  'Store Invoice',
  'Packing List',
  'Goods Inward',
  'Stock Adjustment',
  'Store Credit Note',
  'Supplier Debit Note'
];

export default function DocumentSetupFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();

  useEffect(() => {
    if (!isEdit) {
      navigate('/admin/doc-setup', { replace: true });
    }
  }, [isEdit, navigate]);
  const location = useLocation();
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();

  const passedDoc = location.state?.document;

  const [formData, setFormData] = useState({
    id: Number(id) || 0,
    formName: passedDoc?.name || passedDoc?.autogen_formname || '',
    prefix: (passedDoc?.prefix || passedDoc?.autogen_prefix || '').toUpperCase(),
    suffix: passedDoc?.suffix || passedDoc?.autogen_suffix || '',
    docLength: Number(passedDoc?.doc_length ?? 9),
    startNo: String(passedDoc?.start ?? passedDoc?.autogen_startno ?? '1'),
    lastGeneratedNo: passedDoc?.last_generated_no ?? passedDoc?.autogen_endno ?? '',
    codeType: passedDoc?.type || passedDoc?.autogen_type || 'Auto',
    workflowStatus: passedDoc?.workflow_status !== undefined ? Number(passedDoc.workflow_status) : (passedDoc?.approval === 'No' ? 0 : 1),
    comKey: passedDoc?.com_key || 1,
    formGroup: passedDoc?.group || passedDoc?.autogen_formgroup || 'Store'
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Query to fetch by id if editing and not passed via state
  const { data: fetchedDoc, isLoading: isFetching } = useQuery({
    queryKey: ['documentSetupDetail', id],
    queryFn: () => documentMasterService.getDocumentSetupById(id!),
    enabled: isEdit && (!passedDoc || !passedDoc.autogen_formname),
  });

  useEffect(() => {
    if (fetchedDoc) {
      setFormData(prev => ({
        ...prev,
        id: fetchedDoc.id || Number(id),
        formName: fetchedDoc.autogen_formname || prev.formName,
        prefix: (fetchedDoc.autogen_prefix || prev.prefix || '').toUpperCase(),
        suffix: fetchedDoc.autogen_suffix || '',
        docLength: Number(fetchedDoc.doc_length || prev.docLength || 9),
        startNo: String(fetchedDoc.autogen_startno || prev.startNo || '1'),
        lastGeneratedNo: fetchedDoc.last_generated_no || fetchedDoc.autogen_endno || '',
        codeType: fetchedDoc.autogen_type || 'Auto',
        workflowStatus: fetchedDoc.workflow_status !== undefined ? Number(fetchedDoc.workflow_status) : 1,
        comKey: fetchedDoc.com_key || 1,
        formGroup: fetchedDoc.autogen_formgroup || prev.formGroup
      }));
    }
  }, [fetchedDoc, id]);

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Real-time client-side live preview calculation
  const livePreview = useMemo(() => {
    return computeDocumentPreview(
      formData.prefix,
      formData.docLength,
      formData.lastGeneratedNo,
      formData.startNo
    );
  }, [formData.prefix, formData.docLength, formData.lastGeneratedNo, formData.startNo]);

  // Preview breakdown statistics
  const previewStats = useMemo(() => {
    const cleanPrefix = (formData.prefix || '').trim();
    const prefixLen = cleanPrefix.length;
    const totalLen = Math.max(prefixLen + 1, Number(formData.docLength) || 9);
    const numPadding = Math.max(1, totalLen - prefixLen);

    const matchDigits = livePreview.match(/\d+$/);
    const sampleDigits = matchDigits ? matchDigits[0] : String(1).padStart(numPadding, '0');

    return {
      prefixLen,
      totalLen,
      numPadding,
      sampleDigits
    };
  }, [formData.prefix, formData.docLength, livePreview]);

  const validate = () => {
    const errs: Record<string, string> = {};

    if (!formData.formName.trim()) {
      errs.formName = 'Document / Form Name is required';
    }

    if (!formData.prefix.trim()) {
      errs.prefix = 'Prefix code is required (e.g. RFQ, SO, PO)';
    }

    const minLength = (formData.prefix || '').trim().length + 1;
    if (!formData.docLength || Number(formData.docLength) < minLength) {
      errs.docLength = `Total length must be at least ${minLength} characters (prefix + 1 digit)`;
    } else if (Number(formData.docLength) > 30) {
      errs.docLength = 'Total length cannot exceed 30 characters';
    }

    if (!formData.startNo || isNaN(Number(formData.startNo)) || Number(formData.startNo) < 0) {
      errs.startNo = 'Start number must be 0 or greater';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const mutation = useMutation({
    mutationFn: (payload: Partial<ApiDocument>) => {
      if (isEdit) {
        return documentMasterService.updateDocumentSetup(Number(id), payload);
      } else {
        return documentMasterService.createDocumentSetup(payload);
      }
    },
    onSuccess: (res: any) => {
      const generatedCode = res?.next_number_preview || livePreview;
      toast.success(
        isEdit
          ? `Document sequence setup updated! Next code: ${generatedCode}`
          : `Document sequence setup created! Next code: ${generatedCode}`
      );
      queryClient.invalidateQueries({ queryKey: ['documentMaster'] });
      queryClient.invalidateQueries({ queryKey: ['documentSetupDetail', id] });
      navigate('/admin/doc-setup');
    },
    onError: (error: any) => {
      console.error('Failed to save document sequence:', error);
      toast.error(error?.message || 'Failed to save document sequence setup');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const payload: Partial<ApiDocument> = {
      ...(isEdit ? { id: Number(id) } : {}),
      autogen_formname: formData.formName.trim(),
      autogen_type: 'Auto',
      autogen_prefix: formData.prefix.trim().toUpperCase(),
      autogen_suffix: formData.suffix.trim(),
      doc_length: Number(formData.docLength),
      autogen_startno: String(formData.startNo || '1'),
      last_generated_no: formData.lastGeneratedNo?.trim() ? formData.lastGeneratedNo.trim() : null,
      workflow_status: Number(formData.workflowStatus),
      com_key: formData.comKey || 1,
      autogen_formgroup: formData.formGroup || 'Store'
    };

    mutation.mutate(payload);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1400px] mx-auto p-4 lg:p-6 pb-24 space-y-6 text-left min-h-screen bg-slate-50/30 dark:bg-slate-950"
    >
      {/* Top Header Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs font-bold uppercase text-slate-500">
              <BreadcrumbItem>
                <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink render={<NavLink to="/admin">Admin</NavLink>} />
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink render={<NavLink to="/admin/doc-setup">Document Setup</NavLink>} />
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Edit Sequence</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
              Edit Document Sequence Setup
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
              Update Mode
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure auto-generation prefix, total character length, and starting sequence.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/admin/doc-setup')}
            className="h-9 px-4 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4 mr-1.5" /> Back to List
          </Button>

          <Button
            type="button"
            onClick={handleSubmit}
            disabled={mutation.isPending || isFetching}
            className="h-9 px-5 text-xs font-bold uppercase tracking-wider text-white gap-2 shadow-sm"
            style={{ backgroundColor: primaryColor }}
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> {isEdit ? 'Save Changes' : 'Create Sequence'}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main 2-Column Grid Layout */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Form Fields (7 Columns) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card 1: Document Details */}
          <Card className="border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <CardHeader className="bg-slate-50/60 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 py-3.5 px-5">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-600" />
                Document Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Form / Document Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Input
                    list="doc-names-list"
                    value={formData.formName}
                    onChange={e => handleChange('formName', e.target.value)}
                    placeholder="e.g. RFQ, Purchase Order, General Order"
                    className="h-9 text-xs font-medium dark:bg-slate-800 dark:border-slate-700"
                  />
                  <datalist id="doc-names-list">
                    {COMMON_DOC_NAMES.map(name => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                {errors.formName && (
                  <p className="text-[11px] font-medium text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.formName}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Document Category / Module
                  </label>
                  <select
                    value={formData.formGroup}
                    onChange={e => handleChange('formGroup', e.target.value)}
                    className="w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                  >
                    <option value="Store">Store Module</option>
                    <option value="Sales">Sales Module</option>
                    <option value="Purchase">Purchase Module</option>
                    <option value="Admin">Admin Module</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Workflow Status
                  </label>
                  <select
                    value={formData.workflowStatus}
                    onChange={e => handleChange('workflowStatus', Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                  >
                    <option value={1}>1 - Active / In Use</option>
                    <option value={0}>0 - Inactive / Disabled</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Numbering Rules */}
          <Card className="border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <CardHeader className="bg-slate-50/60 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 py-3.5 px-5">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Hash className="h-4 w-4 text-emerald-600" />
                Numbering Parameters
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Prefix */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Prefix (<code className="text-[10px] text-blue-600 font-mono">autogen_prefix</code>) <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400">Uppercase</span>
                  </div>
                  <Input
                    value={formData.prefix}
                    onChange={e => handleChange('prefix', e.target.value.toUpperCase())}
                    placeholder="e.g. RFQ, SO, PO"
                    className="h-9 font-mono font-bold text-xs uppercase dark:bg-slate-800 dark:border-slate-700"
                  />
                  {errors.prefix && (
                    <p className="text-[11px] font-medium text-rose-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.prefix}
                    </p>
                  )}
                </div>

                {/* Total Length */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Total Length (<code className="text-[10px] text-blue-600 font-mono">doc_length</code>) <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400">Min: {formData.prefix.length + 1}</span>
                  </div>
                  <Input
                    type="number"
                    min={Math.max(1, formData.prefix.length + 1)}
                    max={30}
                    value={formData.docLength}
                    onChange={e => handleChange('docLength', e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="9"
                    className="h-9 font-mono font-bold text-xs dark:bg-slate-800 dark:border-slate-700"
                  />
                  {errors.docLength && (
                    <p className="text-[11px] font-medium text-rose-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.docLength}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Start Number */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Start Number (<code className="text-[10px] text-blue-600 font-mono">autogen_startno</code>)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.startNo}
                    onChange={e => handleChange('startNo', e.target.value)}
                    placeholder="1"
                    className="h-9 font-mono text-xs dark:bg-slate-800 dark:border-slate-700"
                  />
                  <p className="text-[10px] text-slate-400">Used when no prior sequence exists</p>
                  {errors.startNo && (
                    <p className="text-[11px] font-medium text-rose-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.startNo}
                    </p>
                  )}
                </div>

                {/* Last Generated Number */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Last Generated (<code className="text-[10px] text-blue-600 font-mono">last_generated_no</code>)
                    </label>
                    {formData.lastGeneratedNo && (
                      <button
                        type="button"
                        onClick={() => handleChange('lastGeneratedNo', '')}
                        className="text-[10px] text-rose-500 hover:text-rose-700 flex items-center gap-1 font-semibold cursor-pointer"
                        title="Clear to reset sequence back to Start Number"
                      >
                        <RotateCcw className="w-2.5 h-2.5" /> Reset
                      </button>
                    )}
                  </div>
                  <Input
                    value={formData.lastGeneratedNo}
                    onChange={e => handleChange('lastGeneratedNo', e.target.value)}
                    placeholder="e.g. RFQ000005 (or leave empty)"
                    className="h-9 font-mono text-xs dark:bg-slate-800 dark:border-slate-700"
                  />
                  <p className="text-[10px] text-slate-400">
                    Clear to reset to start number, or override when migrating legacy data
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Live Next Number Preview Card (Sticky, 5 Columns) */}
        <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
          <Card className="border-2 border-blue-500/20 dark:border-blue-500/30 bg-gradient-to-br from-white via-blue-50/20 to-slate-50 dark:from-slate-900 dark:via-blue-950/20 dark:to-slate-900 shadow-md overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-4 px-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
                  <CardTitle className="text-xs font-black uppercase tracking-wider">
                    Live Next Number Preview
                  </CardTitle>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20 uppercase tracking-widest">
                  Real-time
                </span>
              </div>
            </CardHeader>

            <CardContent className="p-6 space-y-6">
              {/* Giant Code Display Badge */}
              <div className="text-center p-6 rounded-2xl bg-white dark:bg-slate-950 border border-blue-200 dark:border-blue-900 shadow-inner space-y-2">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Next Document Code Will Be
                </div>
                <div className="font-mono text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 tracking-wider break-all select-all">
                  {livePreview || '---'}
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Ready to auto-generate
                </div>
              </div>

              {/* Helpful Breakdown Breakdown Grid */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-500" /> Sequence Architecture
                </div>

                <div className="grid grid-cols-1 gap-2.5 text-xs">
                  {/* Prefix breakdown */}
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="font-medium text-slate-600 dark:text-slate-400">Prefix:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formData.prefix || '(none)'} ({previewStats.prefixLen} chars)
                    </span>
                  </div>

                  {/* Total Length */}
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="font-medium text-slate-600 dark:text-slate-400">Total Length:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {previewStats.totalLen} characters
                    </span>
                  </div>

                  {/* Numeric Padding */}
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="font-medium text-slate-600 dark:text-slate-400">Numeric Padding:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {previewStats.numPadding} digits ({previewStats.sampleDigits})
                    </span>
                  </div>

                  {/* Sequence origin */}
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="font-medium text-slate-600 dark:text-slate-400">Sequence Base:</span>
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                      {formData.lastGeneratedNo ? `After ${formData.lastGeneratedNo}` : `Starts at ${formData.startNo || 1}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons inside Card */}
              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={mutation.isPending || isFetching}
                  className="w-full h-10 text-xs font-bold uppercase tracking-wider text-white gap-2 shadow-sm"
                  style={{ backgroundColor: primaryColor }}
                >
                  {mutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Saving Configuration...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" /> {isEdit ? 'Save Changes' : 'Confirm & Create'}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </motion.div>
  );
}
