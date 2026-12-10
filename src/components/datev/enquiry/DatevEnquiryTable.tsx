import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UnifiedGenerateRFQModal, RfqProductItem } from '@/components/rfq/UnifiedGenerateRFQModal';
import { agencyRFQService } from '@/services/agency/agencyRFQService';
import { useState } from 'react';
import {
  Edit,
  Eye,
  Trash2,
  FileText,
  IndianRupee,
  Paperclip,
  File,
  Upload,
  Download,
  MoreHorizontal,
  Zap,
  User,
  Users,
  ArrowRight,
  Send
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { useDatevEnquiryStore } from '@/store/useDatevEnquiryStore';
import { useStore } from '@/store/useStore';
import { useNavigate } from 'react-router-dom';
import { datevEnquiryService } from '@/services/datev/datevEnquiryService';
import { dropdownService } from '@/services/dropdownService';
import { CustomMultiSearchSelect } from '@/components/ui/CustomMultiSearchSelect';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

export function DatevEnquiryTable() {
  const { enquiries, loading, deleteEnquiry, page, pageSize, totalRecords, setPage, setPageSize } = useDatevEnquiryStore();
  const { primaryColor } = useStore();
  const navigate = useNavigate();

  const [selectedEnquiry, setSelectedEnquiry] = useState<any>(null);
  const [isAttachmentsOpen, setIsAttachmentsOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [enquiryToDelete, setEnquiryToDelete] = useState<any>(null);

  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [rfqEnquiry, setRfqEnquiry] = useState<any>(null);
  const [selectedSuppliers, setSelectedSuppliers] = useState<string[]>([]);

  const { data: rfqDetails, isLoading: rfqLoading } = useQuery({
    queryKey: ['datevEnquiryRFQ', rfqEnquiry?.id],
    queryFn: async () => {
      const res = await datevEnquiryService.getEnquiryById(rfqEnquiry.id);
      const data = res?.data || res;
      return Array.isArray(data) ? data[0] : data;
    },
    enabled: !!rfqEnquiry && rfqModalOpen,
  });

  const { data: suppliersData } = useQuery({
    queryKey: ['suppliersDropdown'],
    queryFn: async () => {
      const res = await dropdownService.getCompanies();
      const data = res?.data || res;
      return (Array.isArray(data) ? data : []).map((s: any) => ({
        label: s.company_name || s.com_name || s.label || 'Unknown',
        value: String(s.id || s.value)
      }));
    },
    enabled: rfqModalOpen,
  });

  const supplierOptions = suppliersData || [];

  const handleUpdateAttachments = (enquiryId: string, updatedAttachments: any[]) => {
    useDatevEnquiryStore.setState((state) => ({
      enquiries: state.enquiries.map((enq) =>
        enq.id === enquiryId ? { ...enq, attachments: updatedAttachments } : enq
      ),
    }));
    if (selectedEnquiry && selectedEnquiry.id === enquiryId) {
      setSelectedEnquiry((prev: any) => prev ? { ...prev, attachments: updatedAttachments } : null);
    }
  };

  const queryClient = useQueryClient();
  const [isSendingRfq, setIsSendingRfq] = useState(false);

  const handleViewRFQ = (enquiry: any) => {
    setRfqEnquiry(enquiry);
    setRfqModalOpen(true);
  };

  const handleDispatchDatevRfq = async ({
    supplierIds,
    productsData,
    remarks,
    customHtml,
    emailContent
  }: {
    supplierIds: number[];
    productsData: RfqProductItem[];
    remarks: string;
    customHtml?: string;
    emailContent?: any;
  }) => {
    if (!rfqEnquiry) return;
    setIsSendingRfq(true);
    const toastId = toast.loading(`Generating DATEV RFQ records for ${supplierIds.length} supplier(s)...`);
    try {
      await agencyRFQService.generateRFQ({
        enquiry_id: Number(rfqEnquiry.id),
        supplier_ids: supplierIds,
        remarks: remarks,
        products_data: productsData,
        custom_html: customHtml,
        email_content: emailContent
      });

      try {
        const blob = await datevEnquiryService.exportRFQ(String(rfqEnquiry.id));
        if (blob) {
          const url = window.URL.createObjectURL(blob);
          window.open(url, '_blank');
          const link = document.createElement('a');
          link.href = url;
          link.setAttribute('download', `DATEV_RFQ_${rfqEnquiry.enquiry_number || rfqEnquiry.id}.pdf`);
          document.body.appendChild(link);
          link.click();
          link.parentNode?.removeChild(link);
          window.URL.revokeObjectURL(url);
        }
      } catch (e) {
        // Fallback
      }

      queryClient.invalidateQueries({ queryKey: ['datevEnquiries'] });
      queryClient.invalidateQueries({ queryKey: ['agency-rfqs'] });
      toast.success('DATEV RFQ generated & dispatched successfully!', { id: toastId });
      setRfqModalOpen(false);
      setRfqEnquiry(null);
    } catch (err: any) {
      console.error('Failed to generate DATEV RFQ:', err);
      toast.error(err?.message || 'Failed to generate RFQ', { id: toastId });
    } finally {
      setIsSendingRfq(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  };

  const formatQuantity = (qty: number) => {
    return new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2 }).format(qty);
  };

  const columns: ColumnConfig<any>[] = [
    {
      key: 'invoiceId',
      header: 'Invoice ID',
      render: (item: any) => {
        const val = item.invoiceId || item.invoice_id || item.invoice_no || item.e_code || item.id || '';
        let displayCode = String(val);
        if (displayCode.toUpperCase().startsWith('ENQ')) {
          displayCode = displayCode.replace(/^ENQ-?/i, 'RGT2026');
        }
        return (
          <span
            className="font-bold text-primary dark:text-primary text-xs hover:underline cursor-pointer transition-colors"
            onClick={() => navigate(`/datev/enquiry/overview/${item.id}`)}
          >
            {displayCode || '-'}
          </span>
        );
      }
    },
    {
      key: 'invoiceDate',
      header: 'Invoice Date',
      render: (item: any) => {
        const dateVal = item.invoiceDate || item.invoice_date || item.e_date || item.created_at;
        return <span className="text-xs text-slate-700 dark:text-slate-300 font-semibold">{formatDate(dateVal)}</span>;
      }
    },
    {
      key: 'datevUploadDate',
      header: 'DATEV Upload Date',
      render: (item: any) => {
        const dateVal = item.datevUploadDate || item.datev_upload_date || item.upload_date || item.created_at || item.e_date;
        return <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">{formatDate(dateVal)}</span>;
      }
    },
    {
      key: 'datevId',
      header: 'DATEV ID',
      render: (item: any) => (
        <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
          {item.datevId || item.datev_id || item.datev_code || (item.id ? `DTV-${item.id}` : '-')}
        </span>
      )
    }
  ];

  const actions = (enquiry: any) => (
    <DropdownMenu>
      <DropdownMenuTrigger render={
        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600 dark:hover:text-white">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      } />
      <DropdownMenuContent align="end" className="w-52 dark:bg-slate-800 dark:border-slate-700">
        <DropdownMenuLabel className="dark:text-slate-350">DATEV Record Actions</DropdownMenuLabel>
        <DropdownMenuSeparator className="dark:bg-slate-700" />
        <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/datev/enquiry/overview/${enquiry.id}`)}>
          <Eye className="h-4 w-4 text-blue-600" /> Overview Details
        </DropdownMenuItem>
        <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate(`/datev/enquiry/edit/${enquiry.id}`)}>
          <Edit className="h-4 w-4 text-emerald-600" /> Edit DATEV Record
        </DropdownMenuItem>
        <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => handleViewRFQ(enquiry)}>
          <Send className="h-4 w-4 text-indigo-600" /> Send RFQ
        </DropdownMenuItem>
        <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate('/agency/customer-offer/create', { state: { enquiryId: enquiry.id } })}>
          <IndianRupee className="h-4 w-4 text-amber-600" /> Create Offer
        </DropdownMenuItem>
        <DropdownMenuSeparator className="dark:bg-slate-700" />
        <DropdownMenuItem
          className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
          onClick={() => {
            setEnquiryToDelete(enquiry);
            setDeleteDialogOpen(true);
          }}
        >
          <Trash2 className="h-4 w-4" /> Delete DATEV Record
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(10)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (enquiries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed rounded-xl bg-muted/30">
        <div className="bg-muted p-4 rounded-full mb-4">
          <FileText className="h-8 w-8 text-muted-foreground opacity-50" />
        </div>
        <h3 className="text-lg font-semibold">No DATEV Records Found</h3>
        <p className="text-muted-foreground text-sm max-w-[280px] text-center">
          We couldn't find any DATEV records matching your current filters or search query.
        </p>
      </div>
    );
  }

  return (
    <div className="relative">
      <ReusableTable
        columns={columns}
        data={enquiries}
        actions={actions}
        page={page}
        pageSize={pageSize}
        totalRecords={totalRecords}
        onChangePage={setPage}
        onChangePageSize={setPageSize}
        showRowsPerPage={false}
      />

      {/* Attachments Dialog Modal */}
      <Dialog open={isAttachmentsOpen} onOpenChange={setIsAttachmentsOpen}>
        <DialogContent className="max-w-xl dark:bg-slate-900 dark:border-slate-800">
          <DialogHeader className="text-left">
            <DialogTitle className="text-xl font-bold flex items-center gap-2 dark:text-white">
              <Paperclip className="h-5 w-5 text-primary" style={{ color: primaryColor }} />
              Attachments for {selectedEnquiry?.enquiryCode}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Manage and download files attached to enquiry from <b className="dark:text-slate-200">{selectedEnquiry?.customerName}</b>.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4 text-left">
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Attached Files ({selectedEnquiry?.attachments?.length || 0})
              </h4>
              {selectedEnquiry?.attachments && selectedEnquiry.attachments.length > 0 ? (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950">
                  {selectedEnquiry.attachments.map((file: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-3.5 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                      <div className="flex items-center gap-3">
                        {/\.(png|jpg|jpeg|gif|webp)$/i.test(file.name) ? (
                          <img
                            src={file.url}
                            alt={file.name}
                            className="h-10 w-10 rounded-lg object-cover border border-slate-200 dark:border-slate-800 shadow-sm cursor-pointer hover:scale-105 transition-transform"
                            onClick={() => window.open(file.url, '_blank')}
                          />
                        ) : (
                          <div className="p-2 rounded-lg text-primary" style={{ color: primaryColor, backgroundColor: `${primaryColor}15` }}>
                            <File className="h-4 w-4" />
                          </div>
                        )}
                        <div className="text-left">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate max-w-[280px]">
                            {file.name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                            {file.size || 'Unknown size'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
                          onClick={() => {
                            toast.success(`Downloading file: ${file.name}`);
                          }}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          onClick={() => {
                            const updated = selectedEnquiry.attachments.filter((_: any, fIdx: number) => fIdx !== idx);
                            handleUpdateAttachments(selectedEnquiry.id, updated);
                            toast.success(`Removed attachment: ${file.name}`);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/30">
                  <Paperclip className="h-8 w-8 text-slate-400 dark:text-slate-600 mb-2 opacity-60" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-center">
                    No attachments uploaded
                  </p>
                </div>
              )}
            </div>

            <div className="border border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 rounded-xl p-6 text-center transition-all bg-slate-50/50 dark:bg-slate-900/10 cursor-pointer relative group">
              <input
                type="file"
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                onChange={(e) => {
                  const files = e.target.files;
                  if (files && files.length > 0) {
                    const newFiles = Array.from(files).map((f: File) => {
                      const isImage = /\.(png|jpg|jpeg|gif|webp)$/i.test(f.name);
                      return {
                        name: f.name,
                        url: isImage ? URL.createObjectURL(f) : '#',
                        size: `${(f.size / (1024 * 1024)).toFixed(1)} MB`
                      };
                    });
                    const updated = [...(selectedEnquiry?.attachments || []), ...newFiles];
                    handleUpdateAttachments(selectedEnquiry.id, updated);
                    toast.success(`Successfully uploaded ${newFiles.length} file(s)`);
                  }
                }}
                multiple
              />
              <div className="flex flex-col items-center gap-2">
                <div className="p-3 bg-white dark:bg-slate-800 rounded-full shadow-sm border border-slate-100 dark:border-slate-700 group-hover:scale-105 transition-transform duration-200">
                  <Upload className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Click to upload files</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Or drag and drop files here</p>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter showCloseButton={true} />
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="dark:bg-slate-900 dark:border-slate-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="dark:text-white">Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription className="dark:text-slate-400">
              This action cannot be undone. This will permanently delete the DATEV record
              <b> {enquiryToDelete?.enquiryCode}</b> and remove its data from our servers.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteDialogOpen(false);
              setEnquiryToDelete(null);
            }} className="dark:border-slate-800 dark:hover:bg-slate-800 dark:text-slate-300">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (enquiryToDelete) {
                  try {
                    await deleteEnquiry(enquiryToDelete.id);
                    toast.success(`DATEV Record ${enquiryToDelete.enquiryCode || enquiryToDelete.e_code || ''} deleted successfully`);
                  } catch (err: any) {
                    toast.error(err?.message || 'Failed to delete DATEV record');
                  }
                }
                setDeleteDialogOpen(false);
                setEnquiryToDelete(null);
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* RFQ Generate Modal */}
      {rfqModalOpen && (
        <UnifiedGenerateRFQModal
          isOpen={rfqModalOpen}
          onClose={() => {
            setRfqModalOpen(false);
            setRfqEnquiry(null);
          }}
          documentRef={rfqDetails?.e_code || rfqEnquiry?.e_code || rfqEnquiry?.enquiryCode || ''}
          sourceTypeLabel="DATEV Enquiry"
          initialItems={rfqDetails?.TblEnquiryheaderindetails || rfqEnquiry?.TblEnquiryheaderindetails || []}
          onDispatch={handleDispatchDatevRfq}
          isSending={isSendingRfq}
        />
      )}
    </div>
  );
}
