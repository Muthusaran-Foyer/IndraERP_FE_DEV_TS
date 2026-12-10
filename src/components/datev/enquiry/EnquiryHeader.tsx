import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDatevEnquiryStore } from '@/store/useDatevEnquiryStore';
import { useStore } from '@/store/useStore';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

interface EnquiryHeaderProps {
  onExport?: () => void;
}

export function DatevEnquiryHeader({ onExport }: EnquiryHeaderProps) {
  const { filters, setFilters, totalRecords, enquiries } = useDatevEnquiryStore();
  const { primaryColor } = useStore();
  const [searchTerm, setSearchTerm] = useState(filters.searchQuery);
  const navigate = useNavigate();

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters({ searchQuery: searchTerm });
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm, setFilters]);

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
  };

  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0">
      <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
        Total records: {totalRecords || enquiries.length}
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
        {/* Live Search */}
        <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
          <Input
            placeholder="Search DATEV records..."
            className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSearchSubmit();
            }}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
          <Button
            className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
            style={{ backgroundColor: primaryColor }}
            onClick={() => navigate('/datev/enquiry/create')}
          >
            <Plus className="h-4 w-4" /> Create DATEV Entry
          </Button>
        </div>
      </div>
    </div>
  );
}
