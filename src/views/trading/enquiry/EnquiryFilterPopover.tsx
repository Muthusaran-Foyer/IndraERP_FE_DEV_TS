import React, { useState, useMemo } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { CustomMultiSearchSelect } from '@/components/ui/CustomMultiSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { ApprovalStatusFilterSelect } from '@/components/approvals/ApprovalStatusFilterSelect';

export interface EnquiryFilters {
  customerId?: string[];
  salesPersonId?: string[];
  startDate?: string;
  endDate?: string;
  minAmount?: string;
  maxAmount?: string;
  enquiryCode?: string;
  code?: string;
  enquiry_code?: string;
  e_code?: string;
  status?: string;
  [key: string]: any;
}

interface EnquiryFilterPopoverProps {
  onApply: (filters: EnquiryFilters) => void;
  onReset: () => void;
  initialFilters?: EnquiryFilters;
  primaryColor: string;
}

export function EnquiryFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: EnquiryFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<EnquiryFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('enquiryDate');

  // Fetch dropdown data
  const { data: custData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers()
  });

  const { data: spData } = useQuery({
    queryKey: ['salesPersons'],
    queryFn: () => dropdownService.getSalesPersons()
  });

  const getOptions = (data: any, labelKeys: string[]) => {
    const list = Array.isArray(data?.data) ? data.data : data?.data?.results || data?.results || (Array.isArray(data) ? data : []);
    const arr = Array.isArray(list) ? list : [];
    return arr.map((item: any, index: number) => {
      if (item.value !== undefined && item.label !== undefined) {
        return { label: String(item.label), value: String(item.value) };
      }
      const val = item.id ?? item._id ?? item.code ?? index;
      let label = String(val);
      for (const k of labelKeys) {
        if (item[k]) {
          label = item[k];
          break;
        }
      }
      return { label, value: String(val) };
    });
  };

  const customerOptions = useMemo(() => {
    const opts = getOptions(custData, ['com_displayname', 'name', 'com_name']);
    return [{ label: 'All Customers', value: '' }, ...opts];
  }, [custData]);

  const salesPersonOptions = useMemo(() => {
    const opts = getOptions(spData, ['display_name', 'username', 'name', 'first_name', 'full_name']);
    return [{ label: 'All Sales Persons', value: '' }, ...opts];
  }, [spData]);

  const handleReset = () => {
    const empty = {
      customerId: [],
      salesPersonId: [],
      startDate: '',
      endDate: '',
      minAmount: '',
      maxAmount: '',
      enquiryCode: '',
      status: ''
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    onApply(filters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof EnquiryFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer">
        <Filter className="h-3.5 w-3.5" /> Advanced Filter
      </PopoverTrigger>
      <PopoverContent className="w-86 p-3 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl animate-in fade-in zoom-in-95 duration-100" align="start">
        <div className="flex items-center justify-between border-b pb-2 mb-2 border-slate-100 dark:border-slate-800">
          <span className="font-semibold text-slate-800 dark:text-slate-200">Advanced Filter</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            onClick={handleReset}
            title="Reset all values"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="space-y-3">
          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Field</label>
            <CustomSearchSelect
              value={selectedField}
              onChange={(val) => setSelectedField(val)}
              options={[
                { label: 'Enquiry Date', value: 'enquiryDate' },
                { label: 'Enquiry Code', value: 'enquiryCode' },
                { label: 'Customer', value: 'customer' },
                { label: 'Sales Person', value: 'salesPerson' },
                { label: 'Approval Status', value: 'approvalstatus' }
              ]}
              placeholder="Select field"
            />
          </div>

          {selectedField === 'enquiryDate' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Start Date</label>
                <input
                  type="date"
                  value={filters.startDate || ''}
                  onChange={(e) => updateFilter('startDate', e.target.value)}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">End Date</label>
                <input
                  type="date"
                  value={filters.endDate || ''}
                  onChange={(e) => updateFilter('endDate', e.target.value)}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {selectedField === 'enquiryCode' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Enquiry Code</label>
              <input
                type="text"
                placeholder="Search enquiry code"
                value={filters.enquiryCode || ''}
                onChange={(e) => updateFilter('enquiryCode', e.target.value)}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'customer' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer</label>
              <CustomMultiSearchSelect
                value={filters.customerId || []}
                onChange={(val) => updateFilter('customerId', val)}
                options={customerOptions.filter(o => o.value !== '')}
                placeholder="Select Customers"
              />
            </div>
          )}

          {selectedField === 'salesPerson' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Sales Person</label>
              <CustomMultiSearchSelect
                value={filters.salesPersonId || []}
                onChange={(val) => updateFilter('salesPersonId', val)}
                options={salesPersonOptions.filter(o => o.value !== '')}
                placeholder="Select Sales Persons"
              />
            </div>
          )}

          {(selectedField === 'status' || selectedField === 'approvalstatus') && (
            <ApprovalStatusFilterSelect
              value={filters.approvalstatus ?? filters.status}
              onChange={(val) => {
                setFilters((prev) => ({ ...prev, approvalstatus: val || undefined, status: val || undefined }));
              }}
            />
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 mt-1">
            <Button
              variant="ghost"
              onClick={() => setIsOpen(false)}
              className="h-9 text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              onClick={handleApply}
              className="h-9 text-white font-bold rounded-lg text-xs uppercase tracking-wider cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              Apply
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
