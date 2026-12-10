import { useState, useEffect } from 'react';
import { useNavigate, useParams, NavLink } from 'react-router-dom';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, X, Plus, Check, Pencil } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { workflowService } from '@/services/admin/workflowService';
import { userService, ApiUser } from '@/services/admin/userService';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { formatConditionField } from '@/utils/conditionFormatters';

export default function NotificationRuleNotificationEditPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { primaryColor } = useStore();
    const queryClient = useQueryClient();

    const [loading, setLoading] = useState(false);
    const [isLoadingData, setIsLoadingData] = useState(true);

    // Dropdown options
    const [workflowsList, setWorkflowsList] = useState<any[]>([]);
    const [usersList, setUsersList] = useState<ApiUser[]>([]);

    // Toggle dropdown states
    const [showToDropdown, setShowToDropdown] = useState(false);
    const [showCcDropdown, setShowCcDropdown] = useState(false);
    const [showBccDropdown, setShowBccDropdown] = useState(false);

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
    const [editingRecipientId, setEditingRecipientId] = useState<number | string | null>(null);
    const [editingConditionId, setEditingConditionId] = useState<number | string | null>(null);

    // Condition Mode: 'unconditional' | 'conditional'
    const [conditionMode, setConditionMode] = useState<'unconditional' | 'conditional'>('unconditional');

    // Multi-recipient selections
    const [toRecipients, setToRecipients] = useState<number[]>([]);
    const [ccRecipients, setCcRecipients] = useState<number[]>([]);
    const [bccRecipients, setBccRecipients] = useState<number[]>([]);
    const [replaceExisting, setReplaceExisting] = useState(true);

    const redirectPath = '/admin/notifications/notification-rule';

    // Fetch initial data
    useEffect(() => {
        const loadInitialData = async () => {
            if (!id) return;
            setIsLoadingData(true);
            try {
                const [workflowsRes, usersRes, recipientsRes, conditionsRes] = await Promise.all([
                    workflowService.getWorkflows(1, '', 1000),
                    userService.getUsers(1, '', 'Active', 1000).catch(() => ({ results: [] })),
                    workflowService.getNotificationRecipientsPaginated(1, '', 1000).catch(() => ({ results: [] })),
                    workflowService.getNotificationConditionsPaginated(1, '', 1000).catch(() => ({ results: [] })),
                ]);

                const fetchedWorkflows = workflowsRes?.results || [];
                const fetchedUsers = usersRes?.results || [];
                const allRecipients = recipientsRes?.results || [];
                const allConditions = conditionsRes?.results || [];

                setWorkflowsList(fetchedWorkflows);
                setUsersList(fetchedUsers);

                // Find current target recipient item by ID
                const targetRecipient = allRecipients.find((r: any) => String(r.id) === String(id));
                const targetWfId = targetRecipient
                    ? (typeof targetRecipient.workflow === 'object' ? targetRecipient.workflow?.id : targetRecipient.workflow)
                    : id;

                setEditingRecipientId(targetRecipient ? targetRecipient.id : id);

                // Find all recipients associated with target workflow
                const wfRecipients = allRecipients.filter((r: any) => {
                    const rWf = typeof r.workflow === 'object' ? r.workflow?.id : r.workflow;
                    return String(rWf) === String(targetWfId);
                });

                const toIds: number[] = [];
                const ccIds: number[] = [];
                const bccIds: number[] = [];

                wfRecipients.forEach((r: any) => {
                    const uId = Number(typeof r.user === 'object' ? r.user?.id : r.user);
                    if (!isNaN(uId) && uId > 0) {
                        const rType = String(r.recipient_type || 'TO').toUpperCase();
                        if (rType === 'CC') ccIds.push(uId);
                        else if (rType === 'BCC') bccIds.push(uId);
                        else toIds.push(uId);
                    }
                });

                setToRecipients(toIds);
                setCcRecipients(ccIds);
                setBccRecipients(bccIds);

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
                toast.error('Failed to load notification rule data');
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
                const fieldsRes = await workflowService.getWorkflowFields(eventId);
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

    const toggleRecipient = (userId: number, type: 'TO' | 'CC' | 'BCC') => {
        if (type === 'TO') {
            setToRecipients(prev => prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]);
        } else if (type === 'CC') {
            setCcRecipients(prev => prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]);
        } else {
            setBccRecipients(prev => prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formState.workflow) {
            toast.error('Please select a Rule');
            return;
        }
        if (toRecipients.length === 0 && ccRecipients.length === 0 && bccRecipients.length === 0) {
            toast.error('Please select at least one recipient (TO, CC, or BCC)');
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
            // 1. Update/Create Recipients
            await workflowService.createRecipient({
                workflow: Number(formState.workflow),
                to_recipients: toRecipients,
                cc_recipients: ccRecipients,
                bcc_recipients: bccRecipients,
                step_number: 1,
                is_active: true,
                replace_existing: replaceExisting,
            });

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
                    await workflowService.patchNotificationCondition(editingConditionId, conditionPayload);
                } else {
                    await workflowService.createCondition(conditionPayload);
                }
            }

            queryClient.invalidateQueries({ queryKey: ['notificationRecipientsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['notificationConditionsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['workflowsAllList'] });
            queryClient.invalidateQueries({ queryKey: ['notificationWorkflowsPaginated'] });

            toast.success('Notification Rule updated successfully!');
            navigate(redirectPath);
        } catch (err: any) {
            console.error('Failed to update notification rule:', err);
            toast.error(err.message || 'Failed to update notification rule');
        } finally {
            setLoading(false);
        }
    };

    if (isLoadingData) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
                <Loader2 className="h-8 w-8 animate-spin text-primary" style={{ color: primaryColor }} />
                <p className="text-sm font-semibold text-slate-500">Loading Notification Rule details...</p>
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
                        <BreadcrumbLink render={<NavLink to={redirectPath}>Notifications</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">Edit Notification Rule</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Header Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex items-center justify-between">
                <div>
                    <h2 className="text-[22px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                        Edit Notification Rule
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider font-semibold" style={{ color: primaryColor }}>
                        Modify rule, recipients (TO, CC, BCC), and conditions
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
                        1. Select Notification Rule *
                    </h3>
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                            Rule Name (Notification Workflow) *
                        </label>
                        <select
                            className="w-full h-10 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 px-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2"
                            value={formState.workflow}
                            onChange={(e) => setFormState(prev => ({ ...prev, workflow: Number(e.target.value) }))}
                            required
                        >
                            <option value={0}>-- Select Notification Rule --</option>
                            {workflowsList.map((wf: any) => (
                                <option key={wf.id} value={wf.id}>
                                    {wf.workflow_name || wf.workflow_code || `Rule #${wf.id}`}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* 2. Recipients Selection Card */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: primaryColor }} />
                            2. Configure Recipients (TO, CC, BCC) *
                        </h3>
                        <span className="text-[11px] font-semibold text-slate-400">
                            Selected: TO ({toRecipients.length}) | CC ({ccRecipients.length}) | BCC ({bccRecipients.length})
                        </span>
                    </div>

                    {/* TO Recipients */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                    TO Recipients
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setShowToDropdown(!showToDropdown)}
                                    className={cn(
                                        "p-1 rounded-md transition-colors cursor-pointer border-0",
                                        showToDropdown
                                            ? "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                                            : "text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                    )}
                                    title="Edit TO Recipients"
                                >
                                    <Pencil className="h-3.5 w-3.5" />
                                </button>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-400">
                                {toRecipients.length} user(s) selected
                            </span>
                        </div>

                        {/* Selected User Badges */}
                        <div className="flex flex-wrap gap-1.5 min-h-[38px] p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-100 dark:border-slate-800 items-center">
                            {toRecipients.length === 0 ? (
                                <span className="text-xs text-slate-400 italic px-1">No TO recipients selected</span>
                            ) : (
                                toRecipients.map(id => {
                                    const userObj = usersList.find(u => u.id === id);
                                    return (
                                        <span
                                            key={id}
                                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60"
                                        >
                                            {userObj ? getUserLabel(userObj) : `User #${id}`}
                                            <button
                                                type="button"
                                                onClick={() => toggleRecipient(id, 'TO')}
                                                className="hover:bg-blue-200/60 dark:hover:bg-blue-800/60 rounded-full p-0.5 transition-colors cursor-pointer border-0"
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </span>
                                    );
                                })
                            )}
                        </div>

                        {/* Dropdown menu shown on Pen icon click */}
                        {showToDropdown && (
                            <div className="pt-1">
                                <select
                                    className="w-full h-10 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        if (val) toggleRecipient(val, 'TO');
                                        e.target.value = '0';
                                    }}
                                >
                                    <option value={0}>+ Select User to add/remove as TO...</option>
                                    {usersList.map((u: ApiUser) => (
                                        <option key={u.id} value={u.id}>
                                            {toRecipients.includes(u.id) ? '✓ ' : ''}{getUserLabel(u)} {toRecipients.includes(u.id) ? '(Selected - Click to Remove)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    {/* CC Recipients */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                    CC Recipients
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setShowCcDropdown(!showCcDropdown)}
                                    className={cn(
                                        "p-1 rounded-md transition-colors cursor-pointer border-0",
                                        showCcDropdown
                                            ? "bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300"
                                            : "text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                    )}
                                    title="Edit CC Recipients"
                                >
                                    <Pencil className="h-3.5 w-3.5" />
                                </button>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-400">
                                {ccRecipients.length} user(s) selected
                            </span>
                        </div>

                        {/* Selected User Badges */}
                        <div className="flex flex-wrap gap-1.5 min-h-[38px] p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-100 dark:border-slate-800 items-center">
                            {ccRecipients.length === 0 ? (
                                <span className="text-xs text-slate-400 italic px-1">No CC recipients selected</span>
                            ) : (
                                ccRecipients.map(id => {
                                    const userObj = usersList.find(u => u.id === id);
                                    return (
                                        <span
                                            key={id}
                                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/60"
                                        >
                                            {userObj ? getUserLabel(userObj) : `User #${id}`}
                                            <button
                                                type="button"
                                                onClick={() => toggleRecipient(id, 'CC')}
                                                className="hover:bg-purple-200/60 dark:hover:bg-purple-800/60 rounded-full p-0.5 transition-colors cursor-pointer border-0"
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </span>
                                    );
                                })
                            )}
                        </div>

                        {/* Dropdown menu shown on Pen icon click */}
                        {showCcDropdown && (
                            <div className="pt-1">
                                <select
                                    className="w-full h-10 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        if (val) toggleRecipient(val, 'CC');
                                        e.target.value = '0';
                                    }}
                                >
                                    <option value={0}>+ Select User to add/remove as CC...</option>
                                    {usersList.map((u: ApiUser) => (
                                        <option key={u.id} value={u.id}>
                                            {ccRecipients.includes(u.id) ? '✓ ' : ''}{getUserLabel(u)} {ccRecipients.includes(u.id) ? '(Selected - Click to Remove)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    {/* BCC Recipients */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                    BCC Recipients
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setShowBccDropdown(!showBccDropdown)}
                                    className={cn(
                                        "p-1 rounded-md transition-colors cursor-pointer border-0",
                                        showBccDropdown
                                            ? "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300"
                                            : "text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                    )}
                                    title="Edit BCC Recipients"
                                >
                                    <Pencil className="h-3.5 w-3.5" />
                                </button>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-400">
                                {bccRecipients.length} user(s) selected
                            </span>
                        </div>

                        {/* Selected User Badges */}
                        <div className="flex flex-wrap gap-1.5 min-h-[38px] p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-100 dark:border-slate-800 items-center">
                            {bccRecipients.length === 0 ? (
                                <span className="text-xs text-slate-400 italic px-1">No BCC recipients selected</span>
                            ) : (
                                bccRecipients.map(id => {
                                    const userObj = usersList.find(u => u.id === id);
                                    return (
                                        <span
                                            key={id}
                                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60"
                                        >
                                            {userObj ? getUserLabel(userObj) : `User #${id}`}
                                            <button
                                                type="button"
                                                onClick={() => toggleRecipient(id, 'BCC')}
                                                className="hover:bg-amber-200/60 dark:hover:bg-amber-800/60 rounded-full p-0.5 transition-colors cursor-pointer border-0"
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </span>
                                    );
                                })
                            )}
                        </div>

                        {/* Dropdown menu shown on Pen icon click */}
                        {showBccDropdown && (
                            <div className="pt-1">
                                <select
                                    className="w-full h-10 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        if (val) toggleRecipient(val, 'BCC');
                                        e.target.value = '0';
                                    }}
                                >
                                    <option value={0}>+ Select User to add/remove as BCC...</option>
                                    {usersList.map((u: ApiUser) => (
                                        <option key={u.id} value={u.id}>
                                            {bccRecipients.includes(u.id) ? '✓ ' : ''}{getUserLabel(u)} {bccRecipients.includes(u.id) ? '(Selected - Click to Remove)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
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
                                    <span>Condition Field *</span>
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
                            'Save Notification Rule'
                        )}
                    </Button>
                </div>
            </form>
        </motion.div>
    );
}
