import { useState, useEffect } from 'react';
import { useNavigate, useParams, NavLink } from 'react-router-dom';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { workflowService } from '@/services/admin/workflowService';
import { userService, ApiUser } from '@/services/admin/userService';
import { useQueryClient } from '@tanstack/react-query';
import { formatConditionField } from '@/utils/conditionFormatters';

export default function ApprovalRuleEditPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { primaryColor } = useStore();
    const queryClient = useQueryClient();

    const [loading, setLoading] = useState(false);
    const [isLoadingData, setIsLoadingData] = useState(true);

    // Dropdown options
    const [workflowsList, setWorkflowsList] = useState<any[]>([]);
    const [usersList, setUsersList] = useState<ApiUser[]>([]);

    // Form State
    const [formState, setFormState] = useState({
        workflow: 0,
        field_name: '',
        operator: 'EQUALS',
        value: '',
        logical_operator: 'AND',
        display_order: 1,
    });

    // Existing ids for patch/update
    const [editingApproverId, setEditingApproverId] = useState<number | string | null>(null);
    const [editingConditionId, setEditingConditionId] = useState<number | string | null>(null);

    // Condition Mode: 'unconditional' | 'conditional'
    const [conditionMode, setConditionMode] = useState<'unconditional' | 'conditional'>('unconditional');

    // Single Approver Selection & Step Number
    const [approverId, setApproverId] = useState<number | string>('');
    const [stepNumber, setStepNumber] = useState<number>(1);

    const redirectPath = '/admin/approvals/approval-rule';

    // Fetch initial data
    useEffect(() => {
        const loadInitialData = async () => {
            if (!id) return;
            setIsLoadingData(true);
            try {
                const [workflowsRes, usersRes, approversRes, conditionsRes] = await Promise.all([
                    workflowService.getApprovalWorkflows(1, '', 1000),
                    userService.getUsers(1, '', 'Active', 1000).catch(() => ({ results: [] })),
                    workflowService.getApprovalApproversPaginated(1, '', 1000).catch(() => ({ results: [] })),
                    workflowService.getApprovalConditionsPaginated(1, '', 1000).catch(() => ({ results: [] })),
                ]);

                const fetchedWorkflows = workflowsRes?.results || [];
                const fetchedUsers = usersRes?.results || [];
                const allApprovers = approversRes?.results || [];
                const allConditions = conditionsRes?.results || [];

                setWorkflowsList(fetchedWorkflows);
                setUsersList(fetchedUsers);

                // Find current target approver item by ID
                const targetApprover = allApprovers.find((r: any) => String(r.id) === String(id));
                const targetWfId = targetApprover
                    ? (typeof targetApprover.workflow === 'object' ? targetApprover.workflow?.id : targetApprover.workflow)
                    : id;

                setEditingApproverId(targetApprover ? targetApprover.id : id);

                if (targetApprover) {
                    const uId = typeof targetApprover.user === 'object' ? targetApprover.user?.id : targetApprover.user;
                    setApproverId(uId || '');
                    setStepNumber(Number(targetApprover.step_number || 1));
                }

                // Find matching condition for target workflow
                const matchingCond = allConditions.find((c: any) => {
                    const cWf = typeof c.workflow === 'object' ? c.workflow?.id : c.workflow;
                    return String(cWf) === String(targetWfId);
                });

                setFormState({
                    workflow: Number(targetWfId) || 0,
                    field_name: matchingCond ? matchingCond.field_name || '' : '',
                    operator: matchingCond ? matchingCond.operator || 'EQUALS' : 'EQUALS',
                    value: matchingCond ? matchingCond.value || '' : '',
                    logical_operator: matchingCond ? matchingCond.logical_operator || 'AND' : 'AND',
                    display_order: matchingCond ? Number(matchingCond.display_order || 1) : 1,
                });

                if (matchingCond) {
                    setEditingConditionId(matchingCond.id);
                    setConditionMode('conditional');
                } else {
                    setConditionMode('unconditional');
                }
            } catch (err) {
                console.error('Failed to load edit data:', err);
                toast.error('Failed to load approval rule data');
            } finally {
                setIsLoadingData(false);
            }
        };

        loadInitialData();
    }, [id]);

    // Dynamic Field Name dropdown options based on selected Workflow's Event
    const [fieldsList, setFieldsList] = useState<any[]>([]);
    const [isLoadingFields, setIsLoadingFields] = useState(false);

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
        const loadFieldsForWorkflow = async () => {
            if (!formState.workflow) {
                setFieldsList([]);
                return;
            }
            const selectedWf = workflowsList.find((w: any) => Number(w.id) === Number(formState.workflow));
            if (!selectedWf || !selectedWf.event) {
                setFieldsList([]);
                return;
            }
            const eventId = typeof selectedWf.event === 'object' && selectedWf.event !== null ? selectedWf.event.id : selectedWf.event;
            if (!eventId) {
                setFieldsList([]);
                return;
            }
            setIsLoadingFields(true);
            try {
                const fieldsRes = await workflowService.getApprovalWorkflowFields(eventId);
                const fetchedFields = fieldsRes || [];
                setFieldsList(fetchedFields);
                if (fetchedFields.length > 0 && !formState.field_name) {
                    setFormState(prev => ({ ...prev, field_name: getFieldValue(fetchedFields[0]) }));
                }
            } catch (error) {
                console.error('Failed to load workflow fields:', error);
                setFieldsList([]);
            } finally {
                setIsLoadingFields(false);
            }
        };
        loadFieldsForWorkflow();
    }, [formState.workflow, workflowsList]);

    const getUserLabel = (userObj: ApiUser) => {
        const name = userObj.display_name || userObj.username || `${userObj.first_name || ''} ${userObj.last_name || ''}`.trim() || `User #${userObj.id}`;
        const email = userObj.email || (userObj as any).EmailId || (userObj as any).email_id || '';
        if (email && email !== name) {
            return `${name} (${email})`;
        }
        return name;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formState.workflow) {
            toast.error('Please select an Approval Name');
            return;
        }
        if (!approverId) {
            toast.error('Please select an Approver');
            return;
        }
        if (conditionMode === 'conditional') {
            if (!formState.field_name.trim() || !formState.value.trim()) {
                toast.error('Condition Field Name and Value are required for conditional rules');
                return;
            }
        }

        setLoading(true);
        try {
            // 1. Update Approver
            if (editingApproverId) {
                await workflowService.updateApprovalApprover(editingApproverId, {
                    workflow: Number(formState.workflow),
                    user: Number(approverId),
                    recipient_type: 'TO',
                    step_number: Number(stepNumber || 1),
                    is_active: true,
                });
            } else {
                await workflowService.createApprovalApprover({
                    workflow: Number(formState.workflow),
                    user: Number(approverId),
                    recipient_type: 'TO',
                    step_number: Number(stepNumber || 1),
                    is_active: true,
                });
            }

            // 2. Update/Create Condition
            if (conditionMode === 'conditional') {
                const conditionPayload = {
                    field_name: formState.field_name,
                    operator: formState.operator,
                    value: formState.value,
                    logical_operator: formState.logical_operator,
                    display_order: Number(formState.display_order),
                    workflow: Number(formState.workflow),
                };

                if (editingConditionId) {
                    await workflowService.updateApprovalCondition(editingConditionId, conditionPayload);
                } else {
                    await workflowService.createApprovalCondition(conditionPayload);
                }
            }

            queryClient.invalidateQueries({ queryKey: ['approvalApproversPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['approvalConditionsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['approvalWorkflowsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['workflowsAllList'] });

            toast.success('Approval Rule updated successfully!');
            navigate(redirectPath);
        } catch (err: any) {
            console.error('Failed to update approval rule:', err);
            toast.error(err.message || 'Failed to update approval rule');
        } finally {
            setLoading(false);
        }
    };

    if (isLoadingData) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
                <Loader2 className="h-8 w-8 animate-spin text-primary" style={{ color: primaryColor }} />
                <p className="text-sm font-semibold text-slate-500">Loading Approval Rule details...</p>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-[1000px] mx-auto p-2 space-y-6 text-left"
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
                        <BreadcrumbLink render={<NavLink to={redirectPath}>Approvals</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">Edit Approval Rule</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Header Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex items-center justify-between">
                <div>
                    <h2 className="text-[22px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                        Edit Approval Rule
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider font-semibold" style={{ color: primaryColor }}>
                        Modify approval workflow, approver assignment, step number, and conditions
                    </p>
                </div>
                <NavLink
                    to={redirectPath}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 uppercase tracking-wider"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to Rules
                </NavLink>
            </div>

            {/* Main Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* 1. Workflow / Rule Selection Card */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: primaryColor }} />
                        1. Select Approval Name *
                    </h3>
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                            Approval Name (Workflow) *
                        </label>
                        <select
                            className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 px-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2"
                            value={formState.workflow}
                            onChange={(e) => setFormState(prev => ({ ...prev, workflow: Number(e.target.value) }))}
                            required
                        >
                            <option value={0}>-- Select Approval Name --</option>
                            {workflowsList.map((wf: any) => (
                                <option key={wf.id} value={wf.id}>
                                    {wf.workflow_name || wf.workflow_code || `Rule #${wf.id}`}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* 2. Approver Selection & Step Card */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: primaryColor }} />
                        2. Assign Approver & Step *
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                Approver User *
                            </label>
                            <select
                                className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 px-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2"
                                value={approverId}
                                onChange={(e) => setApproverId(e.target.value)}
                                required
                            >
                                <option value="">-- Select Approver User --</option>
                                {usersList.map((u: ApiUser) => (
                                    <option key={u.id} value={u.id}>
                                        {getUserLabel(u)}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                Step Number *
                            </label>
                            <Input
                                type="number"
                                min={1}
                                className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-mono font-bold"
                                value={stepNumber}
                                onChange={(e) => setStepNumber(Math.max(1, Number(e.target.value)))}
                                required
                            />
                        </div>
                    </div>
                </div>

                {/* 3. Condition Mode Card */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: primaryColor }} />
                        3. Rule Condition Settings *
                    </h3>

                    <div className="flex items-center gap-6 pt-1">
                        <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <input
                                type="radio"
                                name="condition_mode"
                                value="unconditional"
                                checked={conditionMode === 'unconditional'}
                                onChange={() => setConditionMode('unconditional')}
                                className="text-primary focus:ring-primary h-4 w-4"
                            />
                            Unconditional (Always Runs)
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <input
                                type="radio"
                                name="condition_mode"
                                value="conditional"
                                checked={conditionMode === 'conditional'}
                                onChange={() => setConditionMode('conditional')}
                                className="text-primary focus:ring-primary h-4 w-4"
                            />
                            Conditional (Based on Rules)
                        </label>
                    </div>

                    {conditionMode === 'conditional' && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
                                    <span>Field Name *</span>
                                    {isLoadingFields && <Loader2 className="h-3 w-3 animate-spin text-slate-400" />}
                                </label>
                                {fieldsList.length > 0 ? (
                                    <select
                                        className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 px-3 text-sm font-medium text-slate-800 dark:text-slate-200"
                                        value={formState.field_name}
                                        onChange={(e) => setFormState(prev => ({ ...prev, field_name: e.target.value }))}
                                        required
                                    >
                                        {fieldsList.map((f: any, idx: number) => {
                                            const val = getFieldValue(f);
                                            const lbl = getFieldLabel(f);
                                            const displayLabel = formatConditionField(val, { [val]: lbl });
                                            return <option key={idx} value={val}>{displayLabel}</option>;
                                        })}
                                    </select>
                                ) : (
                                    <Input
                                        placeholder="e.g. Product Type"
                                        className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 text-sm"
                                        value={formState.field_name}
                                        onChange={(e) => setFormState(prev => ({ ...prev, field_name: e.target.value }))}
                                        required
                                    />
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                    Operator *
                                </label>
                                <select
                                    className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 px-3 text-sm font-medium text-slate-800 dark:text-slate-200"
                                    value={formState.operator}
                                    onChange={(e) => setFormState(prev => ({ ...prev, operator: e.target.value }))}
                                >
                                    <option value="EQUALS">EQUALS (=)</option>
                                    <option value="NOT_EQUALS">NOT EQUALS (!=)</option>
                                    <option value="GREATER_THAN">GREATER THAN (&gt;)</option>
                                    <option value="LESS_THAN">LESS THAN (&lt;)</option>
                                    <option value="CONTAINS">CONTAINS</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                    Value *
                                </label>
                                <Input
                                    placeholder="e.g. 50000"
                                    className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 text-sm"
                                    value={formState.value}
                                    onChange={(e) => setFormState(prev => ({ ...prev, value: e.target.value }))}
                                    required
                                />
                            </div>
                        </div>
                    )}
                </div>

                {/* Bottom Actions */}
                <div className="flex items-center justify-end gap-3 pt-2">
                    <NavLink
                        to={redirectPath}
                        className="px-5 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 uppercase tracking-wider"
                    >
                        Cancel
                    </NavLink>
                    <Button
                        type="submit"
                        disabled={loading}
                        className="gap-2 text-white font-bold text-xs uppercase tracking-wider rounded-lg h-10 px-6 transition-all"
                        style={{ backgroundColor: primaryColor }}
                    >
                        {loading ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" /> Saving Changes...
                            </>
                        ) : (
                            'Save Approval Rule'
                        )}
                    </Button>
                </div>
            </form>
        </motion.div>
    );
}
