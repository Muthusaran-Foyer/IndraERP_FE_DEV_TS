import { useState, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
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

export default function NotificationRuleNotificationCreatePage() {
    const navigate = useNavigate();
    const { primaryColor } = useStore();
    const queryClient = useQueryClient();

    const [loading, setLoading] = useState(false);
    const [isLoadingDropdowns, setIsLoadingDropdowns] = useState(true);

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

    // Condition Mode: 'unconditional' | 'conditional'
    const [conditionMode, setConditionMode] = useState<'unconditional' | 'conditional'>('unconditional');

    // Multi-recipient selections
    const [toRecipients, setToRecipients] = useState<number[]>([]);
    const [ccRecipients, setCcRecipients] = useState<number[]>([]);
    const [bccRecipients, setBccRecipients] = useState<number[]>([]);
    const [replaceExisting, setReplaceExisting] = useState(false);

    const redirectPath = '/admin/notifications/notification-rule';

    useEffect(() => {
        const fetchDropdowns = async () => {
            setIsLoadingDropdowns(true);
            try {
                const [workflowsRes, usersRes] = await Promise.all([
                    workflowService.getWorkflows(1, '', 1000),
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
                const fieldsRes = await workflowService.getWorkflowFields(eventId);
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
            // 1. Create Recipient Bulk
            await workflowService.createRecipient({
                workflow: Number(formState.workflow),
                to_recipients: toRecipients,
                cc_recipients: ccRecipients,
                bcc_recipients: bccRecipients,
                step_number: 1,
                is_active: true,
                replace_existing: replaceExisting,
            });

            // 2. Create Condition if conditional mode is active
            if (conditionMode === 'conditional') {
                await workflowService.createCondition({
                    field_name: formState.field_name,
                    operator: formState.operator,
                    value: formState.value,
                    logical_operator: formState.logical_operator,
                    display_order: Number(formState.display_order),
                    workflow: Number(formState.workflow),
                });
            }

            queryClient.invalidateQueries({ queryKey: ['notificationRecipientsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['notificationConditionsPaginated'] });
            queryClient.invalidateQueries({ queryKey: ['workflowsAllList'] });
            queryClient.invalidateQueries({ queryKey: ['notificationWorkflowsPaginated'] });

            toast.success('Notification Rule created successfully!');
            navigate(redirectPath);
        } catch (err: any) {
            console.error('Failed to create notification rule:', err);
            toast.error(err.message || 'Failed to create notification rule');
        } finally {
            setLoading(false);
        }
    };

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
                    <BreadcrumbPage className="dark:text-slate-300">Create Notification Rule</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Header Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex items-center justify-between">
                <div>
                    <h2 className="text-[22px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                        Create Notification Rule
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider font-semibold" style={{ color: primaryColor }}>
                        Select rule, configure multiple recipients (TO, CC, BCC), and set condition
                    </p>
                </div>
                <NavLink
                    to={redirectPath}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 uppercase tracking-wider"
                >
                    <ArrowLeft className="h-4 w-4" /> Cancel
                </NavLink>
            </div>

            {/* Main Form */}
            {isLoadingDropdowns ? (
                <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm gap-3">
                    <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
                    <p className="text-xs text-slate-500 font-medium">Loading options...</p>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Section 1: Workflow Selection */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
                        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">Rule Setup</h3>
                            <p className="text-xs text-slate-500">Select the target Rule for this configuration.</p>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Rule *</label>
                            <select
                                className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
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
                    </div>

                    {/* Section 2: Recipient Setup (Multiple Selection) */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
                        <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white">Recipient Setup</h3>
                                <p className="text-xs text-slate-500">Select multiple target recipients across TO, CC, and BCC.</p>
                            </div>
                            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                    checked={replaceExisting}
                                    onChange={(e) => setReplaceExisting(e.target.checked)}
                                />
                                Replace Existing Recipients
                            </label>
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

                    {/* Section 3: Condition Details */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
                        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">Condition Setup</h3>
                            <p className="text-xs text-slate-500">Configure rules that fields must match to trigger notifications.</p>
                        </div>

                        <div className="space-y-1.5 pb-2">
                            <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-2">Condition Mode</label>
                            <div className="flex gap-6">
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
                        </div>

                        {conditionMode === 'conditional' && (
                            <>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
                                            <span>Condition Field *</span>
                                            {isLoadingFields && <Loader2 className="h-3 w-3 animate-spin text-slate-400" />}
                                        </label>
                                        {fieldsList.length > 0 ? (
                                            <select
                                                className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
                                                value={formState.field_name}
                                                onChange={(e) => setFormState(prev => ({ ...prev, field_name: e.target.value }))}
                                                required
                                            >
                                                {fieldsList.map((f: any, idx: number) => {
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
                                                value={formState.field_name}
                                                onChange={(e) => setFormState(prev => ({ ...prev, field_name: e.target.value }))}
                                                className="bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 rounded-lg text-sm text-slate-855 dark:text-slate-100"
                                                required
                                            />
                                        )}
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Operator *</label>
                                        <select
                                            className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
                                            value={formState.operator}
                                            onChange={(e) => setFormState(prev => ({ ...prev, operator: e.target.value }))}
                                            required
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
                                        <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Value *</label>
                                        <Input
                                            placeholder="e.g. 10000"
                                            value={formState.value}
                                            onChange={(e) => setFormState(prev => ({ ...prev, value: e.target.value }))}
                                            className="bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 rounded-lg text-sm text-slate-855 dark:text-slate-100"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Logical Operator</label>
                                        <select
                                            className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-800/50 border-0 rounded-lg text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-200"
                                            value={formState.logical_operator}
                                            onChange={(e) => setFormState(prev => ({ ...prev, logical_operator: e.target.value }))}
                                        >
                                            <option value="AND">AND</option>
                                            <option value="OR">OR</option>
                                        </select>
                                    </div>
                                </div>
                            </>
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
                                    <Loader2 className="h-4 w-4 animate-spin" /> Creating Rule...
                                </>
                            ) : (
                                'Create Notification Rule'
                            )}
                        </Button>
                    </div>
                </form>
            )}
        </motion.div>
    );
}
