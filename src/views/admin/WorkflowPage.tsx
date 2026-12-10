import { useState, useMemo, useEffect } from 'react';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Download, Printer, Check, X, ShieldAlert, Plus, Edit, Trash2, Eye, CheckCircle2, Clock, XCircle, MessageSquare } from 'lucide-react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useWorkflowsQuery } from '@/hooks/useWorkflowsQuery';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';
import { userService } from '@/services/admin/userService';
import { apiClient } from '@/lib/api-client';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

interface WorkflowPageProps {
    workflowType?: 'NOTIFICATION' | 'APPROVAL';
}

export default function WorkflowPage({ workflowType }: WorkflowPageProps) {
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

    const handleEditClick = (w: any) => {
        const targetPath = (w.workflow_type === 'APPROVAL' || workflowType === 'APPROVAL')
            ? `/admin/approval-rule/edit/${w.id}`
            : `/admin/notification-rule/edit/${w.id}`;
        navigate(targetPath);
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
            toast.success('Rule deleted successfully');
            setIsDeleteOpen(false);
            queryClient.invalidateQueries({ queryKey: ['workflows'] });
        } catch (error) {
            console.error('Failed to delete workflow:', error);
            toast.error('Failed to delete rule');
        } finally {
            setIsDeleting(false);
            setDeletingId(null);
        }
    };

    const [togglingId, setTogglingId] = useState<number | string | null>(null);

    const handleToggleActive = async (w: any) => {
        const nextState = !w.is_active;
        setTogglingId(w.id);
        try {
            await workflowService.toggleWorkflowActive(w.id, nextState);
            toast.success(
                nextState
                    ? `Rule "${w.workflow_name}" is now Active`
                    : `Rule "${w.workflow_name}" is now Inactive (approval will not trigger)`
            );
            queryClient.invalidateQueries({ queryKey: ['workflows'] });
        } catch (error) {
            console.error('Failed to toggle workflow active status:', error);
            toast.error('Failed to update rule status');
        } finally {
            setTogglingId(null);
        }
    };

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchQuery(searchQuery);
        }, 400);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    const { data: response, isLoading } = useWorkflowsQuery(currentPage, debouncedSearchQuery, entriesPerPage, workflowType);

    const { data: eventsData } = useQuery({
        queryKey: ['notificationEvents'],
        queryFn: () => workflowService.getEvents(),
    });
    const events = eventsData || [];

    const { data: recipientsData } = useQuery({
        queryKey: ['workflowRecipients'],
        queryFn: () => workflowService.getWorkflowRecipients(),
    });
    const recipientsList = recipientsData || [];

    const { data: usersData } = useQuery({
        queryKey: ['allUsersList'],
        queryFn: async () => {
            let loadedUsers: any[] = [];
            try {
                const userRes: any = await apiClient.get('/api/auth/user/');
                if (Array.isArray(userRes)) {
                    loadedUsers = userRes;
                } else if (Array.isArray(userRes?.data)) {
                    loadedUsers = userRes.data;
                } else if (Array.isArray(userRes?.results)) {
                    loadedUsers = userRes.results;
                } else if (Array.isArray(userRes?.data?.results)) {
                    loadedUsers = userRes.data.results;
                }
            } catch (err) {
                console.error('Failed fetching /api/auth/user/:', err);
            }

            if (loadedUsers.length === 0) {
                try {
                    const fallbackRes: any = await userService.getUsers(1, '', 'Active', 1000).catch(() => null);
                    loadedUsers = fallbackRes?.data || fallbackRes?.results || (Array.isArray(fallbackRes) ? fallbackRes : []);
                } catch (err) {
                    console.error('Fallback users fetch failed:', err);
                }
            }

            const map = new Map<string, any>();
            loadedUsers.forEach((u: any) => {
                if (u && u.id !== undefined && u.id !== null) {
                    map.set(String(u.id), u);
                }
            });
            return Array.from(map.values());
        },
    });
    const usersList = usersData || [];

    const workflows = response?.results || [];

    const filteredWorkflows = useMemo(() => {
        if (!workflowType) return workflows;
        return workflows.filter((w: any) => String(w.workflow_type || '').toUpperCase() === workflowType.toUpperCase());
    }, [workflows, workflowType]);

    const totalRecords = response?.count || 0;

    const paginatedWorkflows = filteredWorkflows;

    const handleExport = () => {
        const headers = ['Rule ID', 'Rule Name', 'Rule Type', 'Priority', 'Stop After Match', 'Trigger Event', 'Created At', 'Status'];
        const csvContent = [
            headers.join(','),
            ...filteredWorkflows.map((w: any) => [
                `"${w.id}"`,
                `"${w.workflow_name || ''}"`,
                `"${w.workflow_type || ''}"`,
                `"${w.priority ?? ''}"`,
                `"${w.stop_after_match ? 'Yes' : 'No'}"`,
                `"${getEventDisplay(w.event)}"`,
                `"${w.created_at || ''}"`,
                `"${w.is_active ? 'Active' : 'Inactive'}"`
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `rule_export_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('Rule list exported successfully');
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
      <html>
        <head>
          <title>Rule Setup List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Rule Setup List</h2>
          <table>
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Rule Name</th>
                <th>Rule Type</th>
                <th>Priority</th>
                <th>Stop After Match</th>
                <th>Trigger Event</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${filteredWorkflows.map((w: any) => `
                <tr>
                  <td>${w.id}</td>
                  <td>${w.workflow_name || ''}</td>
                  <td>${w.workflow_type || ''}</td>
                  <td>${w.priority ?? ''}</td>
                  <td>${w.stop_after_match ? 'Yes' : 'No'}</td>
                  <td>${getEventDisplay(w.event)}</td>
                  <td>${w.is_active ? 'Active' : 'Inactive'}</td>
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

    const getEventDisplay = (eventObj: any) => {
        if (!eventObj) return '';
        if (typeof eventObj === 'object') {
            return eventObj.event_name || eventObj.event_code || String(eventObj.id || '');
        }
        const found = events.find((e: any) => e.id === eventObj);
        return found ? found.event_name : `Event #${eventObj}`;
    };

    const columns: ColumnConfig<any>[] = useMemo(() => {
        const cols: ColumnConfig<any>[] = [
            {
                key: 'id',
                header: 'Rule ID',
                className: "w-28 text-xs font-mono text-left",
                render: (w: any) => {
                    const targetPath = (w.workflow_type === 'APPROVAL' || workflowType === 'APPROVAL')
                        ? `/admin/approval-rule/overview/${w.id}`
                        : `/admin/notification-rule/overview/${w.id}`;
                    return (
                        <Link to={targetPath} className="font-bold text-slate-900 dark:text-white no-underline hover:no-underline">
                            {w.id}
                        </Link>
                    );
                }
            },
            {
                key: 'workflow_name',
                header: 'Rule Name',
                className: "text-left min-w-[200px]",
                render: (w: any) => {
                    const targetPath = (w.workflow_type === 'APPROVAL' || workflowType === 'APPROVAL')
                        ? `/admin/approval-rule/overview/${w.id}`
                        : `/admin/notification-rule/overview/${w.id}`;
                    return (
                        <Link
                            to={targetPath}
                            className="text-sm font-bold text-blue-600 dark:text-blue-400 no-underline hover:no-underline"
                            style={{ color: '#2563eb', textDecoration: 'none' }}
                        >
                            <span style={{ color: '#2563eb', textDecoration: 'none' }}>
                                {w.workflow_name}
                            </span>
                        </Link>
                    );
                }
            },
            {
                key: 'workflow_type',
                header: 'Rule Type',
                className: "w-40 text-left",
                render: (w: any) => (
                    <span className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded text-xs font-bold tracking-wide uppercase",
                        w.workflow_type === 'APPROVAL'
                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-400"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400"
                    )}>
                        {w.workflow_type}
                    </span>
                )
            },
        ];

        cols.push({
            key: 'recipients',
            header: workflowType === 'APPROVAL' ? 'Approver Sequence' : 'Recipients',
            className: "min-w-[220px] text-left",
            render: (w: any) => {
                const apiRecipients = recipientsList.filter(
                    (r: any) =>
                        Number(r.workflow) === Number(w.id) ||
                        (typeof r.workflow === 'object' && Number(r.workflow?.id) === Number(w.id)) ||
                        Number(r.workflow_id) === Number(w.id)
                );

                const embeddedRecipients =
                    (Array.isArray(w.approvers) && w.approvers.length > 0 ? w.approvers : null) ||
                    (Array.isArray(w.recipients) && w.recipients.length > 0 ? w.recipients : null) ||
                    (Array.isArray(w.approver_sequence) && w.approver_sequence.length > 0 ? w.approver_sequence : null) ||
                    (Array.isArray(w.notification_recipients) && w.notification_recipients.length > 0 ? w.notification_recipients : null) ||
                    (Array.isArray(w.workflow_recipients) && w.workflow_recipients.length > 0 ? w.workflow_recipients : null) ||
                    (Array.isArray(w.steps) && w.steps.length > 0 ? w.steps : null) ||
                    (Array.isArray(w.approver_levels) && w.approver_levels.length > 0 ? w.approver_levels : null) ||
                    [];

                const ruleRecipients = embeddedRecipients.length > 0 ? embeddedRecipients : apiRecipients;

                const validRecipients = ruleRecipients.filter((r: any) => {
                    if (!r) return false;
                    if (typeof r === 'number' || typeof r === 'string') return true;
                    const userVal = typeof r.user === 'object' && r.user !== null
                        ? (r.user.id ?? r.user.username ?? r.user.name ?? r.user.email)
                        : (r.user ?? r.user_id ?? r.approver ?? r.approver_id ?? r.username ?? r.user_name ?? r.name ?? r.display_name);
                    return userVal !== null && userVal !== undefined && String(userVal).trim() !== '' && String(userVal) !== 'null';
                });

                const recipientsToDisplay = validRecipients.length > 0 ? validRecipients : [];

                if (recipientsToDisplay.length === 0) {
                    return <span className="text-slate-400 dark:text-slate-500 text-xs italic font-medium">No sequence configured</span>;
                }

                const sorted = [...recipientsToDisplay].sort((a, b) => {
                    const stepA = Number(a?.step_number ?? a?.step ?? a?.level ?? a?.sequence ?? 1);
                    const stepB = Number(b?.step_number ?? b?.step ?? b?.level ?? b?.sequence ?? 1);
                    return stepA - stepB;
                });

                const itemsToRender: any[] = [];
                if (w.workflow_type === 'APPROVAL') {
                    const seenKeys = new Set<string>();
                    sorted.forEach((r: any, idx: number) => {
                        const stepNum = Number(r?.step_number ?? r?.step ?? r?.level ?? r?.sequence ?? (idx + 1));
                        const userVal = typeof r === 'object' ? (r.user?.id ?? r.user ?? r.approver?.id ?? r.approver ?? r.user_id ?? r.username ?? r.name ?? idx) : r;
                        const key = `${stepNum}-${userVal}`;
                        if (!seenKeys.has(key)) {
                            seenKeys.add(key);
                            itemsToRender.push(r);
                        }
                    });
                } else {
                    itemsToRender.push(...sorted);
                }

                return (
                    <div className="flex flex-wrap items-center gap-1.5 py-1">
                        {itemsToRender.map((r: any, idx: number) => {
                            const userRaw = typeof r === 'object' ? (r.user ?? r.approver) : r;
                            const userId = typeof userRaw === 'object' && userRaw !== null
                                ? (userRaw.id ?? userRaw.user_id ?? userRaw.username)
                                : (userRaw ?? r.user_id ?? r.approver_id);

                            const userObj = typeof userRaw === 'object' && userRaw !== null
                                ? userRaw
                                : usersList.find((u: any) =>
                                    String(u.id) === String(userId) ||
                                    String(u.user_code) === String(userId) ||
                                    String(u.code) === String(userId) ||
                                    (u.username && String(u.username).toLowerCase() === String(userId).toLowerCase()) ||
                                    (u.email && r.email && String(u.email).toLowerCase() === String(r.email).toLowerCase())
                                );

                            const userName =
                                userObj?.display_name ||
                                userObj?.first_name ||
                                userObj?.username ||
                                userObj?.name ||
                                r.display_name ||
                                r.first_name ||
                                r.username ||
                                r.user_name ||
                                r.approver_name ||
                                r.name ||
                                (userObj?.email ? userObj.email.split('@')[0] : (r.email ? r.email.split('@')[0] : (userId ? `User #${userId}` : (r.step_number ? `Unassigned (L${r.step_number})` : 'Unassigned'))));

                            const stepNumber = r.step_number ?? r.step ?? r.level ?? r.sequence ?? (idx + 1);
                            const levelBadge = `L${stepNumber}`;

                            return (
                                <span
                                    key={r.id || idx}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70 shadow-2xs"
                                    title={userObj?.email ? `${userName} (${userObj.email})` : userName}
                                >
                                    <span className="text-[10px] uppercase text-blue-600 dark:text-blue-400 font-extrabold bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded-md">
                                        {w.workflow_type === 'APPROVAL' ? levelBadge : (r.recipient_type || 'TO')}
                                    </span>
                                    <span className="truncate max-w-[130px] font-semibold">{userName}</span>
                                </span>
                            );
                        })}
                    </div>
                );
            }
        });

        if (workflowType === 'APPROVAL') {
            cols.push({
                key: 'approval_stats',
                header: 'Approvals Done / Pending',
                className: "min-w-[190px] text-left",
                render: (w: any) => {
                    const stats = w.approval_stats;
                    if (!stats || stats.total_requests === 0) {
                        return <span className="text-slate-400 dark:text-slate-500 text-xs italic font-medium">0 requests</span>;
                    }
                    return (
                        <div className="flex flex-wrap items-center gap-1.5 py-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/80 shadow-2xs">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {stats.approved_count} Done
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/80 shadow-2xs">
                                <Clock className="h-3.5 w-3.5" />
                                {stats.pending_count} Pending
                            </span>
                            {stats.rejected_count > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/80 dark:border-rose-800/80 shadow-2xs">
                                    <XCircle className="h-3.5 w-3.5" />
                                    {stats.rejected_count} Rejected
                                </span>
                            )}
                        </div>
                    );
                }
            });

            cols.push({
                key: 'approver_comment',
                header: 'Approver Comment',
                className: "min-w-[210px] text-left",
                render: (w: any) => {
                    const commentData = w.approval_stats?.latest_approval_comment || (w.approval_stats?.latest_decision?.comments ? w.approval_stats.latest_decision : null);
                    if (!commentData || !commentData.comments) {
                        return <span className="text-slate-400 dark:text-slate-500 text-xs italic font-medium">No comments</span>;
                    }
                    return (
                        <div className="flex flex-col gap-0.5 max-w-[240px] py-1">
                            <div className="inline-flex items-start gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
                                <MessageSquare className="h-3.5 w-3.5 text-indigo-500 shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 italic truncate" title={commentData.comments}>
                                        "{commentData.comments}"
                                    </p>
                                    <p className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                                        by <span className="font-bold text-slate-600 dark:text-slate-300">{commentData.approver_name}</span> {commentData.document_no ? `• ${commentData.document_no}` : ''}
                                    </p>
                                </div>
                            </div>
                        </div>
                    );
                }
            });
        }

        if (workflowType !== 'APPROVAL') {
            cols.push({
                key: 'priority',
                header: 'Priority',
                className: "w-28 text-left",
                render: (w: any) => <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-bold text-slate-700 dark:text-slate-300">{w.priority}</span>
            });
        }

        cols.push(
            {
                key: 'stop_after_match',
                header: 'Stop After Match',
                className: "w-36 text-left",
                render: (w: any) => (
                    <div className="flex items-center gap-1">
                        {w.stop_after_match ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                                <Check className="h-4 w-4" /> Yes
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
                                <X className="h-4 w-4" /> No
                            </span>
                        )}
                    </div>
                )
            },
            {
                key: 'event',
                header: 'Trigger Event',
                className: "w-48 text-left",
                render: (w: any) => (
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {getEventDisplay(w.event)}
                    </span>
                )
            },
            {
                key: 'created_at',
                header: 'Created At',
                className: "w-48 text-left",
                render: (w: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{formatDateTime(w.created_at)}</span>
            },
            {
                key: 'is_active',
                header: 'Status',
                className: "w-40 text-left",
                render: (w: any) => {
                    const isToggling = togglingId === w.id;
                    return (
                        <div className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={w.is_active}
                                disabled={isToggling}
                                onClick={() => handleToggleActive(w)}
                                title={w.is_active ? "Active: Click to Deactivate (Approval will not trigger)" : "Inactive: Click to Activate"}
                                className={cn(
                                    "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed",
                                    w.is_active ? "bg-emerald-600 dark:bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"
                                )}
                            >
                                <span
                                    className={cn(
                                        "pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
                                        w.is_active ? "translate-x-4" : "translate-x-0"
                                    )}
                                />
                            </button>
                            <span className={cn(
                                "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors",
                                w.is_active
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400"
                                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            )}>
                                {isToggling ? "Updating..." : (w.is_active ? "Active" : "Inactive")}
                            </span>
                        </div>
                    );
                }
            },
            {
                key: 'actions',
                header: 'Actions',
                className: "w-28 text-center",
                render: (w: any) => (
                    <div className="flex items-center justify-center gap-1.5">
                        <button
                            onClick={() => handleEditClick(w)}
                            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 dark:text-amber-400 hover:text-amber-800 transition-colors cursor-pointer bg-transparent border-0"
                            title="Edit Rule"
                        >
                            <Edit className="h-4 w-4" />
                        </button>
                        <button
                            onClick={() => handleDeleteClick(w.id)}
                            className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:text-rose-850 transition-colors cursor-pointer bg-transparent border-0"
                            title="Delete Rule"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                )
            }
        );

        return cols;
    }, [events, workflowType]);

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
                        <BreadcrumbLink render={<NavLink to={workflowType === 'NOTIFICATION' ? "/admin/notification-rule" : "/admin/approval-rule"}>
                            {workflowType === 'NOTIFICATION' ? 'Notifications' : 'Approvals'}
                        </NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">
                        {workflowType === 'NOTIFICATION' ? 'Notification Rule' : workflowType === 'APPROVAL' ? 'Approval Rule' : 'Rule'}
                    </BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Header bar controls card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                            {workflowType === 'NOTIFICATION' ? 'Notification Rule Setup' : workflowType === 'APPROVAL' ? 'Approval Rule Setup' : 'Rule Setup'}
                        </h2>
                        <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
                            {totalRecords} RULES CONFIGURED
                        </div>
                    </div>

                    {workflowType !== 'APPROVAL' && (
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
                    )}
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
                                placeholder="Search rule..."
                                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>
                    <Button
                        type="button"
                        onClick={() => {
                            const target = workflowType === 'NOTIFICATION'
                                ? '/admin/notification-rule/create'
                                : workflowType === 'APPROVAL'
                                ? '/admin/approval-rule/create'
                                : '/admin/notification-rule/create';
                            navigate(target);
                        }}
                        className="gap-1.5 h-9 px-4 shrink-0 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center cursor-pointer border-0 shadow-sm"
                        style={{ backgroundColor: primaryColor }}
                    >
                        <Plus className="h-4 w-4" /> {workflowType === 'NOTIFICATION' ? 'Create Notification Rule' : workflowType === 'APPROVAL' ? 'Create Approval Rule' : 'Create Rule'}
                    </Button>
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
                        data={paginatedWorkflows}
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

            {/* Delete Confirmation Box */}
            <ConfirmationDeleteBox
                isOpen={isDeleteOpen}
                onClose={() => setIsDeleteOpen(false)}
                onConfirm={handleConfirmDelete}
                isDeleting={isDeleting}
                title="Delete Rule"
                description="Are you sure you want to delete this rule? This action cannot be undone."
            />
        </motion.div>
    );
}
