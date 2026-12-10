import { useState, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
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

export default function ApprovalRuleCreatePage() {
    const navigate = useNavigate();
    const { primaryColor } = useStore();
    const queryClient = useQueryClient();

    const [loading, setLoading] = useState(false);
    const [isLoadingDropdowns, setIsLoadingDropdowns] = useState(true);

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

    // Condition Mode: 'unconditional' | 'conditional'
    const [conditionMode, setConditionMode] = useState<'unconditional' | 'conditional'>('unconditional');

    // Single Approver Selection & Step Number
    const [approverId, setApproverId] = useState<number | string>('');
    const [stepNumber, setStepNumber] = useState<number>(1);

    const redirectPath = '/admin/approvals/approval-rule';

    useEffect(() => {
        const fetchDropdowns = async () => {
            setIsLoadingDropdowns(true);
            try {
                const [workflowsRes, usersRes] = await Promise.all([
                    workflowService.getApprovalWorkflows(1, '', 1000),
                    userService.getUsers(1, '', 'Active', 1000).catch(() => ({ results: [] }))
                ]);

                const fetchedWorkflows = workflowsRes?.results || [];
                const fetchedUsers = usersRes?.results || [];

                setWorkflowsList(fetchedWorkflows);
                setUsersList(fetchedUsers);

                if (fetchedWorkflows.length > 0) {
                    setFormState(prev => ({ ...prev, workflow: fetchedWorkflows[0].id }));
                }
            } catch (err) {
                console.error('Failed to load options:', err);
                toast.error('Failed to load dropdown options');
            } finally {
                setIsLoadingDropdowns(false);
            }
        };
        fetchDropdowns();
    }, []);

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
                if (fetchedFields.length > 0) {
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
            // 1. Create Single Approver with Step
            await workflowService.createApprovalApprover({
                workflow: Number(formState.workflow),
                user: Number(approverId),
                recipient_type: 'TO',
                step_number: Number(stepNumber || 1),
                is_active: true,
            });

            // 2. Create Condition if conditional mode is active
            if (conditionMode === 'conditional') {
                await workflowService.createApprovalCondition({
                    field_name: formState.field_name,
                    operator: formState.operator,
                    value: formState.value,
                    logical_operator: formState.logical_operator,
                    display_order: Number(formState.display_order),
                    workflow: Number(formState.workflow),
                });
            }

            queryClient.invalidateQueries({ queryKey: ['approvalApproversPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['approvalConditionsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['approvalWorkflowsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['workflowsAllList'] });

            toast.success('Approval Rule created successfully!');
            navigate(redirectPath);
        } catch (err: any) {
            console.error('Failed to create approval rule:', err);
            toast.error(err.message || 'Failed to create approval rule');
        } finally {
            setLoading(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-[1200px] mx-auto p-2 space-y-4 text-left"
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
                        <BreadcrumbLink render={<NavLink to={redirectPath}>Approvals</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">Create Approval Rule</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            <div className="flex items-center justify-between bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                <div className="flex items-center gap-3">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => navigate(redirectPath)}
                        className="h-9 w-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Create Approval Rule</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Configure trigger rule, single assigned approver, step, and execution condition</p>
                    </div>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
                        1. Select Approval Name
                    </h3>

                    <div className="space-y-1 max-w-xl">
                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Approval Name *</label>
                        {isLoadingDropdowns ? (
                            <div className="flex items-center gap-2 text-xs text-slate-400 h-9">
                                <Loader2 className="h-4 w-4 animate-spin" /> Loading approval names...
                            </div>
                        ) : (
                            <select
                                className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-300"
                                value={formState.workflow}
                                onChange={(e) => setFormState(prev => ({ ...prev, workflow: Number(e.target.value) }))}
                                required
                            >
                                <option value={0}>Select Approval Name</option>
                                {workflowsList.map((w: any) => (
                                    <option key={w.id} value={w.id}>
                                        {w.workflow_name || `Rule #${w.id}`}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
                        2. Assign Approver & Step
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
                        {/* Approver Selection */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Select Approver *</label>
                            {isLoadingDropdowns ? (
                                <div className="flex items-center gap-2 text-xs text-slate-400 h-10">
                                    <Loader2 className="h-4 w-4 animate-spin" /> Loading users...
                                </div>
                            ) : (
                                <select
                                    className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-300"
                                    value={approverId}
                                    onChange={(e) => setApproverId(Number(e.target.value))}
                                    required
                                >
                                    <option value={0}>Select Approver User</option>
                                    {usersList.map((userObj) => (
                                        <option key={userObj.id} value={userObj.id}>
                                            {getUserLabel(userObj)}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {/* Step Input right after Approver */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Approval Step *</label>
                            <Input
                                type="number"
                                min="1"
                                placeholder="e.g. 1"
                                className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-bold"
                                value={stepNumber}
                                onChange={(e) => setStepNumber(Number(e.target.value))}
                                required
                            />
                            <p className="text-[11px] text-slate-400 mt-1">Numerical order/sequence for this approver in the workflow step</p>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
                        3. Condition Setup (Optional)
                    </h3>

                    <div className="space-y-4">
                        <div className="flex items-center gap-6">
                            <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-800 dark:text-slate-200">
                                <input
                                    type="radio"
                                    name="conditionMode"
                                    value="unconditional"
                                    checked={conditionMode === 'unconditional'}
                                    onChange={() => setConditionMode('unconditional')}
                                    className="h-4 w-4 text-primary"
                                />
                                Unconditional (Always Execute)
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-800 dark:text-slate-200">
                                <input
                                    type="radio"
                                    name="conditionMode"
                                    value="conditional"
                                    checked={conditionMode === 'conditional'}
                                    onChange={() => setConditionMode('conditional')}
                                    className="h-4 w-4 text-primary"
                                />
                                Conditional Rule (Match specific field & value)
                            </label>
                        </div>

                        {conditionMode === 'conditional' && (
                            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Field Name *</label>
                                    {isLoadingFields ? (
                                        <div className="flex items-center gap-2 text-xs text-slate-400 h-9">
                                            <Loader2 className="h-4 w-4 animate-spin" /> Loading fields...
                                        </div>
                                    ) : fieldsList.length > 0 ? (
                                        <select
                                            className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-slate-200"
                                            value={formState.field_name}
                                            onChange={(e) => setFormState(prev => ({ ...prev, field_name: e.target.value }))}
                                        >
                                            {fieldsList.map((f, idx) => {
                                                const val = getFieldValue(f);
                                                const lbl = getFieldLabel(f);
                                                return (
                                                    <option key={idx} value={val}>
                                                        {formatConditionField(val, { [val]: lbl })}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    ) : (
                                        <Input
                                            placeholder="e.g. Product Type"
                                            className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                                            value={formState.field_name}
                                            onChange={(e) => setFormState(prev => ({ ...prev, field_name: e.target.value }))}
                                        />
                                    )}
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Operator *</label>
                                    <select
                                        className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-slate-200"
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
                                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Condition Value *</label>
                                    <Input
                                        placeholder="e.g. 50000"
                                        className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                                        value={formState.value}
                                        onChange={(e) => setFormState(prev => ({ ...prev, value: e.target.value }))}
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Logical Operator</label>
                                    <select
                                        className="w-full h-9 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-slate-200"
                                        value={formState.logical_operator}
                                        onChange={(e) => setFormState(prev => ({ ...prev, logical_operator: e.target.value }))}
                                    >
                                        <option value="AND">AND</option>
                                        <option value="OR">OR</option>
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => navigate(redirectPath)}
                        className="h-10 px-5 text-xs font-bold uppercase tracking-wider border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                    >
                        Cancel
                    </Button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="h-10 px-6 text-xs font-bold text-white uppercase tracking-wider rounded-xl cursor-pointer flex items-center justify-center gap-2 border-0"
                        style={{ backgroundColor: primaryColor }}
                    >
                        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                        {loading ? 'Creating...' : 'Save Approval Rule'}
                    </button>
                </div>
            </form>
        </motion.div>
    );
}
