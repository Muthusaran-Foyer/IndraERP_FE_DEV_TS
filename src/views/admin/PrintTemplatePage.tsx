import { useState, useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Pencil, Eye, Trash2, Plus, Search, Download, Printer, MoreVertical } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { printTemplateService, PrintTemplate } from '@/services/admin/printTemplateService';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

export default function PrintTemplatePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [menuFilter, setMenuFilter] = useState('All');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTargetId, setDeleteTargetId] = useState<number | string | null>(null);
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();

  // Fetch templates via API
  const { data: apiResponse, isLoading } = useQuery({
    queryKey: ['printTemplates', currentPage, searchQuery, menuFilter],
    queryFn: async () => {
      if (searchQuery.trim()) {
        return await printTemplateService.searchPrintTemplates(searchQuery.trim(), currentPage);
      }
      return await printTemplateService.getPrintTemplates(currentPage);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number | string) => printTemplateService.deletePrintTemplate(id),
    onSuccess: () => {
      toast.success('Print template deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['printTemplates'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to delete template');
    }
  });

  const rawList: PrintTemplate[] = useMemo(() => {
    if (!apiResponse) return [];
    return apiResponse.results || (Array.isArray(apiResponse) ? apiResponse : []);
  }, [apiResponse]);

  const filteredTemplates = useMemo(() => {
    return rawList.filter(t => {
      const codeStr = String(t.template_code || t.id || '');
      const nameStr = String(t.template_name || '');
      const descStr = String(t.description || '');
      const menuStr = String(t.menu_type || '');

      const matchesSearch =
        codeStr.toLowerCase().includes(searchQuery.toLowerCase()) ||
        nameStr.toLowerCase().includes(searchQuery.toLowerCase()) ||
        descStr.toLowerCase().includes(searchQuery.toLowerCase()) ||
        menuStr.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesMenu = menuFilter === 'All' || menuStr === menuFilter;

      return matchesSearch && matchesMenu;
    });
  }, [rawList, searchQuery, menuFilter]);

  const totalRecords = apiResponse?.count || filteredTemplates.length;

  const handleExport = () => {
    const headers = ['Template ID', 'Template Code', 'Template Name', 'Description', 'Menu Type', 'Language', 'Created Date'];
    const csvContent = [
      headers.join(','),
      ...filteredTemplates.map(t => [
        `"${t.id || ''}"`,
        `"${t.template_code || ''}"`,
        `"${t.template_name || ''}"`,
        `"${t.description || ''}"`,
        `"${t.menu_type || ''}"`,
        `"${t.language || ''}"`,
        `"${t.created_date ? String(t.created_date).slice(0, 10) : ''}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `print_templates_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Templates list exported successfully');
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Print Template Details List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Print Template Details List</h2>
          <table>
            <thead>
              <tr>
                <th>Template Code</th>
                <th>Template Name</th>
                <th>Menu Item</th>
                <th>Language</th>
                <th>Created Date</th>
              </tr>
            </thead>
            <tbody>
              ${filteredTemplates.map(t => `
                <tr>
                  <td>${t.template_code || t.id}</td>
                  <td>${t.template_name}</td>
                  <td>${t.menu_type}</td>
                  <td>${t.language}</td>
                  <td>${t.created_date ? String(t.created_date).slice(0, 10) : ''}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleDeleteClick = (id: number | string) => {
    setDeleteTargetId(id);
  };

  const handleConfirmDelete = () => {
    if (deleteTargetId !== null) {
      deleteMutation.mutate(deleteTargetId, {
        onSettled: () => setDeleteTargetId(null)
      });
    }
  };

  const menuOptions = Array.from(new Set(rawList.map(t => t.menu_type).filter(Boolean)));

  const columns: ColumnConfig<PrintTemplate>[] = useMemo(() => [
    {
      key: 'template_code',
      header: 'Template Code',
      className: "w-32 text-[10px] font-bold uppercase",
      render: (tmpl) => (
        <span
          onClick={() => navigate(`/admin/print-template/overview/${tmpl.id}`)}
          className="font-bold text-xs hover:underline cursor-pointer font-mono tracking-tight"
          style={{ color: primaryColor }}
        >
          {tmpl.template_code || tmpl.id}
        </span>
      )
    },
    {
      key: 'template_name',
      header: 'Template Name',
      className: "w-56",
      sticky: true,
      render: (tmpl) => <span className="text-sm text-slate-900 dark:text-white font-bold tracking-tight">{tmpl.template_name}</span>
    },
    {
      key: 'description',
      header: 'Description',
      render: (tmpl) => <span className="text-xs text-slate-500 dark:text-slate-400 leading-normal">{tmpl.description}</span>
    },
    {
      key: 'menu_type',
      header: 'Menu Item',
      className: "w-36",
      render: (tmpl) => <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-xs text-slate-700 dark:text-slate-300 font-semibold">{tmpl.menu_type}</span>
    },
    {
      key: 'language',
      header: 'Language',
      className: "w-24",
      render: (tmpl) => <span className="text-xs text-slate-600 dark:text-slate-300 capitalize">{tmpl.language}</span>
    },
    {
      key: 'created_date',
      header: 'Created Date',
      className: "w-32",
      render: (tmpl) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{tmpl.created_date ? String(tmpl.created_date).slice(0, 10) : 'N/A'}</span>
    }
  ], []);

  const actions = (tmpl: PrintTemplate) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40 border-slate-200 dark:border-slate-700 shadow-sm rounded-xl">
          <DropdownMenuItem asChild className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
            <Link to={`/admin/print-template/edit/${tmpl.id}`} className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-green-500" />
              Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => tmpl.id && handleDeleteClick(tmpl.id)}
            className="cursor-pointer font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 focus:text-rose-700 focus:bg-rose-50 dark:focus:bg-rose-950/20"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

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
            <BreadcrumbLink render={<NavLink to="/admin/print-template">Admin</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Print Template Details</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header bar controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Print Template Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} TEMPLATES DEFINED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid Container */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Menu Filter */}
            <Select value={menuFilter} onValueChange={(val) => {
              setMenuFilter(val ?? "All");
              setCurrentPage(1);
            }}>
              <SelectTrigger className="w-full sm:w-[140px] h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs font-medium">
                <SelectValue placeholder="Menu Item" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Menu Items</SelectItem>
                {menuOptions.map(opt => (
                  <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by ID, name or description..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Create Trigger */}
            <Link
              to="/admin/print-template/create"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Create Template
            </Link>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={filteredTemplates}
            actions={actions}
            title="No templates found"
            page={currentPage}
            pageSize={entriesPerPage}
            totalRecords={totalRecords}
            loading={isLoading}
            onChangePage={(p) => setCurrentPage(p)}
            onChangePageSize={(s) => {
              setEntriesPerPage(s);
              setCurrentPage(1);
            }}
            showRowsPerPage={false}
          />
        </div>
      </div>

      {/* Warning Confirmation Modal before Delete */}
      <ConfirmationDeleteBox
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={handleConfirmDelete}
        title="Warning: Delete Print Template?"
        description="Are you sure you want to delete this print template? This action cannot be undone."
        isDeleting={deleteMutation.isPending}
      />
    </motion.div>
  );
}
