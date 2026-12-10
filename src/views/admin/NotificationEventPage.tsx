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
import { useNotificationEventsQuery } from '@/hooks/useNotificationEventsQuery';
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

export default function NotificationEventPage() {
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
    const [entriesPerPage, setEntriesPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const { primaryColor } = useStore();

    const queryClient = useQueryClient();
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editingEventId, setEditingEventId] = useState<number | string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formState, setFormState] = useState({
        event_code: '',
        event_name: '',
        app_name: '',
        model_name: '',
        is_active: true,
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

    const { data: response, isLoading } = useNotificationEventsQuery(currentPage, debouncedSearchQuery, entriesPerPage);

    const eventsList = response?.results || [];
    const totalRecords = response?.count || 0;

    const resetForm = () => {
        setFormState({
            event_code: '',
            event_name: '',
            app_name: '',
            model_name: '',
            is_active: true,
        });
    };

    const handleCreateOpen = () => {
        resetForm();
        setIsCreateModalOpen(true);
    };

    const handleEditClick = (eventItem: any) => {
        setEditingEventId(eventItem.id);
        setFormState({
            event_code: eventItem.event_code || '',
            event_name: eventItem.event_name || '',
            app_name: eventItem.app_name || '',
            model_name: eventItem.model_name || '',
            is_active: !!eventItem.is_active,
        });
        setIsEditOpen(true);
    };

    const handleCreateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            await workflowService.createEvent(formState);
            toast.success('Notification Event created successfully');
            setIsCreateModalOpen(false);
            resetForm();
            queryClient.invalidateQueries({ queryKey: ['notificationEventsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['notificationEvents'] });
        } catch (error: any) {
            console.error('Failed to create notification event:', error);
            toast.error(error?.message || 'Failed to create notification event');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingEventId) return;
        setIsSubmitting(true);
        try {
            await workflowService.updateNotificationEvent(editingEventId, formState);
            toast.success('Notification Event updated successfully');
            setIsEditOpen(false);
            resetForm();
            queryClient.invalidateQueries({ queryKey: ['notificationEventsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['notificationEvents'] });
        } catch (error: any) {
            console.error('Failed to update notification event:', error);
            toast.error(error?.message || 'Failed to update notification event');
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
            await workflowService.deleteNotificationEvent(deletingId);
            toast.success('Notification Event deleted successfully');
            setIsDeleteOpen(false);
            queryClient.invalidateQueries({ queryKey: ['notificationEventsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['notificationEvents'] });
        } catch (error: any) {
            console.error('Failed to delete notification event:', error);
            toast.error(error?.message || 'Failed to delete notification event');
        } finally {
            setIsDeleting(false);
            setDeletingId(null);
        }
    };

    const handleExport = () => {
        const headers = ['Event ID', 'Event Code', 'Event Name', 'App Name', 'Model Name', 'Created At', 'Status'];
        const csvContent = [
            headers.join(','),
            ...eventsList.map((e: any) => [
                `"${e.id}"`,
                `"${e.event_code || ''}"`,
                `"${e.event_name || ''}"`,
                `"${e.app_name || ''}"`,
                `"${e.model_name || ''}"`,
                `"${e.created_at || ''}"`,
                `"${e.is_active ? 'Active' : 'Inactive'}"`
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `notification_events_export_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('Notification event list exported successfully');
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
      <html>
        <head>
          <title>Notification Events List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Notification Events List</h2>
          <table>
            <thead>
              <tr>
                <th>Event ID</th>
                <th>Event Code</th>
                <th>Event Name</th>
                <th>App Name</th>
                <th>Model Name</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${eventsList.map((e: any) => `
                <tr>
                  <td>${e.id}</td>
                  <td>${e.event_code || ''}</td>
                  <td>${e.event_name || ''}</td>
                  <td>${e.app_name || ''}</td>
                  <td>${e.model_name || ''}</td>
                  <td>${e.is_active ? 'Active' : 'Inactive'}</td>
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

    const formatDateTime = (dateStr: string) => {
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr || '-';
            return d.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return dateStr || '-';
        }
    };

    const columns: ColumnConfig<any>[] = useMemo(() => [
        {
            key: 'id',
            header: 'Event ID',
            className: "w-24 text-xs font-mono text-left",
            render: (item: any) => <span className="font-bold text-slate-900 dark:text-white">{item.id}</span>
        },
        {
            key: 'event_code',
            header: 'Event Code',
            className: "text-left font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 min-w-[180px]",
            render: (item: any) => <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">{item.event_code}</span>
        },
        {
            key: 'event_name',
            header: 'Event Name',
            className: "text-left min-w-[200px]",
            render: (item: any) => <span className="text-sm text-slate-800 dark:text-slate-200 font-semibold">{item.event_name}</span>
        },
        {
            key: 'app_name',
            header: 'App Name',
            className: "w-36 text-left text-xs text-slate-600 dark:text-slate-400 font-medium",
            render: (item: any) => <span>{item.app_name || '-'}</span>
        },
        {
            key: 'model_name',
            header: 'Model Name',
            className: "w-44 text-left text-xs text-slate-600 dark:text-slate-400 font-mono",
            render: (item: any) => <span>{item.model_name || '-'}</span>
        },
        {
            key: 'created_at',
            header: 'Created At',
            className: "w-44 text-left text-xs text-slate-500 dark:text-slate-400 font-medium",
            render: (item: any) => <span>{formatDateTime(item.created_at)}</span>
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
                        title="Edit Event"
                    >
                        <Edit className="h-4 w-4" />
                    </button>
                    <button
                        onClick={() => handleDeleteClick(item.id)}
                        className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:text-rose-850 transition-colors cursor-pointer bg-transparent border-0"
                        title="Delete Event"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            )
        }
    ], []);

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
                    <BreadcrumbPage className="dark:text-slate-300">Notification Event</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Header bar controls card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Notification Event Setup</h2>
                        <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
                            {totalRecords} EVENTS CONFIGURED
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
                                placeholder="Search notification event..."
                                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>
                    {/* 
                    <button
                        onClick={handleCreateOpen}
                        className="gap-1.5 h-9 px-4 shrink-0 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center cursor-pointer border-0"
                        style={{ backgroundColor: primaryColor }}
                    >
                        <Plus className="h-4 w-4" /> Create Notification Event
                    </button>
                    */}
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
                        data={eventsList}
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
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Create Notification Event</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateSubmit} className="space-y-4 py-2 text-left">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Event Code *</label>
                            <Input
                                placeholder="e.g. STORE_INVOICE_DELETED"
                                className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                value={formState.event_code}
                                onChange={(e) => setFormState(prev => ({ ...prev, event_code: e.target.value }))}
                                required
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Event Name *</label>
                            <Input
                                placeholder="e.g. Store Invoice Deleted"
                                className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                value={formState.event_name}
                                onChange={(e) => setFormState(prev => ({ ...prev, event_name: e.target.value }))}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">App Name *</label>
                                <Input
                                    placeholder="e.g. storeapp"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                    value={formState.app_name}
                                    onChange={(e) => setFormState(prev => ({ ...prev, app_name: e.target.value }))}
                                    required
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Model Name *</label>
                                <Input
                                    placeholder="e.g. TblOnetomanyinvoiceStore"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                    value={formState.model_name}
                                    onChange={(e) => setFormState(prev => ({ ...prev, model_name: e.target.value }))}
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
                                {isSubmitting ? 'Creating...' : 'Create Event'}
                            </button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Dialog */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Edit Notification Event</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleEditSubmit} className="space-y-4 py-2 text-left">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Event Code *</label>
                            <Input
                                placeholder="Event Code"
                                className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                value={formState.event_code}
                                onChange={(e) => setFormState(prev => ({ ...prev, event_code: e.target.value }))}
                                required
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Event Name *</label>
                            <Input
                                placeholder="Event Name"
                                className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                value={formState.event_name}
                                onChange={(e) => setFormState(prev => ({ ...prev, event_name: e.target.value }))}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">App Name *</label>
                                <Input
                                    placeholder="App Name"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                    value={formState.app_name}
                                    onChange={(e) => setFormState(prev => ({ ...prev, app_name: e.target.value }))}
                                    required
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Model Name *</label>
                                <Input
                                    placeholder="Model Name"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                    value={formState.model_name}
                                    onChange={(e) => setFormState(prev => ({ ...prev, model_name: e.target.value }))}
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
                title="Delete Notification Event"
                description="Are you sure you want to delete this notification event? This action cannot be undone."
            />
        </motion.div>
    );
}
