import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import {
  FileText,
  Search,
  ArrowRight,
  Layers,
  Calendar,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { tradingEnquiryService } from '@/services/trading/tradingEnquiryService';
import { storeEnquiryService } from '@/services/store/storeServices';

export interface CreateRfqSourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  moduleType: 'TRADING' | 'STORE';
  onSelectSource: (source: {
    id: string | number;
    code: string;
    items: any[];
    raw: any;
  }) => void;
}

export const CreateRfqSourceModal: React.FC<CreateRfqSourceModalProps> = ({
  isOpen,
  onClose,
  moduleType,
  onSelectSource
}) => {
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);

  // Fetch source enquiries based on module
  const { data: sourcesResponse, isLoading, refetch } = useQuery({
    queryKey: ['rfqSourceEnquiries', moduleType, search],
    queryFn: async () => {
      if (moduleType === 'TRADING') {
        const res: any = await tradingEnquiryService.getTradingEnquiries(1, search);
        return res?.results || res?.data?.results || (Array.isArray(res) ? res : []);
      } else {
        const res: any = await storeEnquiryService.getAll(1, { search });
        return res?.results || res?.data?.results || (Array.isArray(res) ? res : []);
      }
    },
    enabled: isOpen
  });

  const sourcesList = Array.isArray(sourcesResponse) ? sourcesResponse : [];

  const handleProceed = () => {
    if (!selectedItem) return;

    const code =
      selectedItem.e_code ||
      selectedItem.enquiry_code ||
      selectedItem.code ||
      selectedItem.q_code ||
      `#${selectedItem.id}`;

    const items =
      selectedItem.TblEnquiryheaderindetails ||
      selectedItem.TblEnquiryheaderindetailsTrading ||
      selectedItem.TblEnquiryheaderindetailsStore ||
      selectedItem.TblQuotationheaderinQuotationdetails ||
      selectedItem.items ||
      selectedItem.products ||
      [];

    onSelectSource({
      id: selectedItem.id,
      code,
      items,
      raw: selectedItem
    });

    onClose();
    setSelectedItem(null);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-0 overflow-hidden rounded-2xl shadow-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <DialogHeader className="p-5 bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-200 bg-indigo-500/20 px-2 py-0.5 rounded-full border border-indigo-400/30">
              {moduleType} RFQ DISPATCH
            </span>
          </div>
          <DialogTitle className="text-xl font-black tracking-tight text-white flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-300" />
            Create Request For Quotation
          </DialogTitle>
          <DialogDescription className="text-xs text-indigo-100">
            Select a source enquiry to pull item specifications, configure target suppliers, and customize email preview.
          </DialogDescription>
        </DialogHeader>

        {/* Search bar */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              type="text"
              placeholder={`Search ${moduleType.toLowerCase()} enquiries by code...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => refetch()}
            className="h-9 px-2.5 text-slate-500 hover:text-slate-900"
            title="Refresh Enquiries"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Source List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {isLoading ? (
            <div className="py-16 text-center space-y-2">
              <div className="h-8 w-8 mx-auto border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-slate-400 font-semibold animate-pulse">Loading Enquiries...</p>
            </div>
          ) : sourcesList.length > 0 ? (
            sourcesList.map((enq: any) => {
              const code = enq.e_code || enq.enquiry_code || enq.code || `#${enq.id}`;
              const isSelected = selectedItem?.id === enq.id;
              const dateStr = enq.e_date || enq.created_at || enq.date;
              const items =
                enq.TblEnquiryheaderindetails ||
                enq.TblEnquiryheaderindetailsTrading ||
                enq.TblEnquiryheaderindetailsStore ||
                enq.items ||
                [];

              return (
                <div
                  key={enq.id}
                  onClick={() => setSelectedItem(enq)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/40 ring-1 ring-indigo-600'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white font-mono">
                        {code}
                      </span>
                      <Badge
                        variant="outline"
                        className="text-[10px] font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800"
                      >
                        <Layers className="h-3 w-3 mr-1 text-indigo-500" />
                        {items.length} {items.length === 1 ? 'Product' : 'Products'}
                      </Badge>
                    </div>
                    {dateStr && (
                      <p className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(dateStr).toLocaleDateString()}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    <Button
                      size="sm"
                      variant={isSelected ? 'default' : 'outline'}
                      className={`h-8 text-xs font-bold rounded-lg ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Select'}
                    </Button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-14 text-center text-slate-400 italic text-xs">
              No enquiries found matching your search.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 pb-5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-10 px-6 py-2.5 text-xs font-semibold rounded-lg border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
          >
            Cancel
          </Button>

          <Button
            type="button"
            disabled={!selectedItem}
            onClick={handleProceed}
            className="h-10 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shadow-sm flex items-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
          >
            Configure & Send RFQ
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
