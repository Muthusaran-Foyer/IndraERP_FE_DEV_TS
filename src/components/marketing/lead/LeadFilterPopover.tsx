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
  { label: 'Lead ID', value: 'LeadId' },
  { label: 'First Name', value: 'LeadFirstName' },
  { label: 'Last Name', value: 'LeadLastName' },
  { label: 'Company Name', value: 'CompanyName' },
  { label: 'Lead Owner', value: 'Lead_Owner' },
  { label: 'Industry', value: 'Lead_Industry' },
  { label: 'Country', value: 'Country' },
  { label: 'City', value: 'City' },
  { label: 'Lead Status', value: 'Lead_Status' },
  { label: 'Lead Source', value: 'LeadSource' },
  { label: 'Created Date Range', value: 'dateRange' }
];

export interface LeadFilterValues {
  LeadId?: string;
  LeadFirstName?: string;
  LeadLastName?: string;
  CompanyName?: string;
  Lead_Owner?: string;
  Country?: string;
  City?: string;
  LeadSource?: string;
  Lead_Industry?: string;
  Lead_Status?: string;
  from?: string;
  to?: string;
}

interface LeadFilterPopoverProps {
  initialFilters: LeadFilterValues;
  onApply: (filters: LeadFilterValues) => void;
  onReset: () => void;
  primaryColor: string;
}

export function LeadFilterPopover({
  initialFilters,
  onApply,
  onReset,
  primaryColor
}: LeadFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedField, setSelectedField] = useState('LeadId');

  const [leadId, setLeadId] = useState(initialFilters.LeadId || '');
  const [firstName, setFirstName] = useState(initialFilters.LeadFirstName || '');
  const [lastName, setLastName] = useState(initialFilters.LeadLastName || '');
  const [companyName, setCompanyName] = useState(initialFilters.CompanyName || '');
  const [leadOwner, setLeadOwner] = useState(initialFilters.Lead_Owner || '');
  const [industry, setIndustry] = useState(initialFilters.Lead_Industry || '');
  const [country, setCountry] = useState(initialFilters.Country || '');
  const [city, setCity] = useState(initialFilters.City || '');
  const [status, setStatus] = useState(initialFilters.Lead_Status || '');
  const [source, setSource] = useState(initialFilters.LeadSource || '');
  const [fromDate, setFromDate] = useState(initialFilters.from || '');
  const [toDate, setToDate] = useState(initialFilters.to || '');

  // Active filters count
  const activeCount = [
    leadId, firstName, lastName, companyName, leadOwner, industry, country, city, status, source, fromDate, toDate
  ].filter(val => val && val.trim() !== '' && val !== 'All').length;

  useEffect(() => {
    if (isOpen) {
      setLeadId(initialFilters.LeadId || '');
      setFirstName(initialFilters.LeadFirstName || '');
      setLastName(initialFilters.LeadLastName || '');
      setCompanyName(initialFilters.CompanyName || '');
      setLeadOwner(initialFilters.Lead_Owner || '');
      setIndustry(initialFilters.Lead_Industry || '');
      setCountry(initialFilters.Country || '');
      setCity(initialFilters.City || '');
      setStatus(initialFilters.Lead_Status || '');
      setSource(initialFilters.LeadSource || '');
      setFromDate(initialFilters.from || '');
      setToDate(initialFilters.to || '');
    }
  }, [isOpen, initialFilters]);

  const handleReset = () => {
    setSelectedField('LeadId');
    setLeadId('');
    setFirstName('');
    setLastName('');
    setCompanyName('');
    setLeadOwner('');
    setIndustry('');
    setCountry('');
    setCity('');
    setStatus('');
    setSource('');
    setFromDate('');
    setToDate('');
    onReset();
    setIsOpen(false);
  };

  const handleApply = () => {
    onApply({
      LeadId: leadId || undefined,
      LeadFirstName: firstName || undefined,
      LeadLastName: lastName || undefined,
      CompanyName: companyName || undefined,
      Lead_Owner: leadOwner || undefined,
      Country: country || undefined,
      City: city || undefined,
      LeadSource: source || undefined,
      Lead_Industry: industry || undefined,
      Lead_Status: status || undefined,
      from: fromDate || undefined,
      to: toDate || undefined,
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
      <PopoverContent className="w-80 p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl animate-in fade-in zoom-in-95 duration-100" align="start">
        <div className="flex items-center justify-between border-b pb-2 mb-3 border-slate-100 dark:border-slate-800">
          <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">Advanced Filter</span>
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

          {selectedField === 'LeadId' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Lead ID</label>
              <Input
                type="text"
                placeholder="Enter lead ID..."
                value={leadId}
                onChange={(e) => setLeadId(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'LeadFirstName' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">First Name</label>
              <Input
                type="text"
                placeholder="Enter first name..."
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'LeadLastName' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Last Name</label>
              <Input
                type="text"
                placeholder="Enter last name..."
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'CompanyName' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Company Name</label>
              <Input
                type="text"
                placeholder="Enter company name..."
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'Lead_Owner' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Lead Owner</label>
              <Input
                type="text"
                placeholder="Enter owner name..."
                value={leadOwner}
                onChange={(e) => setLeadOwner(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'Lead_Industry' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Industry</label>
              <Input
                type="text"
                placeholder="e.g. Technology"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'Country' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Country</label>
              <Input
                type="text"
                placeholder="Enter country..."
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'City' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">City</label>
              <Input
                type="text"
                placeholder="Enter city..."
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-9 text-sm text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'Lead_Status' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              >
                <option value="">All Statuses</option>
                <option value="open">Open</option>
                <option value="contacted">Contacted</option>
                <option value="qualified">Qualified</option>
                <option value="unqualified">Unqualified</option>
                <option value="proposal sent">Proposal Sent</option>
                <option value="negotiation">Negotiation</option>
                <option value="converted">Converted</option>
                <option value="disqualified">Disqualified</option>
                <option value="nurturing">Nurturing</option>
              </select>
            </div>
          )}

          {selectedField === 'LeadSource' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Source</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              >
                <option value="">All Sources</option>
                <option value="Website">Website</option>
                <option value="Referral">Referral</option>
                <option value="LinkedIn">LinkedIn</option>
                <option value="Email Campaign">Email Campaign</option>
                <option value="Cold Call">Cold Call</option>
                <option value="Google Ads">Google Ads</option>
              </select>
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
