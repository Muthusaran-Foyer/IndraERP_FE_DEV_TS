import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  ArrowLeft,
  FileText,
  User,
  Calendar,
  MapPin,
  Tag,
  X,
  Download,
  AlertTriangle,
  Info,
  CheckCircle2,
  File,
  ChevronRight,
  UserCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import { datevEnquiryService } from '@/services/datev/datevEnquiryService';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { TransactionWorkflowTimeline } from '@/components/agency/TransactionWorkflowTimeline';

export default function DatevEnquiryOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY'>('OVERVIEW');
  const { data: rawData, isLoading: loading } = useQuery({
    queryKey: ['datevEnquiry', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await datevEnquiryService.getEnquiryById(id);
      return (res as any)?.data || res;
    },
    enabled: !!id,
  });

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['datevTransactionWorkflow', id],
    queryFn: async () => {
      if (!id) return null;
      return await datevEnquiryService.getKPI({ com_key: id });
    },
    enabled: !!id && activeTab === 'TRANSACTION',
  });

  const enquiry = useMemo(() => {
    if (!rawData) return null;
    const data = Array.isArray(rawData) ? rawData[0] : rawData;
    if (!data) return null;

    return {
      id: data.id || data.eh_id,
      enquiryCode: data.e_code || data.enquiryCode || data.enquiry_code || data.eh_enq_no || '',
      enquiryDate: data.e_date ? new Date(data.e_date).toISOString().split('T')[0] : (data.enquiryDate || data.enquiry_date || data.eh_enq_date || ''),
      customerName: data.e_customer_id ? (data.e_customer_id.com_name || data.e_customer_id.com_displayname || data.e_customer_id.name || String(data.e_customer_id.id || data.e_customer_id)) : (data.customerName || data.customer_name || data.eh_customer_name || ''),
      contactPerson: data.e_contact_id ? ((data.e_contact_id.first_name && data.e_contact_id.last_name && data.e_contact_id.first_name !== '-' ? `${data.e_contact_id.first_name} ${data.e_contact_id.last_name}`.trim() : (data.e_contact_id.last_name && data.e_contact_id.last_name !== '-' ? data.e_contact_id.last_name : '') || (data.e_contact_id.first_name && data.e_contact_id.first_name !== '-' ? data.e_contact_id.first_name : '')) || data.e_contact_id.display_name || data.e_contact_id.name || String(data.e_contact_id.id || data.e_contact_id)) : (data.contactPerson || data.contact_person || data.eh_contact_person || ''),
      contactNumber: data.e_contact_id?.mobile || data.e_contact_id?.phone || data.contactNumber || data.contact_number || data.eh_contact_number || '',
      salesPerson: data.e_sales_person ? (data.e_sales_person.display_name || data.e_sales_person.username || data.e_sales_person.first_name || data.e_sales_person.name || String(data.e_sales_person.id || data.e_sales_person)) : (data.salesPerson || data.sales_person || data.eh_sales_person || ''),
      status: (data.status || data.eh_status || 'pending').toLowerCase(),
      type: data.e_type ? String(data.e_type) : 'Standard DATEV',
      attachments: data.attachments || [],
      items: data.TblEnquiryheaderindetails ? data.TblEnquiryheaderindetails.map((item: any) => ({
        id: item.id || item.ed_id,
        articleNo: item.ed_product_id ? `${item.ed_product_id.p_code || ''} - ${item.ed_product_id.p_article_no || ''}` : '',
        description: item.ed_product_description || item.ed_description || 'No description',
        quantity: Number(item.ed_quantity) || item.ed_quantity || 0,
        uom: item.ed_uom || 'PCS',
        package: item.ed_package || item.ed_packing || 'Box',
      })) : []
    };
  }, [rawData]);

  const getStampStyle = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'ordered':
        return 'border-emerald-500/80 text-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 rotate-[-10deg]';
      case 'pending':
        return 'border-amber-500/80 text-amber-600 bg-amber-50/50 dark:bg-amber-950/20 rotate-[-6deg]';
      case 'cancelled':
        return 'border-rose-500/80 text-rose-600 bg-rose-50/50 dark:bg-rose-950/20 rotate-[-12deg]';
      case 'offered':
        return 'border-blue-500/80 text-blue-600 bg-blue-50/50 dark:bg-blue-950/20 rotate-[-8deg]';
      default:
        return 'border-slate-500/80 text-slate-600 bg-slate-50/50 dark:bg-slate-900/50 rotate-[-5deg]';
    }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in flex items-center justify-center min-h-[500px]">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="h-10 w-10 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-500">Loading DATEV enquiry details...</p>
        </div>
      </div>
    );
  }

  if (!enquiry) {
    return (
      <div className="p-6 space-y-6 max-w-[1600px] mx-auto flex items-center justify-center min-h-[500px]">
        <div className="text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-700">DATEV Enquiry Not Found</h2>
          <Button onClick={() => navigate('/datev/enquiry')}>Return to List</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative p-2 overflow-hidden flex flex-col">
      <div className="space-y-8 max-w-[1600px] mx-auto w-full animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/datev/enquiry')}>DATEV Enquiries</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-slate-900 dark:text-white font-medium">{enquiry.enquiryCode}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/datev/enquiry')}
              className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
            >
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
            </Button>
          </div>
        </div>

        <Card className="mt-0 overflow-hidden bg-white/60 dark:bg-slate-950/60 backdrop-blur-2xl border border-white/60 dark:border-slate-800/50 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)] rounded-[1rem] transition-all duration-500">
          <div className="p-3 md:p-4 border-b border-white/50 dark:border-slate-800/50 relative bg-gradient-to-br from-white/40 via-transparent to-primary/5 dark:from-slate-900/40">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-[10px] uppercase tracking-[0.2em] font-bold px-3 py-1 bg-white/80 dark:bg-slate-800/80 text-primary dark:text-primary rounded-full shadow-sm border border-slate-100 dark:border-slate-700 backdrop-blur-md">
                    DATEV Enquiry Details
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">Created on {enquiry.enquiryDate}</span>
                </div>
                <h1 className="text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {enquiry.enquiryCode}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5">
                  <p>Customer: <span className="font-semibold text-slate-700 dark:text-slate-300">{enquiry.customerName}</span></p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-6 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getStampStyle(enquiry.status)
                  )}>
                    {enquiry.status}
                  </div>
                </div>

                <div className="flex gap-2">
                  {enquiry.status === 'pending' && (
                    <Button size="lg" onClick={() => navigate('/agency/customer-offer/create', { state: { enquiryId: enquiry.id } })} className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20 gap-2 rounded-full px-6 transition-transform hover:-translate-y-0.5 active:translate-y-0">
                      Generate Quotation
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-6 mt-2 border-t border-slate-100 dark:border-slate-800/80 pt-4">
              {(['OVERVIEW', 'TRANSACTION', 'HISTORY'] as const).map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "pb-2 text-sm font-semibold tracking-wider relative transition-colors duration-200",
                      isActive ? "text-primary" : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                  >
                    {tab}
                    {isActive && (
                      <motion.div
                        layoutId="activeTabIndicatorDatev"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'OVERVIEW' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-1 space-y-6">
                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-4">
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Document Metadata</h3>
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Customer Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{enquiry.customerName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <UserCheck className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Contact Person</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{enquiry.contactPerson || 'N/A'}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Enquiry Date</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{enquiry.enquiryDate}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Sales Person</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{enquiry.salesPerson || 'N/A'}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Type / Classification</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{enquiry.type || 'Standard DATEV Enquiry'}</p>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60">
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-3">Attached Specs</h3>
                        {enquiry.attachments && enquiry.attachments.length > 0 ? (
                          <div className="space-y-2">
                            {enquiry.attachments.map((file, idx) => (
                              <div key={idx} className="flex items-center justify-between p-2 rounded bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-900">
                                <div className="flex items-center gap-2 min-w-0">
                                  <File className="h-4 w-4 text-primary shrink-0" />
                                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{file.name}</span>
                                </div>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-slate-800 dark:hover:text-slate-200">
                                  <Download className="h-3 w-3" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic">No attachments uploaded.</p>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-6">
                      {enquiry.status === 'pending' && (
                        <div className="flex gap-3 p-4 rounded-xl border border-amber-200/50 bg-amber-50/30 dark:bg-amber-950/10 text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
                          <div>
                            <p className="text-sm font-semibold">Awaiting Quotation Generation</p>
                            <p className="text-xs opacity-90 mt-0.5">This DATEV enquiry is currently pending a customer offer. Please review items and generate a quote.</p>
                          </div>
                        </div>
                      )}

                      {enquiry.status === 'ordered' && (
                        <div className="flex gap-3 p-4 rounded-xl border border-emerald-200/50 bg-emerald-50/30 dark:bg-emerald-950/10 text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                          <div>
                            <p className="text-sm font-semibold">Enquiry Converted Successfully</p>
                            <p className="text-xs opacity-90 mt-0.5">An order has been officially confirmed for this DATEV enquiry.</p>
                          </div>
                        </div>
                      )}

                      {enquiry.status === 'cancelled' && (
                        <div className="flex gap-3 p-4 rounded-xl border border-rose-200/50 bg-rose-50/30 dark:bg-rose-950/10 text-rose-800 dark:text-rose-300">
                          <X className="h-5 w-5 shrink-0 text-rose-500 border border-rose-500 rounded-full" />
                          <div>
                            <p className="text-sm font-semibold">Cancelled Enquiry</p>
                            <p className="text-xs opacity-90 mt-0.5">This DATEV enquiry has been marked as inactive/cancelled.</p>
                          </div>
                        </div>
                      )}

                      {enquiry.status === 'offered' && (
                        <div className="flex gap-3 p-4 rounded-xl border border-blue-200/50 bg-blue-50/30 dark:bg-blue-950/10 text-blue-800 dark:text-blue-300">
                          <Info className="h-5 w-5 shrink-0 text-blue-500" />
                          <div>
                            <p className="text-sm font-semibold">Quotation Sent</p>
                            <p className="text-xs opacity-90 mt-0.5">An offer has been generated and dispatched.</p>
                          </div>
                        </div>
                      )}

                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm">
                        <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" /> Requested Articles
                          </h4>
                        </div>
                        <Table>
                          <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                            <TableRow className="dark:border-slate-800">
                              <TableHead className="dark:text-slate-350">Article No</TableHead>
                              <TableHead className="dark:text-slate-350">Description</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Quantity</TableHead>
                              <TableHead className="dark:text-slate-350">UOM</TableHead>
                              <TableHead className="dark:text-slate-350">Packaging</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {enquiry.items && enquiry.items.length > 0 ? (
                              enquiry.items.map((item: any) => (
                                <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                  <TableCell className="font-semibold text-slate-900 dark:text-white text-xs ">{item.articleNo}</TableCell>
                                  <TableCell className="text-slate-650 dark:text-slate-300 text-xs">{item.description}</TableCell>
                                  <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">{parseFloat(item.quantity).toLocaleString()}</TableCell>
                                  <TableCell className="text-slate-500 dark:text-slate-400 text-xs">{item.uom}</TableCell>
                                  <TableCell className="text-slate-500 dark:text-slate-400 text-xs">{item.package}</TableCell>
                                </TableRow>
                              ))
                            ) : (
                              <TableRow>
                                <TableCell colSpan={5} className="text-center py-6 text-slate-500 text-sm">No items found</TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>

                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Internal Memo / Notes</h4>
                        <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed">
                          DATEV module specification notes. Standard delivery timeline required is 4-6 weeks from confirmation date.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'TRANSACTION' && (
                  <div className="py-8 max-w-4xl mx-auto">
                    <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">DATEV Workflow Lifecycle</h3>
                    <TransactionWorkflowTimeline workflowData={workflowRes} isLoading={isWorkflowLoading} />
                  </div>
                )}

                {activeTab === 'HISTORY' && (
                  <div className="py-2 w-full space-y-6">
                    <AuditLogViewer
                      objectId={String(enquiry?.enquiryCode || enquiry?.id || id || '')}
                      showControls={false}
                    />
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>
      </div>
    </div>
  );
}
