import React, { useState, useEffect, useMemo } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { CustomMultiSearchSelect } from '@/components/ui/CustomMultiSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';

export interface CustomerOfferFilters {
  from?: string;
  to?: string;
  customer?: number[];
  enquiry?: number[];
  sales_person?: number[];
  approvalstatus?: string[];
  code?: string;
  // Aliases for compatibility
  customerId?: string[] | number[];
  enquiryId?: string[] | number[];
  salesPersonId?: string[] | number[];
  startDate?: string;
  endDate?: string;
  offerCode?: string;
  status?: string;
}

interface CustomerOfferFilterPopoverProps {
  onApply: (filters: CustomerOfferFilters) => void;
  onReset: () => void;
  initialFilters?: CustomerOfferFilters;
  primaryColor: string;
}

const FIELD_OPTIONS = [
  { label: 'Date', value: 'date' },
  { label: 'Customer', value: 'customer' },
  { label: 'Enquiry', value: 'enquiry' },
  { label: 'Sales Person', value: 'sales_person' },
  { label: 'Approval Status', value: 'approvalstatus' },
  { label: 'Customer Offer Code', value: 'code' },
];

const APPROVAL_STATUS_OPTIONS = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

export function CustomerOfferFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: CustomerOfferFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<CustomerOfferFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

  // Customer dropdown
  const { data: custData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers()
  });

  const getOptions = (data: any, labelKeys: string[]) => {
    const list = Array.isArray(data?.data) ? data.data : data?.data?.results || data?.results || (Array.isArray(data) ? data : []);
    const arr = Array.isArray(list) ? list : [];
    return arr.map((item: any, index: number) => {
      if (item.value !== undefined && item.label !== undefined) {
        return { label: String(item.label), value: String(item.value) };
      }
      const val = item.id ?? item._id ?? item.value ?? item.code ?? index;
      let label = String(val);
      for (const k of labelKeys) {
        if (item[k]) {
          label = String(item[k]);
          break;
        }
      }
      return { label, value: String(val) };
    });
  };

  const customerOptions = useMemo(() => {
    return getOptions(custData, ['com_displayname', 'name', 'com_name']);
  }, [custData]);

  // Enquiry dropdown
  const { data: enqData } = useQuery({
    queryKey: ['tradingEnquiriesListForFilter'],
    queryFn: async () => {
      try {
        const res: any = await apiClient.get('/api/tradingapp/tblenquiryheadertrading/list/');
        const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
        return list.map((item: any) => ({
          label: item.e_code || item.enquiry_code || item.code || `ENQ-${item.id}`,
          value: String(item.id)
        }));
      } catch (err) {
        console.error('Failed to fetch trading enquiries list for filter', err);
        return [];
      }
    }
  });

  const enquiryOptions = useMemo(() => {
    return Array.isArray(enqData) ? enqData : [];
  }, [enqData]);

  // Sales Person dropdown - reusing the exact API integration as in CustomerOfferCreatePage
  const { data: spData } = useQuery({
    queryKey: ['salesPersons'],
    queryFn: () => dropdownService.getSalesPersons()
  });

  const salesPersonOptions = useMemo(() => {
    return getOptions(spData, ['display_name', 'username', 'name', 'first_name', 'full_name', 'contact_person_name']);
  }, [spData]);

  const handleReset = () => {
    const empty: CustomerOfferFilters = {
      from: '',
      to: '',
      customer: [],
      enquiry: [],
      sales_person: [],
      approvalstatus: [],
      code: '',
      startDate: '',
      endDate: '',
      customerId: [],
      enquiryId: [],
      salesPersonId: [],
      offerCode: '',
      status: ''
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    const cleanedFilters: CustomerOfferFilters = {};
    if (filters.from && filters.from.trim()) {
      cleanedFilters.from = filters.from.trim();
      cleanedFilters.startDate = filters.from.trim();
    }
    if (filters.to && filters.to.trim()) {
      cleanedFilters.to = filters.to.trim();
      cleanedFilters.endDate = filters.to.trim();
    }
    if (Array.isArray(filters.customer) && filters.customer.length > 0) {
      cleanedFilters.customer = filters.customer;
      cleanedFilters.customerId = filters.customer.map(String);
    }
    if (Array.isArray(filters.enquiry) && filters.enquiry.length > 0) {
      cleanedFilters.enquiry = filters.enquiry;
      cleanedFilters.enquiryId = filters.enquiry.map(String);
    }
    if (Array.isArray(filters.sales_person) && filters.sales_person.length > 0) {
      cleanedFilters.sales_person = filters.sales_person;
      cleanedFilters.salesPersonId = filters.sales_person.map(String);
    }
    if (Array.isArray(filters.approvalstatus) && filters.approvalstatus.length > 0) {
      cleanedFilters.approvalstatus = filters.approvalstatus;
    }
    if (filters.code && filters.code.trim()) {
      cleanedFilters.code = filters.code.trim();
      cleanedFilters.offerCode = filters.code.trim();
    }

    onApply(cleanedFilters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof CustomerOfferFilters, value: any) => {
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
              options={FIELD_OPTIONS}
              placeholder="Select field"
            />
          </div>

          {selectedField === 'date' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">From Date</label>
                <input
                  type="date"
                  value={filters.from || filters.startDate || ''}
                  onChange={(e) => {
                    updateFilter('from', e.target.value);
                    updateFilter('startDate', e.target.value);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">To Date</label>
                <input
                  type="date"
                  value={filters.to || filters.endDate || ''}
                  onChange={(e) => {
                    updateFilter('to', e.target.value);
                    updateFilter('endDate', e.target.value);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {selectedField === 'customer' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer</label>
              <CustomMultiSearchSelect
                value={((filters.customer && filters.customer.length > 0) ? filters.customer : (filters.customerId || [])).map(String)}
                onChange={(vals: string[]) => {
                  const nums = vals.map(v => parseInt(v, 10)).filter(n => !isNaN(n));
                  setFilters(prev => ({ ...prev, customer: nums, customerId: vals }));
                }}
                options={customerOptions.filter(o => o.value !== '')}
                placeholder="Select Customers"
              />
            </div>
          )}

          {selectedField === 'enquiry' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Enquiry</label>
              <CustomMultiSearchSelect
                value={((filters.enquiry && filters.enquiry.length > 0) ? filters.enquiry : (filters.enquiryId || [])).map(String)}
                onChange={(vals: string[]) => {
                  const nums = vals.map(v => parseInt(v, 10)).filter(n => !isNaN(n));
                  setFilters(prev => ({ ...prev, enquiry: nums, enquiryId: vals }));
                }}
                options={enquiryOptions.filter(o => o.value !== '')}
                placeholder="Select Enquiries"
              />
            </div>
          )}

          {selectedField === 'sales_person' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Sales Person</label>
              <CustomMultiSearchSelect
                value={((filters.sales_person && filters.sales_person.length > 0) ? filters.sales_person : (filters.salesPersonId || [])).map(String)}
                onChange={(vals: string[]) => {
                  const nums = vals.map(v => parseInt(v, 10)).filter(n => !isNaN(n));
                  setFilters(prev => ({ ...prev, sales_person: nums, salesPersonId: vals }));
                }}
                options={salesPersonOptions.filter(o => o.value !== '')}
                placeholder="Select Sales Persons"
              />
            </div>
          )}

          {selectedField === 'approvalstatus' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Approval Status</label>
              <CustomMultiSearchSelect
                value={filters.approvalstatus || []}
                onChange={(vals: string[]) => updateFilter('approvalstatus', vals)}
                options={APPROVAL_STATUS_OPTIONS}
                placeholder="Select Approval Status"
              />
            </div>
          )}

          {selectedField === 'code' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer Offer Code</label>
              <input
                type="text"
                placeholder="Enter offer code (e.g. QT0085)"
                value={filters.code || filters.offerCode || ''}
                onChange={(e) => {
                  updateFilter('code', e.target.value);
                  updateFilter('offerCode', e.target.value);
                }}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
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
