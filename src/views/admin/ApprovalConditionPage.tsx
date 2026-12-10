import { useState, useMemo, useEffect } from 'react';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Search, Download, Printer, Plus, Edit, Trash2 } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useApprovalConditionsQuery } from '@/hooks/useApprovalConditionsQuery';
import { useQueryClient } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

export default function ApprovalConditionPage() {
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
    const [entriesPerPage, setEntriesPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const { primaryColor } = useStore();

    const queryClient = useQueryClient();
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editingConditionId, setEditingConditionId] = useState<number | string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Dropdown data options
    const [workflowsList, setWorkflowsList] = useState<any[]>([]);

    const [formState, setFormState] = useState({
        field_name: '',
        operator: 'EQUALS',
        value: '',
        logical_operator: 'AND',
        display_order: 1,
        workflow: 0,
    });

    // Delete dialog states
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [deletingId, setDeletingId] = useState<number | string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchQuery(searchQuery);
        }, 400);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    // Fetch Workflows dropdown options
    useEffect(() => {
        const fetchWorkflows = async () => {
            try {
                const res = await workflowService.getApprovalWorkflows(1, '', 1000);
                setWorkflowsList(res.results || []);
            } catch (err) {
                console.error('Failed to load workflows list:', err);
            }
        };
        fetchWorkflows();
    }, []);

    const { data: response, isLoading } = useApprovalConditionsQuery(currentPage, debouncedSearchQuery, entriesPerPage);

    const conditionsList = response?.results || [];
    const totalRecords = response?.count || 0;

    const resetForm = () => {
        setFormState({
            field_name: '',
            operator: 'EQUALS',
            value: '',
            logical_operator: 'AND',
            display_order: 1,
            workflow: workflowsList.length > 0 ? workflowsList[0].id : 0,
        });
    };

    const handleCreateOpen = () => {
        resetForm();
        setIsCreateModalOpen(true);
    };

    const handleEditClick = (item: any) => {
        setEditingConditionId(item.id);
        const workflowId = typeof item.workflow === 'object' ? item.workflow?.id : item.workflow;

        setFormState({
            field_name: item.field_name || '',
            operator: item.operator || 'EQUALS',
            value: item.value || '',
            logical_operator: item.logical_operator || 'AND',
            display_order: Number(item.display_order) || 1,
            workflow: Number(workflowId) || 0,
        });
        setIsEditOpen(true);
    };

    const handleCreateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formState.workflow || !formState.field_name.trim()) {
            toast.error('Please fill in required fields');
            return;
        }
        setIsSubmitting(true);
        try {
            await workflowService.createApprovalCondition({
                field_name: formState.field_name,
                operator: formState.operator,
                value: formState.value,
                logical_operator: formState.logical_operator,
                display_order: Number(formState.display_order),
                workflow: Number(formState.workflow),
            });
            toast.success('Approval Condition created successfully');
            setIsCreateModalOpen(false);
            resetForm();
            queryClient.invalidateQueries({ queryKey: ['approvalConditionsPaginated'] });
        } catch (error: any) {
            console.error('Failed to create approval condition:', error);
            toast.error(error?.message || 'Failed to create approval condition');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingConditionId) return;
        if (!formState.workflow || !formState.field_name.trim()) {
            toast.error('Please fill in required fields');
            return;
        }
        setIsSubmitting(true);
        try {
            await workflowService.updateApprovalCondition(editingConditionId, {
                field_name: formState.field_name,
                operator: formState.operator,
                value: formState.value,
                logical_operator: formState.logical_operator,
                display_order: Number(formState.display_order),
                workflow: Number(formState.workflow),
            });
            toast.success('Approval Condition updated successfully');
            setIsEditOpen(false);
            resetForm();
            queryClient.invalidateQueries({ queryKey: ['approvalConditionsPaginated'] });
        } catch (error: any) {
            console.error('Failed to update approval condition:', error);
            toast.error(error?.message || 'Failed to update approval condition');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteClick = (id: number | string) => {
        setDeletingId(id);
        setIsDeleteOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!deletingId) return;
        setIsDeleting(true);
        try {
            await workflowService.deleteApprovalCondition(deletingId);
            toast.success('Approval Condition deleted successfully');
            setIsDeleteOpen(false);
            queryClient.invalidateQueries({ queryKey: ['approvalConditionsPaginated'] });
        } catch (error: any) {
            console.error('Failed to delete approval condition:', error);
            toast.error(error?.message || 'Failed to delete approval condition');
        } finally {
            setIsDeleting(false);
            setDeletingId(null);
        }
    };

    const getWorkflowName = (workflowObj: any) => {
        if (!workflowObj) return '-';
        if (typeof workflowObj === 'object') {
            return workflowObj.workflow_name || `Rule #${workflowObj.id}`;
        }
        const found = workflowsList.find((w: any) => Number(w.id) === Number(workflowObj));
        return found ? found.workflow_name : `Rule #${workflowObj}`;
    };

    const formatDateTime = (dateStr?: string) => {
        if (!dateStr) return '-';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return dateStr;
        }
    };

    const handleExport = () => {
        const headers = ['ID', 'Approval Name', 'Field Name', 'Operator', 'Value', 'Logical Operator', 'Display Order', 'Created At'];
        const csvContent = [
            headers.join(','),
            ...conditionsList.map((item: any) => [
                `"${item.id}"`,
                `"${getWorkflowName(item.workflow)}"`,
                `"${item.field_name || ''}"`,
                `"${item.operator || ''}"`,
                `"${item.value || ''}"`,
                `"${item.logical_operator || ''}"`,
                `"${item.display_order || 1}"`,
                `"${item.created_at || ''}"`
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `approval_conditions_export_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('Approval conditions list exported successfully');
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
      <html>
        <head>
          <title>Approval Conditions List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Approval Conditions List</h2>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Approval Name</th>
                <th>Field Name</th>
                <th>Operator</th>
                <th>Value</th>
                <th>Logical Op</th>
              </tr>
            </thead>
            <tbody>
              ${conditionsList.map((item: any) => `
                <tr>
                  <td>${item.id}</td>
                  <td>${getWorkflowName(item.workflow)}</td>
                  <td>${item.field_name || ''}</td>
                  <td>${item.operator || ''}</td>
                  <td>"${item.value || ''}"</td>
                  <td>${item.logical_operator || 'AND'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() {
                window.close();
              };
            };
          </script>
        </body>
      </html>
    `);
        printWindow.document.close();
    };

    const columns: ColumnConfig<any>[] = useMemo(() => [
        {
            key: 'id',
            header: 'ID',
            className: "w-24 text-xs font-mono text-left",
            render: (item: any) => <span className="font-bold text-slate-900 dark:text-white">{item.id}</span>
        },
        {
            key: 'workflow',
            header: 'Approval Name',
            className: "text-left min-w-[220px]",
            render: (item: any) => (
                <span className="text-sm text-slate-800 dark:text-slate-200 font-semibold">
                    {getWorkflowName(item.workflow)}
                </span>
            )
        },
        {
            key: 'field_name',
            header: 'Field Name',
            className: "text-left font-mono text-xs font-bold text-blue-600 dark:text-blue-400 min-w-[180px]",
            render: (item: any) => <span>{item.field_name}</span>
        },
        {
            key: 'operator',
            header: 'Operator',
            className: "w-32 text-left font-mono text-xs text-slate-700 dark:text-slate-300 font-bold",
            render: (item: any) => <span>{item.operator}</span>
        },
        {
            key: 'value',
            header: 'Value',
            className: "text-left font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 min-w-[150px]",
            render: (item: any) => <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">"{item.value}"</span>
        },
        {
            key: 'logical_operator',
            header: 'Logical Op',
            className: "w-28 text-left text-xs font-bold text-slate-600 dark:text-slate-400",
            render: (item: any) => <span>{item.logical_operator || 'AND'}</span>
        },
        {
            key: 'created_at',
            header: 'Created At',
            className: "w-44 text-left text-xs text-slate-500 dark:text-slate-400 font-medium",
            render: (item: any) => <span>{formatDateTime(item.created_at)}</span>
        },
        {
            key: 'actions',
            header: 'Actions',
            className: "w-28 text-center",
            render: (item: any) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        onClick={() => handleEditClick(item)}
                        className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 transition-colors cursor-pointer bg-transparent border-0"
                        title="Edit Condition"
                    >
                        <Edit className="h-4 w-4" />
                    </button>
                    <button
                        onClick={() => handleDeleteClick(item.id)}
                        className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:text-rose-850 transition-colors cursor-pointer bg-transparent border-0"
                        title="Delete Condition"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            )
        }
    ], [workflowsList]);

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-[1600px] mx-auto p-2 space-y-3 text-left"
        >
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
                    <BreadcrumbItem>
                        <BreadcrumbLink render={<NavLink to="/admin/approvals/approval-event">Approvals</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">Approval Condition</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Approval Condition Setup</h2>
                        <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
                            {totalRecords} CONDITIONS CONFIGURED
                        </div>
                    </div>

                    <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
                        <div className="flex items-center gap-4 lg:self-end">
                            <button
                                onClick={handlePrint}
                                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer bg-transparent border-0"
                            >
                                <Printer className="h-3.5 w-3.5" /> Print
                            </button>
                            <button
                                onClick={handleExport}
                                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer bg-transparent border-0"
                            >
                                <Download className="h-3.5 w-3.5" /> Export CSV
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full xl:w-auto">
                        <div className="relative w-full sm:w-[280px]">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                            <Input
                                placeholder="Search condition..."
                                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>
                    <button
                        onClick={handleCreateOpen}
                        className="gap-1.5 h-9 px-4 shrink-0 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center cursor-pointer border-0"
                        style={{ backgroundColor: primaryColor }}
                    >
                        <Plus className="h-4 w-4" /> Create Condition
                    </button>
                </div>

                <div className="relative">
                    {isLoading && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm rounded-xl">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                        </div>
                    )}
                    <ReusableTable
                        columns={columns}
                        data={conditionsList}
                        page={currentPage}
                        pageSize={entriesPerPage}
                        totalRecords={totalRecords}
                        onChangePage={(p) => setCurrentPage(p)}
                        onChangePageSize={(s) => {
                            setEntriesPerPage(s);
                            setCurrentPage(1);
                        }}
                        showRowsPerPage={false}
                    />
                </div>
            </div>

            {/* Create Dialog */}
            <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Create Approval Condition</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateSubmit} className="space-y-4 py-2 text-left">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Approval Name *</label>
                            <select
                                className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-sm font-medium"
                                value={formState.workflow}
                                onChange={(e) => setFormState(prev => ({ ...prev, workflow: Number(e.target.value) }))}
                                required
                            >
                                <option value={0}>Select Approval Name</option>
                                {workflowsList.map((w: any) => (
                                    <option key={w.id} value={w.id}>{w.workflow_name || `Rule #${w.id}`}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Field Name *</label>
                            <Input
                                placeholder="e.g. po_total_amount"
                                className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 text-sm font-mono"
                                value={formState.field_name}
                                onChange={(e) => setFormState(prev => ({ ...prev, field_name: e.target.value }))}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Operator *</label>
                                <select
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-sm font-medium"
                                    value={formState.operator}
                                    onChange={(e) => setFormState(prev => ({ ...prev, operator: e.target.value }))}
                                >
                                    <option value="EQUALS">EQUALS</option>
                                    <option value="NOT_EQUALS">NOT EQUALS</option>
                                    <option value="GREATER_THAN">GREATER THAN</option>
                                    <option value="LESS_THAN">LESS THAN</option>
                                    <option value="CONTAINS">CONTAINS</option>
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Value *</label>
                                <Input
                                    placeholder="e.g. 50000"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 text-sm"
                                    value={formState.value}
                                    onChange={(e) => setFormState(prev => ({ ...prev, value: e.target.value }))}
                                    required
                                />
                            </div>
                        </div>

                        <DialogFooter className="pt-4 flex flex-row justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setIsCreateModalOpen(false)}
                                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 uppercase tracking-wider bg-transparent border-0 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 text-xs font-bold text-white uppercase tracking-wider rounded-lg cursor-pointer"
                                style={{ backgroundColor: primaryColor }}
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? 'Creating...' : 'Create Condition'}
                            </button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Dialog */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Edit Approval Condition</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleEditSubmit} className="space-y-4 py-2 text-left">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Approval Name *</label>
                            <select
                                className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-sm font-medium"
                                value={formState.workflow}
                                onChange={(e) => setFormState(prev => ({ ...prev, workflow: Number(e.target.value) }))}
                                required
                            >
                                <option value={0}>Select Approval Name</option>
                                {workflowsList.map((w: any) => (
                                    <option key={w.id} value={w.id}>{w.workflow_name || `Rule #${w.id}`}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Field Name *</label>
                            <Input
                                placeholder="Field Name"
                                className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 text-sm font-mono"
                                value={formState.field_name}
                                onChange={(e) => setFormState(prev => ({ ...prev, field_name: e.target.value }))}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Operator *</label>
                                <select
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-sm font-medium"
                                    value={formState.operator}
                                    onChange={(e) => setFormState(prev => ({ ...prev, operator: e.target.value }))}
                                >
                                    <option value="EQUALS">EQUALS</option>
                                    <option value="NOT_EQUALS">NOT EQUALS</option>
                                    <option value="GREATER_THAN">GREATER THAN</option>
                                    <option value="LESS_THAN">LESS THAN</option>
                                    <option value="CONTAINS">CONTAINS</option>
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Value *</label>
                                <Input
                                    placeholder="Value"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 text-sm"
                                    value={formState.value}
                                    onChange={(e) => setFormState(prev => ({ ...prev, value: e.target.value }))}
                                    required
                                />
                            </div>
                        </div>

                        <DialogFooter className="pt-4 flex flex-row justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setIsEditOpen(false)}
                                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 uppercase tracking-wider bg-transparent border-0 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 text-xs font-bold text-white uppercase tracking-wider rounded-lg cursor-pointer"
                                style={{ backgroundColor: primaryColor }}
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? 'Saving...' : 'Save Changes'}
                            </button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmationDeleteBox
                isOpen={isDeleteOpen}
                onClose={() => setIsDeleteOpen(false)}
                onConfirm={handleConfirmDelete}
                isDeleting={isDeleting}
                title="Delete Approval Condition"
                description="Are you sure you want to delete this approval condition? This action cannot be undone."
            />
        </motion.div>
    );
}
