import React, { useState, useEffect } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface FilterField {
  label: string;
  value: string;
}

const filterFields: FilterField[] = [
  { label: 'Deal Name', value: 'Deal_Name' },
  { label: 'Deal Stage', value: 'Deal_Stage' },
  { label: 'Deal Type', value: 'Deal_Type' },
  { label: 'Company', value: 'Company' },
  { label: 'Contact', value: 'Contact' },
  { label: 'Deal Owner', value: 'Deal_Owner' },
  { label: 'Deal Value Range', value: 'valueRange' },
  { label: 'Expected Close Date', value: 'Expected_Close_Date' },
  { label: 'Created Date Range', value: 'dateRange' }
];

export interface OpportunityFilterValues {
  Deal_Name?: string;
  Deal_Stage?: string;
  Deal_Type?: string;
  Company?: string;
  Contact?: string;
  Deal_Owner?: string;
  Min_Value?: number;
  Max_Value?: number;
  Expected_Close_Date?: string;
  from?: string;
  to?: string;
}

interface OpportunityFilterPopoverProps {
  initialFilters: OpportunityFilterValues;
  onApply: (filters: OpportunityFilterValues) => void;
  onReset: () => void;
  primaryColor: string;
}

export function OpportunityFilterPopover({
  initialFilters,
  onApply,
  onReset,
  primaryColor
}: OpportunityFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedField, setSelectedField] = useState('Deal_Name');

  const [dealName, setDealName] = useState(initialFilters.Deal_Name || '');
  const [dealStage, setDealStage] = useState(initialFilters.Deal_Stage || '');
  const [dealType, setDealType] = useState(initialFilters.Deal_Type || '');
  const [company, setCompany] = useState(initialFilters.Company || '');
  const [contact, setContact] = useState(initialFilters.Contact || '');
  const [dealOwner, setDealOwner] = useState(initialFilters.Deal_Owner || '');
  const [minValue, setMinValue] = useState<string>(initialFilters.Min_Value !== undefined ? String(initialFilters.Min_Value) : '');
  const [maxValue, setMaxValue] = useState<string>(initialFilters.Max_Value !== undefined ? String(initialFilters.Max_Value) : '');
  const [expectedCloseDate, setExpectedCloseDate] = useState(initialFilters.Expected_Close_Date || '');
  const [fromDate, setFromDate] = useState(initialFilters.from || '');
  const [toDate, setToDate] = useState(initialFilters.to || '');

  // Calculate active filter count
  const activeCount = [
    dealName, dealStage, dealType, company, contact, dealOwner, minValue, maxValue, expectedCloseDate, fromDate, toDate
  ].filter(val => val !== undefined && val !== null && String(val).trim() !== '' && val !== 'All').length;

  useEffect(() => {
    if (isOpen) {
      setDealName(initialFilters.Deal_Name || '');
      setDealStage(initialFilters.Deal_Stage || '');
      setDealType(initialFilters.Deal_Type || '');
      setCompany(initialFilters.Company || '');
      setContact(initialFilters.Contact || '');
      setDealOwner(initialFilters.Deal_Owner || '');
      setMinValue(initialFilters.Min_Value !== undefined ? String(initialFilters.Min_Value) : '');
      setMaxValue(initialFilters.Max_Value !== undefined ? String(initialFilters.Max_Value) : '');
      setExpectedCloseDate(initialFilters.Expected_Close_Date || '');
      setFromDate(initialFilters.from || '');
      setToDate(initialFilters.to || '');
    }
  }, [isOpen, initialFilters]);

  const handleReset = () => {
    setSelectedField('Deal_Name');
    setDealName('');
    setDealStage('');
    setDealType('');
    setCompany('');
    setContact('');
    setDealOwner('');
    setMinValue('');
    setMaxValue('');
    setExpectedCloseDate('');
    setFromDate('');
    setToDate('');
    onReset();
    setIsOpen(false);
  };

  const handleApply = () => {
    onApply({
      Deal_Name: dealName || undefined,
      Deal_Stage: dealStage || undefined,
      Deal_Type: dealType || undefined,
      Company: company || undefined,
      Contact: contact || undefined,
      Deal_Owner: dealOwner || undefined,
      Min_Value: minValue !== '' ? Number(minValue) : undefined,
      Max_Value: maxValue !== '' ? Number(maxValue) : undefined,
      Expected_Close_Date: expectedCloseDate || undefined,
      from: fromDate || undefined,
      to: toDate || undefined
    });
    setIsOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger render={
        <button className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer">
          <Filter className="h-3.5 w-3.5" /> Filter
          {activeCount > 0 && (
            <span className="ml-1 text-[10px] bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-extrabold px-1.5 py-0.5 rounded-full">
              {activeCount}
            </span>
          )}
        </button>
      } />
      <PopoverContent className="w-[820px] max-w-[105vw] p-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl animate-in fade-in zoom-in-95 duration-100" align="start">
        <div className="flex items-center justify-between border-b pb-2 mb-3 border-slate-100 dark:border-slate-800">
          <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">Advanced Opportunity Filter</span>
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
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Field</label>
            <select
              value={selectedField}
              onChange={(e) => setSelectedField(e.target.value)}
              className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
            >
              {filterFields.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          {selectedField === 'Deal_Name' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Deal Name</label>
              <Input
                type="text"
                placeholder="Enter deal name..."
                value={dealName}
                onChange={(e) => setDealName(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'Deal_Stage' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Deal Stage</label>
              <select
                value={dealStage}
                onChange={(e) => setDealStage(e.target.value)}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              >
                <option value="">All Stages</option>
                <option value="Qualification">Qualification</option>
                <option value="Proposal">Proposal</option>
                <option value="Negotiation">Negotiation</option>
                <option value="Closed Won">Closed Won</option>
                <option value="Closed Lost">Closed Lost</option>
              </select>
            </div>
          )}

          {selectedField === 'Deal_Type' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Deal Type</label>
              <select
                value={dealType}
                onChange={(e) => setDealType(e.target.value)}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              >
                <option value="">All Types</option>
                <option value="Existing Business">Existing Business</option>
                <option value="New Business">New Business</option>
                <option value="Upsell">Upsell</option>
                <option value="Renewal">Renewal</option>
              </select>
            </div>
          )}

          {selectedField === 'Company' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Company</label>
              <Input
                type="text"
                placeholder="Enter company..."
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'Contact' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Contact</label>
              <Input
                type="text"
                placeholder="Enter contact name..."
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'Deal_Owner' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Deal Owner</label>
              <Input
                type="text"
                placeholder="Enter owner name..."
                value={dealOwner}
                onChange={(e) => setDealOwner(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'valueRange' && (
            <>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Min Value</label>
                <Input
                  type="number"
                  placeholder="e.g. 1000"
                  value={minValue}
                  onChange={(e) => setMinValue(e.target.value)}
                  className="h-9 text-sm text-slate-700 dark:text-slate-200"
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Max Value</label>
                <Input
                  type="number"
                  placeholder="e.g. 100000"
                  value={maxValue}
                  onChange={(e) => setMaxValue(e.target.value)}
                  className="h-9 text-sm text-slate-700 dark:text-slate-200"
                />
              </div>
            </>
          )}

          {selectedField === 'Expected_Close_Date' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Expected Close Date</label>
              <input
                type="date"
                value={expectedCloseDate}
                onChange={(e) => setExpectedCloseDate(e.target.value)}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'dateRange' && (
            <>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">From Date</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">To Date</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 mt-2">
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
