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
import { useNotificationRecipientsQuery } from '@/hooks/useNotificationRecipientsQuery';
import { useQueryClient } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';
import { userService, ApiUser } from '@/services/admin/userService';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

export default function NotificationRecipientPage() {
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
    const [entriesPerPage, setEntriesPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const { primaryColor } = useStore();

    const queryClient = useQueryClient();
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editingRecipientId, setEditingRecipientId] = useState<number | string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Dropdown data options
    const [usersList, setUsersList] = useState<ApiUser[]>([]);
    const [workflowsList, setWorkflowsList] = useState<any[]>([]);
    const [isLoadingOptions, setIsLoadingOptions] = useState(false);

    const [formState, setFormState] = useState({
        recipient_type: 'TO',
        step_number: 1,
        is_active: true,
        workflow: 0,
        user: 0,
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

    // Fetch dropdown options for Users and Workflows
    useEffect(() => {
        const fetchDropdownOptions = async () => {
            setIsLoadingOptions(true);
            try {
                const [usersRes, workflowsRes] = await Promise.all([
                    userService.getUsers(1, '', 'Active', 1000),
                    workflowService.getWorkflows(1, '', 1000)
                ]);
                setUsersList(usersRes.results || []);
                setWorkflowsList(workflowsRes.results || []);
            } catch (err) {
                console.error('Failed to load dropdown options:', err);
            } finally {
                setIsLoadingOptions(false);
            }
        };
        fetchDropdownOptions();
    }, []);

    const { data: response, isLoading } = useNotificationRecipientsQuery(currentPage, debouncedSearchQuery, entriesPerPage);

    const recipientsList = response?.results || [];
    const totalRecords = response?.count || 0;

    const resetForm = () => {
        setFormState({
            recipient_type: 'TO',
            step_number: 1,
            is_active: true,
            workflow: workflowsList.length > 0 ? workflowsList[0].id : 0,
            user: usersList.length > 0 ? usersList[0].id : 0,
        });
    };

    const handleCreateOpen = () => {
        resetForm();
        setIsCreateModalOpen(true);
    };

    const handleEditClick = (item: any) => {
        setEditingRecipientId(item.id);
        const workflowId = typeof item.workflow === 'object' ? item.workflow?.id : item.workflow;
        const userId = typeof item.user === 'object' ? item.user?.id : item.user;

        setFormState({
            recipient_type: item.recipient_type || 'TO',
            step_number: Number(item.step_number) || 1,
            is_active: !!item.is_active,
            workflow: Number(workflowId) || 0,
            user: Number(userId) || 0,
        });
        setIsEditOpen(true);
    };

    const handleCreateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formState.workflow || !formState.user) {
            toast.error('Please select both Rule and User');
            return;
        }
        setIsSubmitting(true);
        try {
            await workflowService.createNotificationRecipient({
                recipient_type: formState.recipient_type,
                step_number: Number(formState.step_number),
                is_active: formState.is_active,
                workflow: Number(formState.workflow),
                user: Number(formState.user),
            });
            toast.success('Notification Recipient created successfully');
            setIsCreateModalOpen(false);
            resetForm();
            queryClient.invalidateQueries({ queryKey: ['notificationRecipientsPaginated'] });
        } catch (error: any) {
            console.error('Failed to create notification recipient:', error);
            toast.error(error?.message || 'Failed to create notification recipient');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingRecipientId) return;
        if (!formState.workflow || !formState.user) {
            toast.error('Please select both Rule and User');
            return;
        }
        setIsSubmitting(true);
        try {
            await workflowService.updateNotificationRecipient(editingRecipientId, {
                recipient_type: formState.recipient_type,
                step_number: Number(formState.step_number),
                is_active: formState.is_active,
                workflow: Number(formState.workflow),
                user: Number(formState.user),
            });
            toast.success('Notification Recipient updated successfully');
            setIsEditOpen(false);
            resetForm();
            queryClient.invalidateQueries({ queryKey: ['notificationRecipientsPaginated'] });
        } catch (error: any) {
            console.error('Failed to update notification recipient:', error);
            toast.error(error?.message || 'Failed to update notification recipient');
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
            await workflowService.deleteNotificationRecipient(deletingId);
            toast.success('Notification Recipient deleted successfully');
            setIsDeleteOpen(false);
            queryClient.invalidateQueries({ queryKey: ['notificationRecipientsPaginated'] });
        } catch (error: any) {
            console.error('Failed to delete notification recipient:', error);
            toast.error(error?.message || 'Failed to delete notification recipient');
        } finally {
            setIsDeleting(false);
            setDeletingId(null);
        }
    };

    const getUserDisplayName = (userObj: any) => {
        if (!userObj) return '-';
        if (typeof userObj === 'string' || typeof userObj === 'number') {
            const found = usersList.find(u => u.id === Number(userObj));
            if (found) return found.display_name || found.username || `${found.first_name || ''} ${found.last_name || ''}`.trim() || found.email || `User #${found.id}`;
            return `User #${userObj}`;
        }
        return userObj.display_name || userObj.username || `${userObj.first_name || ''} ${userObj.last_name || ''}`.trim() || userObj.email || userObj.LeadFirstName || `User #${userObj.id}`;
    };

    const getWorkflowDisplayName = (workflowObj: any) => {
        if (!workflowObj) return '-';
        if (typeof workflowObj === 'string' || typeof workflowObj === 'number') {
            const found = workflowsList.find(w => w.id === Number(workflowObj));
            if (found) return found.workflow_name || `Rule #${found.id}`;
            return `Rule #${workflowObj}`;
        }
        return workflowObj.workflow_name || workflowObj.workflow_code || `Rule #${workflowObj.id}`;
    };

    const handleExport = () => {
        const headers = ['Recipient ID', 'User', 'Rule', 'Recipient Type', 'Step Number', 'Status'];
        const csvContent = [
            headers.join(','),
            ...recipientsList.map((item: any) => [
                `"${item.id}"`,
                `"${getUserDisplayName(item.user)}"`,
                `"${getWorkflowDisplayName(item.workflow)}"`,
                `"${item.recipient_type || 'TO'}"`,
                `"${item.step_number || 1}"`,
                `"${item.is_active ? 'Active' : 'Inactive'}"`
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `notification_recipients_export_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('Notification recipient list exported successfully');
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
      <html>
        <head>
          <title>Notification Recipients List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Notification Recipients List</h2>
          <table>
            <thead>
              <tr>
                <th>Recipient ID</th>
                <th>User</th>
                <th>Rule</th>
                <th>Type</th>
                <th>Step Number</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${recipientsList.map((item: any) => `
                <tr>
                  <td>${item.id}</td>
                  <td>${getUserDisplayName(item.user)}</td>
                  <td>${getWorkflowDisplayName(item.workflow)}</td>
                  <td>${item.recipient_type || 'TO'}</td>
                  <td>${item.step_number || 1}</td>
                  <td>${item.is_active ? 'Active' : 'Inactive'}</td>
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
            header: 'Recipient ID',
            className: "w-28 text-xs font-mono text-left",
            render: (item: any) => <span className="font-bold text-slate-900 dark:text-white">{item.id}</span>
        },
        {
            key: 'user',
            header: 'User',
            className: "text-left min-w-[200px]",
            render: (item: any) => (
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {getUserDisplayName(item.user)}
                </span>
            )
        },
        {
            key: 'workflow',
            header: 'Rule',
            className: "text-left min-w-[200px]",
            render: (item: any) => (
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {getWorkflowDisplayName(item.workflow)}
                </span>
            )
        },
        {
            key: 'recipient_type',
            header: 'Type',
            className: "w-28 text-left",
            render: (item: any) => (
                <span className={cn(
                    "inline-flex items-center px-2 py-0.5 rounded text-xs font-bold tracking-wide uppercase",
                    item.recipient_type === 'TO'
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400"
                        : item.recipient_type === 'CC'
                            ? "bg-purple-50 text-purple-700 dark:bg-purple-950/30 dark:text-purple-400"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                )}>
                    {item.recipient_type || 'TO'}
                </span>
            )
        },
        {
            key: 'step_number',
            header: 'Step Number',
            className: "w-28 text-left",
            render: (item: any) => (
                <span className="text-xs font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-700 dark:text-slate-300">
                    {item.step_number || 1}
                </span>
            )
        },
        {
            key: 'is_active',
            header: 'Status',
            className: "w-28 text-left",
            render: (item: any) => (
                <span className={cn(
                    "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
                    item.is_active
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                )}>
                    {item.is_active ? "Active" : "Inactive"}
                </span>
            )
        },
        {
            key: 'actions',
            header: 'Actions',
            className: "w-28 text-center",
            render: (item: any) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        onClick={() => handleEditClick(item)}
                        className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400 hover:text-blue-800 transition-colors cursor-pointer bg-transparent border-0"
                        title="Edit Recipient"
                    >
                        <Edit className="h-4 w-4" />
                    </button>
                    <button
                        onClick={() => handleDeleteClick(item.id)}
                        className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:text-rose-850 transition-colors cursor-pointer bg-transparent border-0"
                        title="Delete Recipient"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            )
        }
    ], [usersList, workflowsList]);

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-[1600px] mx-auto p-2 space-y-3 text-left"
        >
            {/* Breadcrumb Navigation */}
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
                        <BreadcrumbLink render={<NavLink to="/admin/notifications/notification-event">Notifications</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">Notification Recipient</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Header bar controls card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Notification Recipient Setup</h2>
                        <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
                            {totalRecords} RECIPIENTS CONFIGURED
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

            {/* Main Grid Container */}
            <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

                {/* Upper table toolbar */}
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full xl:w-auto">
                        {/* Live Search */}
                        <div className="relative w-full sm:w-[280px]">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                            <Input
                                placeholder="Search recipient..."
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
                        <Plus className="h-4 w-4" /> Create Notification Recipient
                    </button>
                </div>

                {/* Table data structure */}
                <div className="relative">
                    {isLoading && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm rounded-xl">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                        </div>
                    )}
                    <ReusableTable
                        columns={columns}
                        data={recipientsList}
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
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Create Notification Recipient</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateSubmit} className="space-y-4 py-2 text-left">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">User *</label>
                            <select
                                className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-300"
                                value={formState.user}
                                onChange={(e) => setFormState(prev => ({ ...prev, user: Number(e.target.value) }))}
                                required
                            >
                                <option value={0} disabled>Select Target User</option>
                                {usersList.map((u: ApiUser) => (
                                    <option key={u.id} value={u.id}>
                                        {u.display_name || u.username || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email || `User #${u.id}`}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Rule *</label>
                            <select
                                className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-300"
                                value={formState.workflow}
                                onChange={(e) => setFormState(prev => ({ ...prev, workflow: Number(e.target.value) }))}
                                required
                            >
                                <option value={0} disabled>Select Rule</option>
                                {workflowsList.map((w: any) => (
                                    <option key={w.id} value={w.id}>
                                        {w.workflow_name || `Rule #${w.id}`} ({w.workflow_type || 'RULE'})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Recipient Type *</label>
                                <select
                                    className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-300"
                                    value={formState.recipient_type}
                                    onChange={(e) => setFormState(prev => ({ ...prev, recipient_type: e.target.value }))}
                                    required
                                >
                                    <option value="TO">TO</option>
                                    <option value="CC">CC</option>
                                    <option value="BCC">BCC</option>
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Step Number *</label>
                                <Input
                                    type="number"
                                    min={1}
                                    placeholder="Step Number"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                    value={formState.step_number}
                                    onChange={(e) => setFormState(prev => ({ ...prev, step_number: Number(e.target.value) }))}
                                    required
                                />
                            </div>
                        </div>

                        <div className="pt-2">
                            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                    checked={formState.is_active}
                                    onChange={(e) => setFormState(prev => ({ ...prev, is_active: e.target.checked }))}
                                />
                                Is Active
                            </label>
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
                                {isSubmitting ? 'Creating...' : 'Create Recipient'}
                            </button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Dialog */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Edit Notification Recipient</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleEditSubmit} className="space-y-4 py-2 text-left">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">User *</label>
                            <select
                                className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-300"
                                value={formState.user}
                                onChange={(e) => setFormState(prev => ({ ...prev, user: Number(e.target.value) }))}
                                required
                            >
                                <option value={0} disabled>Select Target User</option>
                                {usersList.map((u: ApiUser) => (
                                    <option key={u.id} value={u.id}>
                                        {u.display_name || u.username || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email || `User #${u.id}`}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Rule *</label>
                            <select
                                className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-300"
                                value={formState.workflow}
                                onChange={(e) => setFormState(prev => ({ ...prev, workflow: Number(e.target.value) }))}
                                required
                            >
                                <option value={0} disabled>Select Rule</option>
                                {workflowsList.map((w: any) => (
                                    <option key={w.id} value={w.id}>
                                        {w.workflow_name || `Rule #${w.id}`} ({w.workflow_type || 'RULE'})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Recipient Type *</label>
                                <select
                                    className="w-full h-9 px-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-300"
                                    value={formState.recipient_type}
                                    onChange={(e) => setFormState(prev => ({ ...prev, recipient_type: e.target.value }))}
                                    required
                                >
                                    <option value="TO">TO</option>
                                    <option value="CC">CC</option>
                                    <option value="BCC">BCC</option>
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Step Number *</label>
                                <Input
                                    type="number"
                                    min={1}
                                    placeholder="Step Number"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                    value={formState.step_number}
                                    onChange={(e) => setFormState(prev => ({ ...prev, step_number: Number(e.target.value) }))}
                                    required
                                />
                            </div>
                        </div>

                        <div className="pt-2">
                            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                    checked={formState.is_active}
                                    onChange={(e) => setFormState(prev => ({ ...prev, is_active: e.target.checked }))}
                                />
                                Is Active
                            </label>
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

            {/* Delete Confirmation Box */}
            <ConfirmationDeleteBox
                isOpen={isDeleteOpen}
                onClose={() => setIsDeleteOpen(false)}
                onConfirm={handleConfirmDelete}
                isDeleting={isDeleting}
                title="Delete Notification Recipient"
                description="Are you sure you want to delete this notification recipient? This action cannot be undone."
            />
        </motion.div>
    );
}
