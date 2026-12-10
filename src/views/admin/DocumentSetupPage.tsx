import { useState, useMemo } from 'react';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Pencil, Search, Download, MoreVertical, Trash2 } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useDocumentMasterQuery } from '@/hooks/useDocumentMasterQuery';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { documentMasterService, computeDocumentPreview } from '@/services/admin/documentMasterService';

const mapApiDoc = (apiDoc: any) => {
  const prefix = apiDoc.autogen_prefix || '';
  const docLength = Number(apiDoc.doc_length) || 9;
  const lastGen = apiDoc.last_generated_no || '';
  const startNo = apiDoc.autogen_startno || '1';
  const preview = apiDoc.next_number_preview || computeDocumentPreview(prefix, docLength, lastGen, startNo);

  return {
    id: apiDoc.id,
    group: apiDoc.autogen_formgroup || 'Admin',
    name: apiDoc.autogen_formname || '',
    type: apiDoc.autogen_type || 'Auto',
    prefix: prefix,
    suffix: apiDoc.autogen_suffix || '',
    docLength: docLength,
    start: startNo,
    lastGenerated: lastGen || '-',
    nextPreview: preview,
    status: Number(apiDoc.workflow_status) === 1 ? 'Active' : 'Inactive',
    raw: apiDoc
  };
};

export default function DocumentSetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);

  const { primaryColor } = useStore();

  const { data: response, isLoading: loading } = useDocumentMasterQuery(
    currentPage,
    searchQuery,
    'All',
    entriesPerPage
  );

  const rawDocuments = response?.results || [];
  const documents = rawDocuments.map(mapApiDoc);

  const handleDelete = async (id: number | string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete sequence configuration for "${name}"?`)) {
      return;
    }
    try {
      await documentMasterService.deleteDocumentSetup(id);
      toast.success(`Sequence "${name}" deleted successfully`);
      queryClient.invalidateQueries({ queryKey: ['documentMaster'] });
    } catch (err: any) {
      console.error('Delete error:', err);
      toast.error(err?.response?.data?.message || err?.message || 'Failed to delete sequence');
    }
  };

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'group',
      header: 'Form Group',
      className: "w-32 text-xs",
      render: (doc: any) => (
        <span className="font-semibold text-slate-600 dark:text-slate-400">{doc.group}</span>
      )
    },
    {
      key: 'name',
      header: 'Document Name',
      render: (doc: any) => (
        <span className="text-sm text-slate-900 dark:text-white font-bold">{doc.name}</span>
      )
    },
    {
      key: 'prefix',
      header: 'Prefix',
      className: "w-24",
      render: (doc: any) => (
        <span className="text-xs text-indigo-700 dark:text-indigo-400 font-bold font-mono bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-200/60 dark:border-indigo-800/60">
          {doc.prefix || '-'}
        </span>
      )
    },
    {
      key: 'docLength',
      header: 'Total Length',
      className: "w-28 text-center",
      render: (doc: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-300 font-mono font-medium">{doc.docLength} chars</span>
      )
    },
    {
      key: 'lastGenerated',
      header: 'Last Generated',
      className: "w-36",
      render: (doc: any) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
          {doc.lastGenerated}
        </span>
      )
    },
    {
      key: 'nextPreview',
      header: 'Next Code Preview',
      className: "w-44",
      render: (doc: any) => (
        <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-md border border-emerald-200/60 dark:border-emerald-800/60">
          {doc.nextPreview}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      className: "w-24 text-center",
      render: (doc: any) => (
        <Badge
          variant={doc.status === 'Active' ? 'default' : 'secondary'}
          className={
            doc.status === 'Active'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] uppercase font-bold'
              : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-[10px] uppercase font-bold'
          }
        >
          {doc.status}
        </Badge>
      )
    }
  ], []);

  const actions = (doc: any) => {
    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36 border-slate-200 dark:border-slate-700 shadow-sm rounded-xl">
            <DropdownMenuItem 
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/admin/doc-setup/edit/${doc.id}`, { state: { document: doc.raw || doc } });
              }}
              className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Pencil className="h-4 w-4 text-blue-500 mr-2" />
              Edit Setup
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={(e) => {
                e.stopPropagation();
                handleDelete(doc.id, doc.name);
              }}
              className="cursor-pointer font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 className="h-4 w-4 text-red-500 mr-2" />
              Delete Setup
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const handleExport = () => {
    const headers = ['Form Group', 'Form Name', 'Prefix', 'Total Length', 'Start No', 'Last Generated', 'Next Preview', 'Status'];
    const csvContent = [
      headers.join(','),
      ...documents.map(d => [
        `"${d.group}"`,
        `"${d.name}"`,
        `"${d.prefix}"`,
        `"${d.docLength}"`,
        `"${d.start}"`,
        `"${d.lastGenerated}"`,
        `"${d.nextPreview}"`,
        `"${d.status}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `document_setup_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Document setup exported successfully');
  };

  const isClientSide = searchQuery !== '' || entriesPerPage !== 10;

  // Filtering Logic
  const filteredDocs = isClientSide
    ? documents.filter(doc => {
      const matchesSearch =
        doc.group.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.prefix.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.nextPreview.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    })
    : documents;

  // Pagination Logic
  const totalRecords = isClientSide ? filteredDocs.length : (response?.count || 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 pb-20 space-y-3 text-left min-h-screen"
    >
      {/* Breadcrumbs */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/admin/system-setup">Admin</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Document Setup</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header bar controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Document Sequence Setup</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} DOCUMENT SEQUENCES DEFINED
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
            Total records: {totalRecords}
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by name, prefix, next code..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>
        </div>

        {/* Table data structure */}
        <ReusableTable
          columns={columns}
          data={isClientSide ? filteredDocs : documents}
          actions={actions}
          loading={loading}
          page={currentPage}
          pageSize={entriesPerPage}
          totalRecords={totalRecords}
          onChangePage={(p) => setCurrentPage(p)}
          onChangePageSize={(s) => {
            setEntriesPerPage(s);
            setCurrentPage(1);
          }}
          borderless={true}
          showGear={true}
          showRowsPerPage={false}
        />
      </div>
    </motion.div>
  );
}
