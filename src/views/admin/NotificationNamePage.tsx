import { useState, useMemo, useEffect } from 'react';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Download, Printer, Plus, Edit, Trash2, Loader2, ChevronDown, Check } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useWorkflowsQuery } from '@/hooks/useWorkflowsQuery';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function NotificationNamePage() {
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
    const [entriesPerPage, setEntriesPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [eventSearchQuery, setEventSearchQuery] = useState('');
    const { primaryColor } = useStore();

    const queryClient = useQueryClient();

    // Modal Create/Edit states
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        workflow_name: '',
        workflow_type: 'NOTIFICATION',
        is_active: true,
        priority: 1,
        stop_after_match: false,
        event: 0,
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

    // Fetch Paginated Notification Names (workflow_type = 'NOTIFICATION')
    const { data: response, isLoading } = useWorkflowsQuery(currentPage, debouncedSearchQuery, entriesPerPage, 'NOTIFICATION');

    // Fetch Events for dropdown
    const { data: eventsData } = useQuery({
        queryKey: ['notificationEventsList'],
        queryFn: () => workflowService.getEvents(),
    });
    const events = eventsData || [];

    const filteredDropdownEvents = useMemo(() => {
        if (!eventSearchQuery.trim()) return events;
        const q = eventSearchQuery.toLowerCase();
        return events.filter((e: any) =>
            (e.event_name && e.event_name.toLowerCase().includes(q)) ||
            (e.event_code && e.event_code.toLowerCase().includes(q)) ||
            (e.app_name && e.app_name.toLowerCase().includes(q))
        );
    }, [events, eventSearchQuery]);

    const namesList = response?.results || [];
    const totalRecords = response?.count || 0;

    const handleCreateOpen = () => {
        setEditingId(null);
        setFormData({
            workflow_name: '',
            workflow_type: 'NOTIFICATION',
            is_active: true,
            priority: 1,
            stop_after_match: false,
            event: events.length > 0 ? events[0].id : 0,
        });
        setIsFormOpen(true);
    };

    const handleEditOpen = (item: any) => {
        const eventId = typeof item.event === 'object' && item.event !== null ? item.event.id : item.event;
        setEditingId(item.id);
        setFormData({
            workflow_name: item.workflow_name || '',
            workflow_type: 'NOTIFICATION',
            is_active: !!item.is_active,
            priority: Number(item.priority ?? 1),
            stop_after_match: !!item.stop_after_match,
            event: Number(eventId || 0),
        });
        setIsFormOpen(true);
    };

    const handleFormSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.workflow_name.trim()) {
            toast.error('Notification Name is required');
            return;
        }
        if (!formData.event) {
            toast.error('Trigger Event is required');
            return;
        }

        setIsSubmitting(true);
        try {
            const payload = {
                workflow_name: formData.workflow_name,
                workflow_type: 'NOTIFICATION',
                is_active: formData.is_active,
                priority: Number(formData.priority),
                stop_after_match: formData.stop_after_match,
                event: Number(formData.event),
            };

            if (editingId) {
                await workflowService.updateWorkflow(editingId, payload);
                toast.success('Notification Name updated successfully');
            } else {
                await workflowService.createWorkflow(payload);
                toast.success('Notification Name created successfully');
            }

            setIsFormOpen(false);
            queryClient.invalidateQueries({ queryKey: ['workflows'] });
        } catch (error: any) {
            console.error('Failed to save notification name:', error);
            toast.error(error?.message || 'Failed to save notification name');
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
            await workflowService.deleteWorkflow(deletingId);
            toast.success('Notification Name deleted successfully');
            setIsDeleteOpen(false);
            queryClient.invalidateQueries({ queryKey: ['workflows'] });
        } catch (error: any) {
            console.error('Failed to delete notification name:', error);
            toast.error(error?.message || 'Failed to delete notification name');
        } finally {
            setIsDeleting(false);
            setDeletingId(null);
        }
    };

    const getEventDisplay = (eventObj: any) => {
        if (!eventObj) return '-';
        if (typeof eventObj === 'object') {
            return eventObj.event_name || eventObj.event_code || String(eventObj.id || '');
        }
        const found = events.find((e: any) => e.id === Number(eventObj));
        return found ? (found.event_name || found.event_code) : `Event #${eventObj}`;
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
        const headers = ['ID', 'Notification Name', 'Trigger Event', 'Priority', 'Stop After Match', 'Status', 'Created At'];
        const csvContent = [
            headers.join(','),
            ...namesList.map((item: any) => [
                `"${item.id}"`,
                `"${item.workflow_name || ''}"`,
                `"${getEventDisplay(item.event)}"`,
                `"${item.priority ?? ''}"`,
                `"${item.stop_after_match ? 'Yes' : 'No'}"`,
                `"${item.is_active ? 'Active' : 'Inactive'}"`,
                `"${item.created_at || ''}"`
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `notification_names_export_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('Notification names list exported successfully');
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
      <html>
        <head>
          <title>Notification Names List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Notification Names List</h2>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Notification Name</th>
                <th>Trigger Event</th>
                <th>Priority</th>
                <th>Stop After Match</th>
                <th>Status</th>
                <th>Created At</th>
              </tr>
            </thead>
            <tbody>
              ${namesList.map((item: any) => `
                <tr>
                  <td>${item.id}</td>
                  <td>${item.workflow_name || ''}</td>
                  <td>${getEventDisplay(item.event)}</td>
                  <td>${item.priority ?? ''}</td>
                  <td>${item.stop_after_match ? 'Yes' : 'No'}</td>
                  <td>${item.is_active ? 'Active' : 'Inactive'}</td>
                  <td>${formatDateTime(item.created_at)}</td>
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
            key: 'workflow_name',
            header: 'Notification Name',
            className: "text-left min-w-[220px]",
            render: (item: any) => <span className="text-sm text-slate-800 dark:text-slate-200 font-semibold">{item.workflow_name}</span>
        },
        {
            key: 'event',
            header: 'Trigger Event',
            className: "text-left min-w-[200px]",
            render: (item: any) => (
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {getEventDisplay(item.event)}
                </span>
            )
        },
        {
            key: 'priority',
            header: 'Priority',
            className: "w-28 text-left",
            render: (item: any) => <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-bold text-slate-700 dark:text-slate-300">{item.priority ?? 1}</span>
        },
        {
            key: 'stop_after_match',
            header: 'Stop After Match',
            className: "w-32 text-left",
            render: (item: any) => (
                <span className={cn(
                    "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                    item.stop_after_match
                        ? "bg-sky-50 text-sky-700 dark:bg-sky-950/20 dark:text-sky-400"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                )}>
                    {item.stop_after_match ? 'Yes' : 'No'}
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
                        onClick={() => handleEditOpen(item)}
                        className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 transition-colors cursor-pointer bg-transparent border-0"
                        title="Edit"
                    >
                        <Edit className="h-4 w-4" />
                    </button>
                    <button
                        onClick={() => handleDeleteClick(item.id)}
                        className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:text-rose-850 transition-colors cursor-pointer bg-transparent border-0"
                        title="Delete"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            )
        }
    ], [events]);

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
                        <BreadcrumbLink render={<NavLink to="/admin/notifications/notification-name">Notifications</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">Notification Name</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Header bar controls card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Notification Names</h2>
                        <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
                            {totalRecords} NAMES RECORDED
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
                <div className="flex flex-row items-center justify-between gap-3 w-full">
                    {/* Live Search */}
                    <div className="relative w-full max-w-[280px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                        <Input
                            placeholder="Search notification name..."
                            className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setCurrentPage(1);
                            }}
                        />
                    </div>

                    <button
                        onClick={handleCreateOpen}
                        className="gap-1.5 h-9 px-4 shrink-0 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center cursor-pointer border-0 w-fit"
                        style={{ backgroundColor: primaryColor }}
                    >
                        <Plus className="h-4 w-4" /> Create Notification Name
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
                        data={namesList}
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

            {/* Modal Dialog for Create/Edit Notification Name */}
            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                            {editingId ? 'Edit Notification Name' : 'Create Notification Name'}
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleFormSubmit} className="space-y-4 pt-2 text-left">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                Notification Name *
                            </label>
                            <Input
                                placeholder="e.g. Invoice Deleted Alert"
                                value={formData.workflow_name}
                                onChange={(e) => setFormData(prev => ({ ...prev, workflow_name: e.target.value }))}
                                className="bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 rounded-lg text-sm text-slate-800 dark:text-slate-100"
                                required
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                Trigger Event *
                            </label>
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <Button
                                            variant="outline"
                                            type="button"
                                            className="w-full justify-between bg-slate-50 dark:bg-slate-800/50 border-0 focus:ring-1 focus:ring-slate-200 rounded-lg text-sm text-slate-800 dark:text-slate-100 font-normal px-3 py-2 h-10 flex items-center"
                                        />
                                    }
                                >
                                    <span className="truncate">
                                        {formData.event
                                            ? (events.find((e: any) => e.id === Number(formData.event))?.event_name || 'Selected Event')
                                            : 'Select Trigger Event...'}
                                    </span>
                                    <ChevronDown className="h-4 w-4 opacity-50 shrink-0 ml-2" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start" className="w-[420px] p-2 space-y-2 max-h-[350px]">
                                    <div className="relative">
                                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                                        <Input
                                            placeholder="Search trigger event..."
                                            value={eventSearchQuery}
                                            onChange={(e) => setEventSearchQuery(e.target.value)}
                                            className="pl-8 h-8 text-xs bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                                            autoFocus
                                        />
                                    </div>
                                    <div className="max-h-[240px] overflow-y-auto space-y-1">
                                        {filteredDropdownEvents.length === 0 ? (
                                            <div className="p-3 text-xs text-slate-400 text-center">No trigger events found</div>
                                        ) : (
                                            filteredDropdownEvents.map((e: any) => (
                                                <DropdownMenuItem
                                                    key={e.id}
                                                    onClick={() => setFormData(prev => ({ ...prev, event: e.id }))}
                                                    className="flex flex-col items-start gap-0.5 cursor-pointer py-2 px-2.5 rounded-lg"
                                                >
                                                    <div className="flex items-center justify-between w-full font-semibold text-xs text-slate-800 dark:text-slate-200">
                                                        <span>{e.event_name || e.event_code}</span>
                                                        {formData.event === e.id && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        Code: {e.event_code} | App: {e.app_name || 'app'}
                                                    </div>
                                                </DropdownMenuItem>
                                            ))
                                        )}
                                    </div>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>

                        {/* Stop After Match Field (Default: False) */}
                        <div className="flex items-center gap-2.5 pt-1 px-0.5">
                            <Checkbox
                                id="stop_after_match"
                                checked={formData.stop_after_match}
                                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, stop_after_match: !!checked }))}
                            />
                            <label
                                htmlFor="stop_after_match"
                                className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                            >
                                Stop evaluation after this rule matches
                            </label>
                        </div>

                        <DialogFooter className="pt-4">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsFormOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={isSubmitting}
                                style={{ backgroundColor: primaryColor }}
                                className="text-white font-bold text-xs uppercase tracking-wider"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin mr-1" /> Saving...
                                    </>
                                ) : (
                                    editingId ? 'Update' : 'Create'
                                )}
                            </Button>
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
                title="Delete Notification Name"
                description="Are you sure you want to delete this notification name? This action cannot be undone."
            />
        </motion.div>
    );
}
