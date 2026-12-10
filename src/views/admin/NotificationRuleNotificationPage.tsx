import { useState, useMemo, useEffect } from 'react';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Download, Printer, Plus, Edit, Trash2, Loader2 } from 'lucide-react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useNotificationRecipientsQuery } from '@/hooks/useNotificationRecipientsQuery';
import { useNotificationConditionsQuery } from '@/hooks/useNotificationConditionsQuery';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';
import { userService, ApiUser } from '@/services/admin/userService';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { formatConditionField, formatConditionOperator, formatConditionExpression } from '@/utils/conditionFormatters';

export default function NotificationRuleNotificationPage() {
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
    const [entriesPerPage, setEntriesPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const { primaryColor } = useStore();

    const queryClient = useQueryClient();

    // Delete dialog states
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [deletingId, setDeletingId] = useState<number | string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Edit modal states
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editingRecipientId, setEditingRecipientId] = useState<number | string | null>(null);
    const [editingConditionId, setEditingConditionId] = useState<number | string | null>(null);
    const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

    const [editForm, setEditForm] = useState({
        workflow: 0,
        user_id: 0,
        recipient_type: 'TO',
        field_name: '',
        operator: 'EQUALS',
        value: '',
        logical_operator: 'AND',
        is_active: true,
    });

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchQuery(searchQuery);
        }, 400);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    // Fetch Recipients & Conditions
    const { data: recipientsResponse, isLoading: isLoadingRecipients } = useNotificationRecipientsQuery(currentPage, debouncedSearchQuery, entriesPerPage);
    const { data: conditionsResponse } = useNotificationConditionsQuery(1, '', 1000);

    // Fetch Workflows & Users for edit dropdowns
    const { data: workflowsResponse } = useQuery({
        queryKey: ['workflowsAllList'],
        queryFn: () => workflowService.getWorkflows(1, '', 1000),
    });
    const { data: usersResponse } = useQuery({
        queryKey: ['usersAllActiveList'],
        queryFn: () => userService.getUsers(1, '', 'Active', 1000).catch(() => ({ results: [] })),
    });

    const recipientsList = recipientsResponse?.results || [];
    const conditionsList = conditionsResponse?.results || [];
    const workflowsList = workflowsResponse?.results || [];
    const usersList = usersResponse?.results || [];
    const totalRecords = recipientsResponse?.count || 0;

    // Dynamic Field Name dropdown options for Edit Modal
    const [editFieldsList, setEditFieldsList] = useState<any[]>([]);
    const [isLoadingEditFields, setIsLoadingEditFields] = useState(false);

    const getFieldValue = (f: any): string => {
        if (typeof f === 'string') return f;
        if (typeof f === 'object' && f !== null) {
            return f.field_name || f.name || JSON.stringify(f);
        }
        return String(f);
    };

    const getFieldLabel = (f: any): string => {
        if (typeof f === 'string') return f;
        if (typeof f === 'object' && f !== null) {
            return f.display_name || f.label || f.field_name || f.name || JSON.stringify(f);
        }
        return String(f);
    };

    // Extract unique event IDs across all workflows to preload human-readable field labels
    const eventIds = useMemo(() => {
        const ids = new Set<number | string>();
        workflowsList.forEach((w: any) => {
            const ev = typeof w.event === 'object' && w.event !== null ? w.event.id : w.event;
            if (ev) ids.add(ev);
        });
        return Array.from(ids);
    }, [workflowsList]);

    const { data: eventFieldsMap = {} } = useQuery({
        queryKey: ['allWorkflowFieldsMap', eventIds],
        queryFn: async () => {
            const map: Record<string, string> = {};
            await Promise.all(
                eventIds.map(async (eventId) => {
                    try {
                        const fields = await workflowService.getWorkflowFields(eventId);
                        if (Array.isArray(fields)) {
                            fields.forEach((f: any) => {
                                const val = getFieldValue(f);
                                const lbl = getFieldLabel(f);
                                if (val && lbl) {
                                    map[val] = lbl;
                                }
                            });
                        }
                    } catch (e) {
                        // ignore
                    }
                })
            );
            return map;
        },
        enabled: eventIds.length > 0,
    });

    useEffect(() => {
        const loadEditFields = async () => {
            if (!editForm.workflow) {
                setEditFieldsList([]);
                return;
            }
            const selectedWf = workflowsList.find((w: any) => Number(w.id) === Number(editForm.workflow));
            if (!selectedWf || !selectedWf.event) {
                setEditFieldsList([]);
                return;
            }
            const eventId = typeof selectedWf.event === 'object' && selectedWf.event !== null ? (selectedWf.event as any).id : selectedWf.event;
            if (!eventId) {
                setEditFieldsList([]);
                return;
            }
            setIsLoadingEditFields(true);
            try {
                const res = await workflowService.getWorkflowFields(eventId);
                setEditFieldsList(res || []);
            } catch (error) {
                console.error('Failed to load edit fields:', error);
                setEditFieldsList([]);
            } finally {
                setIsLoadingEditFields(false);
            }
        };
        loadEditFields();
    }, [editForm.workflow, workflowsList]);

    const getWorkflowName = (item: any) => {
        const wf = item.workflow;
        if (!wf) return '-';
        if (typeof wf === 'object') {
            return wf.workflow_name || wf.workflow_code || `Rule #${wf.id}`;
        }
        return `Rule #${wf}`;
    };

    const getUserDisplayName = (userObj: any) => {
        if (!userObj) return '-';
        if (typeof userObj === 'object') {
            const name = userObj.display_name || userObj.username || `${userObj.first_name || ''} ${userObj.last_name || ''}`.trim() || userObj.LeadFirstName || `User #${userObj.id}`;
            const email = userObj.email || userObj.EmailId || userObj.email_id || '';
            if (email && email !== name) {
                return `${name} (${email})`;
            }
            return name;
        }
        const foundUser = usersList.find((u: any) => Number(u.id) === Number(userObj));
        if (foundUser) {
            const name = foundUser.display_name || foundUser.username || `${foundUser.first_name || ''} ${foundUser.last_name || ''}`.trim() || `User #${foundUser.id}`;
            const email = foundUser.email || (foundUser as any).EmailId || (foundUser as any).email_id || '';
            if (email && email !== name) {
                return `${name} (${email})`;
            }
            return name;
        }
        return `User #${userObj}`;
    };

    const getConditionForRecipient = (item: any) => {
        const workflowId = typeof item.workflow === 'object' && item.workflow !== null ? item.workflow.id : item.workflow;
        const matchingCondition = conditionsList.find((c: any) => {
            const condWfId = typeof c.workflow === 'object' && c.workflow !== null ? c.workflow.id : c.workflow;
            return Number(condWfId) === Number(workflowId);
        });
        if (!matchingCondition) return null;
        return matchingCondition;
    };

    const handleEditClick = (item: any) => {
        navigate(`/admin/notifications/notification-rule/edit/${item.id}`);
    };

    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingRecipientId) return;

        if (!editForm.workflow) {
            toast.error('Rule is required');
            return;
        }
        if (!editForm.user_id) {
            toast.error('Assigned User is required');
            return;
        }

        setIsSubmittingEdit(true);
        try {
            // 1. Patch Recipient data using its id
            const recipientPayload = {
                recipient_type: editForm.recipient_type,
                step_number: 1,
                is_active: editForm.is_active,
                workflow: Number(editForm.workflow),
                user: Number(editForm.user_id),
            };
            await workflowService.patchNotificationRecipient(editingRecipientId, recipientPayload);

            // 2. Patch Condition data using its id (or create if missing)
            if (editForm.field_name.trim()) {
                const conditionPayload = {
                    field_name: editForm.field_name,
                    operator: editForm.operator,
                    value: editForm.value,
                    logical_operator: editForm.logical_operator,
                    display_order: 1,
                    workflow: Number(editForm.workflow),
                };
                if (editingConditionId) {
                    await workflowService.patchNotificationCondition(editingConditionId, conditionPayload);
                } else {
                    await workflowService.createCondition(conditionPayload);
                }
            }

            toast.success('Notification Rule updated successfully');
            setIsEditOpen(false);
            queryClient.invalidateQueries({ queryKey: ['notificationRecipientsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['notificationConditionsList'] });
        } catch (error: any) {
            console.error('Failed to update notification rule:', error);
            toast.error(error?.message || 'Failed to update notification rule');
        } finally {
            setIsSubmittingEdit(false);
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
            toast.success('Notification Rule deleted successfully');
            setIsDeleteOpen(false);
            queryClient.invalidateQueries({ queryKey: ['notificationRecipientsPaginated'] });
        } catch (error: any) {
            console.error('Failed to delete notification rule:', error);
            toast.error(error?.message || 'Failed to delete notification rule');
        } finally {
            setIsDeleting(false);
            setDeletingId(null);
        }
    };

    const handleExport = () => {
        const headers = ['Rule ID', 'Rule Name', 'Assigned User', 'Condition', 'Recipient Type', 'Status'];
        const csvContent = [
            headers.join(','),
            ...recipientsList.map((item: any) => {
                const cond = getConditionForRecipient(item);
                const condStr = cond ? formatConditionExpression(cond, eventFieldsMap) : '-';
                return [
                    `"${item.id}"`,
                    `"${getWorkflowName(item)}"`,
                    `"${getUserDisplayName(item.user)}"`,
                    `"${condStr}"`,
                    `"${item.recipient_type || 'TO'}"`,
                    `"${item.is_active ? 'Active' : 'Inactive'}"`
                ].join(',');
            })
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `notification_rules_export_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('Notification rule list exported successfully');
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
      <html>
        <head>
          <title>Notification Rules List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Notification Rules List</h2>
          <table>
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Rule Name</th>
                <th>Assigned User</th>
                <th>Condition</th>
                <th>Type</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${recipientsList.map((item: any) => {
            const cond = getConditionForRecipient(item);
            const condStr = cond ? formatConditionExpression(cond, eventFieldsMap) : 'Unconditional (Always Runs)';
            return `
                <tr>
                  <td>${item.id}</td>
                  <td>${getWorkflowName(item)}</td>
                  <td>${getUserDisplayName(item.user)}</td>
                  <td>${condStr}</td>
                  <td>${item.recipient_type || 'TO'}</td>
                  <td>${item.is_active ? 'Active' : 'Inactive'}</td>
                </tr>
              `;
        }).join('')}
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
            header: 'Rule ID',
            className: "w-24 text-xs font-mono text-left",
            render: (item: any) => <span className="font-bold text-slate-900 dark:text-white">{item.id}</span>
        },
        {
            key: 'workflow',
            header: 'Rule Name',
            className: "text-left min-w-[200px]",
            render: (item: any) => (
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {getWorkflowName(item)}
                </span>
            )
        },
        {
            key: 'user',
            header: 'Assigned User',
            className: "text-left min-w-[180px]",
            render: (item: any) => (
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {getUserDisplayName(item.user)}
                </span>
            )
        },
        {
            key: 'condition',
            header: 'Condition',
            className: "text-left min-w-[200px]",
            render: (item: any) => {
                const cond = getConditionForRecipient(item);
                if (!cond) {
                    return (
                        <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 font-sans font-semibold">
                            Unconditional (Always Runs)
                        </span>
                    );
                }
                const fieldLabel = formatConditionField(cond.field_name, eventFieldsMap);
                const op = formatConditionOperator(cond.operator);
                return (
                    <span className="text-xs px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/60 dark:border-slate-700/60 inline-flex items-center gap-1.5 shadow-2xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{fieldLabel}</span>
                        <span className="font-mono text-slate-400 dark:text-slate-500 font-bold">{op}</span>
                        <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">"{cond.value}"</span>
                    </span>
                );
            }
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
                        : "bg-purple-50 text-purple-700 dark:bg-purple-950/30 dark:text-purple-400"
                )}>
                    {item.recipient_type || 'TO'}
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
                        className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 transition-colors cursor-pointer bg-transparent border-0"
                        title="Edit Rule"
                    >
                        <Edit className="h-4 w-4" />
                    </button>
                    <button
                        onClick={() => handleDeleteClick(item.id)}
                        className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:text-rose-850 transition-colors cursor-pointer bg-transparent border-0"
                        title="Delete Rule"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            )
        }
    ], [conditionsList, eventFieldsMap]);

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
                        <BreadcrumbLink render={<NavLink to="/admin/notifications/notification-rule">Notifications</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">Notification Rule</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Header bar controls card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Notification Rule Setup</h2>
                        <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
                            {totalRecords} RULES CONFIGURED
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
                            placeholder="Search rule..."
                            className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setCurrentPage(1);
                            }}
                        />
                    </div>
                    <Link
                        to="/admin/notifications/notification-rule/create"
                        className="gap-1.5 h-9 px-4 shrink-0 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center cursor-pointer border-0 w-fit"
                        style={{ backgroundColor: primaryColor }}
                    >
                        <Plus className="h-4 w-4" /> Create Notification Rule
                    </Link>
                </div>

                {/* Table data structure */}
                <div className="relative">
                    {isLoadingRecipients && (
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

            {/* Modal Dialog for Edit Notification Rule */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                            Edit Notification Rule #{editingRecipientId}
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleEditSubmit} className="space-y-4 pt-2 text-left">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                    Rule *
                                </label>
                                <select
                                    className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
                                    value={editForm.workflow}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, workflow: Number(e.target.value) }))}
                                    required
                                >
                                    <option value={0} disabled>Select Rule</option>
                                    {workflowsList.map((w: any) => (
                                        <option key={w.id} value={w.id}>
                                            {w.workflow_name || `Rule #${w.id}`}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                    Assigned User *
                                </label>
                                <select
                                    className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
                                    value={editForm.user_id}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, user_id: Number(e.target.value) }))}
                                    required
                                >
                                    <option value={0} disabled>Select User</option>
                                    {usersList.map((u: ApiUser) => (
                                        <option key={u.id} value={u.id}>
                                            {u.display_name || u.username || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email || `User #${u.id}`}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                    Recipient Type
                                </label>
                                <select
                                    className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
                                    value={editForm.recipient_type}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, recipient_type: e.target.value }))}
                                >
                                    <option value="TO">TO</option>
                                    <option value="CC">CC</option>
                                    <option value="BCC">BCC</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
                                    <span>Condition Field</span>
                                    {isLoadingEditFields && <Loader2 className="h-3 w-3 animate-spin text-slate-400" />}
                                </label>
                                {editFieldsList.length > 0 ? (
                                    <select
                                        className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
                                        value={editForm.field_name}
                                        onChange={(e) => setEditForm(prev => ({ ...prev, field_name: e.target.value }))}
                                    >
                                        <option value="">Select Field...</option>
                                        {editFieldsList.map((f: any, idx: number) => {
                                            const val = getFieldValue(f);
                                            const lbl = getFieldLabel(f);
                                            const displayLabel = formatConditionField(val, { [val]: lbl });
                                            return (
                                                <option key={idx} value={val}>
                                                    {displayLabel}
                                                </option>
                                            );
                                        })}
                                    </select>
                                ) : (
                                    <Input
                                        placeholder="e.g. Product Type"
                                        value={editForm.field_name}
                                        onChange={(e) => setEditForm(prev => ({ ...prev, field_name: e.target.value }))}
                                        className="bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 rounded-lg text-sm text-slate-800 dark:text-slate-100"
                                    />
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                    Operator
                                </label>
                                <select
                                    className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
                                    value={editForm.operator}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, operator: e.target.value }))}
                                >
                                    <option value="EQUALS">EQUALS (==)</option>
                                    <option value="NOT_EQUALS">NOT EQUALS (!=)</option>
                                    <option value="GREATER_THAN">GREATER THAN (&gt;)</option>
                                    <option value="LESS_THAN">LESS THAN (&lt;)</option>
                                    <option value="GREATER_THAN_OR_EQUAL">GREATER OR EQUAL (&gt;=)</option>
                                    <option value="LESS_THAN_OR_EQUAL">LESS OR EQUAL (&lt;=)</option>
                                    <option value="CONTAINS">CONTAINS</option>
                                    <option value="IN">IN</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                    Value
                                </label>
                                <Input
                                    placeholder="e.g. 10000"
                                    value={editForm.value}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, value: e.target.value }))}
                                    className="bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 rounded-lg text-sm text-slate-800 dark:text-slate-100"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                    Logical Operator
                                </label>
                                <select
                                    className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
                                    value={editForm.logical_operator}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, logical_operator: e.target.value }))}
                                >
                                    <option value="AND">AND</option>
                                    <option value="OR">OR</option>
                                </select>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                    checked={editForm.is_active}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, is_active: e.target.checked }))}
                                />
                                Is Active
                            </label>
                        </div>

                        <DialogFooter className="pt-4">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsEditOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={isSubmittingEdit}
                                style={{ backgroundColor: primaryColor }}
                                className="text-white font-bold text-xs uppercase tracking-wider"
                            >
                                {isSubmittingEdit ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin mr-1" /> Updating...
                                    </>
                                ) : (
                                    'Update Notification Rule'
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
                title="Delete Notification Rule"
                description="Are you sure you want to delete this notification rule? This action cannot be undone."
            />
        </motion.div>
    );
}
