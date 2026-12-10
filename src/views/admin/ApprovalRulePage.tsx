import { useState, useMemo, useEffect } from 'react';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Search, Download, Printer, Plus, Edit, Trash2, Loader2 } from 'lucide-react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useApprovalApproversQuery } from '@/hooks/useApprovalApproversQuery';
import { useApprovalConditionsQuery } from '@/hooks/useApprovalConditionsQuery';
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

export default function ApprovalRulePage() {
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
        step_number: 1,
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

    // Fetch Approvers & Conditions
    const { data: recipientsResponse, isLoading: isLoadingRecipients } = useApprovalApproversQuery(currentPage, debouncedSearchQuery, entriesPerPage);
    const { data: conditionsResponse } = useApprovalConditionsQuery(1, '', 1000);

    // Fetch Workflows & Users for edit dropdowns
    const { data: workflowsResponse } = useQuery({
        queryKey: ['approvalWorkflowsAllList'],
        queryFn: () => workflowService.getApprovalWorkflows(1, '', 1000),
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

    useEffect(() => {
        const loadFieldsForEditWorkflow = async () => {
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
                const fieldsRes = await workflowService.getApprovalWorkflowFields(eventId);
                setEditFieldsList(fieldsRes || []);
            } catch (error) {
                console.error('Failed to load workflow fields:', error);
                setEditFieldsList([]);
            } finally {
                setIsLoadingEditFields(false);
            }
        };
        if (isEditOpen) {
            loadFieldsForEditWorkflow();
        }
    }, [editForm.workflow, workflowsList, isEditOpen]);

    const handleEditOpen = (item: any) => {
        navigate(`/admin/approvals/approval-rule/edit/${item.id}`);
    };

    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingRecipientId) return;

        if (!editForm.workflow) {
            toast.error('Please select an Approval Name');
            return;
        }
        if (!editForm.user_id) {
            toast.error('Please select an Approver');
            return;
        }

        setIsSubmittingEdit(true);
        try {
            await workflowService.updateApprovalApprover(editingRecipientId, {
                workflow: Number(editForm.workflow),
                user: Number(editForm.user_id),
                recipient_type: editForm.recipient_type,
                step_number: Number(editForm.step_number),
                is_active: editForm.is_active,
            });

            if (editForm.field_name.trim() && editForm.value.trim()) {
                const condPayload = {
                    field_name: editForm.field_name,
                    operator: editForm.operator,
                    value: editForm.value,
                    logical_operator: editForm.logical_operator,
                    display_order: 1,
                    workflow: Number(editForm.workflow),
                };

                if (editingConditionId) {
                    await workflowService.updateApprovalCondition(editingConditionId, condPayload);
                } else {
                    await workflowService.createApprovalCondition(condPayload);
                }
            }

            toast.success('Approval Rule updated successfully');
            setIsEditOpen(false);
            queryClient.invalidateQueries({ queryKey: ['approvalApproversPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['approvalConditionsPaginated'] });
        } catch (err: any) {
            console.error('Failed to update approval rule:', err);
            toast.error(err.message || 'Failed to update approval rule');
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
            await workflowService.deleteApprovalApprover(deletingId);
            toast.success('Approval Rule deleted successfully');
            setIsDeleteOpen(false);
            queryClient.invalidateQueries({ queryKey: ['approvalApproversPaginated'] });
        } catch (error: any) {
            console.error('Failed to delete approval rule:', error);
            toast.error(error?.message || 'Failed to delete approval rule');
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

    const getUserDisplay = (userObj: any) => {
        if (!userObj) return '-';
        if (typeof userObj === 'object') {
            const name = userObj.display_name || userObj.username || `${userObj.first_name || ''} ${userObj.last_name || ''}`.trim() || `User #${userObj.id}`;
            const email = userObj.email || userObj.EmailId || '';
            return email && email !== name ? `${name} (${email})` : name;
        }
        const found = usersList.find((u: any) => Number(u.id) === Number(userObj));
        if (found) {
            const name = found.display_name || found.username || `${found.first_name || ''} ${found.last_name || ''}`.trim() || `User #${found.id}`;
            const email = found.email || (found as any).EmailId || '';
            return email && email !== name ? `${name} (${email})` : name;
        }
        return `User #${userObj}`;
    };

    const getConditionForWorkflow = (workflowObj: any) => {
        if (!workflowObj) return null;
        const wId = typeof workflowObj === 'object' ? workflowObj.id : workflowObj;
        return conditionsList.find((c: any) => {
            const condWfId = typeof c.workflow === 'object' ? c.workflow.id : c.workflow;
            return Number(condWfId) === Number(wId);
        });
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
        const headers = ['Rule ID', 'Approval Name', 'Approver', 'Step', 'Condition', 'Status', 'Created At'];
        const csvContent = [
            headers.join(','),
            ...recipientsList.map((r: any) => {
                const cond = getConditionForWorkflow(r.workflow);
                const condStr = cond ? formatConditionExpression(cond) : 'Unconditional';
                return [
                    `"${r.id}"`,
                    `"${getWorkflowName(r.workflow)}"`,
                    `"${getUserDisplay(r.user)}"`,
                    `"${r.step_number || 1}"`,
                    `"${condStr}"`,
                    `"${r.is_active ? 'Active' : 'Inactive'}"`,
                    `"${r.created_at || ''}"`
                ].join(',');
            })
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `approval_rules_export_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('Approval rules list exported successfully');
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
      <html>
        <head>
          <title>Approval Rules List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Approval Rules List</h2>
          <table>
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Approval Name</th>
                <th>Approver</th>
                <th>Step</th>
                <th>Condition</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${recipientsList.map((r: any) => {
            const cond = getConditionForWorkflow(r.workflow);
            const condStr = cond ? formatConditionExpression(cond) : 'Unconditional';
            return `
                  <tr>
                    <td>${r.id}</td>
                    <td>${getWorkflowName(r.workflow)}</td>
                    <td>${getUserDisplay(r.user)}</td>
                    <td>${r.step_number || 1}</td>
                    <td>${condStr}</td>
                    <td>${r.is_active ? 'Active' : 'Inactive'}</td>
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
            header: 'Approval Name',
            className: "text-left min-w-[220px]",
            render: (item: any) => (
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {getWorkflowName(item.workflow)}
                </span>
            )
        },
        {
            key: 'user',
            header: 'Approver',
            className: "text-left min-w-[220px]",
            render: (item: any) => (
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {getUserDisplay(item.user)}
                </span>
            )
        },
        {
            key: 'step_number',
            header: 'Step',
            className: "w-20 text-center",
            render: (item: any) => (
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300">
                    Step {item.step_number || 1}
                </span>
            )
        },
        {
            key: 'condition',
            header: 'Condition Rule',
            className: "text-left min-w-[220px]",
            render: (item: any) => {
                const cond = getConditionForWorkflow(item.workflow);
                if (!cond) {
                    return <span className="text-xs italic text-slate-400 font-medium">Unconditional (Always Apply)</span>;
                }
                return (
                    <div className="flex items-center gap-1.5 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{formatConditionField(cond.field_name)}</span>
                        <span className="text-slate-400 dark:text-slate-500 font-bold font-mono">{formatConditionOperator(cond.operator)}</span>
                        <span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-indigo-600 dark:text-indigo-400 font-bold font-mono">
                            "{cond.value}"
                        </span>
                    </div>
                );
            }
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
                        onClick={() => handleEditOpen(item)}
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
    ], [workflowsList, usersList, conditionsList]);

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
                        <BreadcrumbLink render={<NavLink to="/admin/approvals/approval-rule">Approvals</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">Approval Rule</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Approval Rule Setup</h2>
                        <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
                            {totalRecords} APPROVAL RULES CONFIGURED
                        </div>
                    </div>


                </div>
            </div>

            <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">
                <div className="flex flex-row items-center justify-between gap-3 w-full">
                    <div className="relative w-full max-w-[280px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                        <Input
                            placeholder="Search approval rule..."
                            className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setCurrentPage(1);
                            }}
                        />
                    </div>

                    <Link
                        to="/admin/approval-rule/create"
                        className="gap-1.5 h-9 px-4 shrink-0 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center cursor-pointer border-0 no-underline w-fit"
                        style={{ backgroundColor: primaryColor }}
                    >
                        <Plus className="h-4 w-4" /> Create Approval Rule
                    </Link>
                </div>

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

            {/* Edit Dialog */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="sm:max-w-[550px]">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Edit Approval Rule</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleEditSubmit} className="space-y-4 py-2 text-left">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Approval Name *</label>
                            <select
                                className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-sm"
                                value={editForm.workflow}
                                onChange={(e) => setEditForm(prev => ({ ...prev, workflow: Number(e.target.value) }))}
                                required
                            >
                                <option value={0}>Select Approval Name</option>
                                {workflowsList.map((w: any) => (
                                    <option key={w.id} value={w.id}>{w.workflow_name || `Rule #${w.id}`}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Approver *</label>
                                <select
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-sm"
                                    value={editForm.user_id}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, user_id: Number(e.target.value) }))}
                                    required
                                >
                                    <option value={0}>Select Approver</option>
                                    {usersList.map((u: any) => {
                                        const name = u.display_name || u.username || `${u.first_name || ''} ${u.last_name || ''}`.trim() || `User #${u.id}`;
                                        return <option key={u.id} value={u.id}>{name}</option>;
                                    })}
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Step *</label>
                                <Input
                                    type="number"
                                    min="1"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800"
                                    value={editForm.step_number}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, step_number: Number(e.target.value) }))}
                                    required
                                />
                            </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Condition Rule (Optional)</h4>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-500">Field Name</label>
                                    {editFieldsList.length > 0 ? (
                                        <select
                                            className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-sm"
                                            value={editForm.field_name}
                                            onChange={(e) => setEditForm(prev => ({ ...prev, field_name: e.target.value }))}
                                        >
                                            <option value="">Select Field</option>
                                            {editFieldsList.map((f: any, idx: number) => (
                                                <option key={idx} value={getFieldValue(f)}>{getFieldLabel(f)}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <Input
                                            placeholder="e.g. po_total_amount"
                                            className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 text-sm"
                                            value={editForm.field_name}
                                            onChange={(e) => setEditForm(prev => ({ ...prev, field_name: e.target.value }))}
                                        />
                                    )}
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-500">Operator</label>
                                    <select
                                        className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-sm"
                                        value={editForm.operator}
                                        onChange={(e) => setEditForm(prev => ({ ...prev, operator: e.target.value }))}
                                    >
                                        <option value="EQUALS">EQUALS</option>
                                        <option value="NOT_EQUALS">NOT EQUALS</option>
                                        <option value="GREATER_THAN">GREATER THAN</option>
                                        <option value="LESS_THAN">LESS THAN</option>
                                        <option value="CONTAINS">CONTAINS</option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-500">Condition Value</label>
                                <Input
                                    placeholder="e.g. 50000"
                                    className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 text-sm"
                                    value={editForm.value}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, value: e.target.value }))}
                                />
                            </div>
                        </div>

                        <div className="pt-2">
                            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                    checked={editForm.is_active}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, is_active: e.target.checked }))}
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
                                disabled={isSubmittingEdit}
                            >
                                {isSubmittingEdit ? 'Saving...' : 'Save Changes'}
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
                title="Delete Approval Rule"
                description="Are you sure you want to delete this approval rule? This action cannot be undone."
            />
        </motion.div>
    );
}
