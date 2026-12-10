import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Check, ArrowLeft, ArrowRight, Loader2, Save, ChevronDown, Search, UserCheck, X, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { workflowService } from '@/services/admin/workflowService';
import { userService } from '@/services/admin/userService';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HtmlTemplatePreview } from '@/components/admin/HtmlTemplatePreview';

interface WorkflowCreatePageProps {
    defaultWorkflowType?: 'NOTIFICATION' | 'APPROVAL';
}

export default function WorkflowCreatePage({ defaultWorkflowType }: WorkflowCreatePageProps) {
    const navigate = useNavigate();
    const { id } = useParams<{ id: string }>();
    const isEdit = !!id;
    const { primaryColor } = useStore();

    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);

    // Lists for dropdowns
    const [events, setEvents] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [templates, setTemplates] = useState<any[]>([]);
    const [isLoadingDropdowns, setIsLoadingDropdowns] = useState(true);
    const [eventSearch, setEventSearch] = useState('');
    const [debouncedEventSearch, setDebouncedEventSearch] = useState('');
    const [isSearchingEvents, setIsSearchingEvents] = useState(false);

    // Rule Setup State
    const [workflowForm, setWorkflowForm] = useState({
        workflow_name: '',
        workflow_type: defaultWorkflowType || 'APPROVAL',
        is_active: true,
        priority: 1,
        stop_after_match: false,
        event: '',
    });

    const isApproval = String(workflowForm.workflow_type || defaultWorkflowType || 'APPROVAL').toUpperCase() === 'APPROVAL';

    // APPROVAL Specific State
    const [numLevels, setNumLevels] = useState<number>(1);
    const [approverLevels, setApproverLevels] = useState<string[]>(['']);
    const [approvalRecipientType, setApprovalRecipientType] = useState<string>('TO');

    // NOTIFICATION Specific State
    const [recipientInput, setRecipientInput] = useState({
        recipient_type: 'TO',
        step_number: 1,
        user_ids: [] as string[],
    });
    const [userSearch, setUserSearch] = useState('');

    // Condition Form State
    const [conditionForm, setConditionForm] = useState({
        is_conditional: 'unconditional', // 'conditional' | 'unconditional'
        field_name: '',
        operator: '=',
        value: '',
        logical_operator: 'None',
        display_order: 1,
    });
    const [conditionId, setConditionId] = useState<number | string | null>(null);

    // Template Form State (For Notification Flow)
    const [templateForm, setTemplateForm] = useState({
        template_id: '',
        subject: '',
        body: '',
    });
    const [templatePreviewMode, setTemplatePreviewMode] = useState<'desktop' | 'mobile'>('desktop');
    const [templateTab, setTemplateTab] = useState<'preview' | 'code' | 'variables'>('preview');
    const [isCopiedTemplate, setIsCopiedTemplate] = useState(false);

    const [fields, setFields] = useState<any[]>([]);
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

    // Cache for event workflow fields to avoid redundant API requests
    const fieldsCacheRef = useRef<Map<string, any[]>>(new Map());
    const hasFetchedDropdownsRef = useRef(false);
    const loadedWorkflowIdRef = useRef<string | null>(null);
    const isFirstSearchRef = useRef(true);

    // Fetch initial dropdown data on mount
    const fetchDropdownData = async () => {
        setIsLoadingDropdowns(true);
        try {
            const [eventRes, dropdownUsersRes, templateRes] = await Promise.all([
                workflowService.getEvents().catch(() => []),
                dropdownService.getSalesPersons().catch(() => []),
                !id ? workflowService.getTemplates().catch(() => []) : Promise.resolve([]),
            ]);

            const fetchedEvents = eventRes || [];
            setEvents(fetchedEvents);

            let loadedUsers: any[] = [];
            if (Array.isArray(dropdownUsersRes) && dropdownUsersRes.length > 0) {
                loadedUsers = dropdownUsersRes;
            } else {
                const addRes = await apiClient.get<any>('/api/auth/user/additional/?page_size=100').catch(() => null);
                const addList = addRes?.results || addRes?.data || (Array.isArray(addRes) ? addRes : []);
                if (Array.isArray(addList) && addList.length > 0) {
                    loadedUsers = addList;
                }
            }

            setUsers((prevUsers) => {
                const userMap = new Map<string, any>();
                prevUsers.forEach((u) => {
                    if (u && u.id !== undefined && u.id !== null) {
                        userMap.set(String(u.id), u);
                    }
                });
                loadedUsers.forEach((u: any) => {
                    if (u && u.id !== undefined && u.id !== null) {
                        const existing = userMap.get(String(u.id));
                        userMap.set(String(u.id), {
                            ...existing,
                            ...u,
                            display_name: u.display_name || u.first_name || u.username || existing?.display_name,
                            username: u.username || u.display_name || existing?.username,
                            email: u.email || existing?.email || '',
                        });
                    }
                });
                return Array.from(userMap.values());
            });

            if (Array.isArray(templateRes) && templateRes.length > 0) {
                setTemplates((prevTemplates) => {
                    const tmplMap = new Map<string, any>();
                    prevTemplates.forEach((t) => tmplMap.set(String(t.id), t));
                    templateRes.forEach((t) => tmplMap.set(String(t.id), t));
                    return Array.from(tmplMap.values());
                });
            }
        } catch (error) {
            console.error('Failed to load dropdown data:', error);
            toast.error('Failed to load active options');
        } finally {
            setIsLoadingDropdowns(false);
        }
    };

    useEffect(() => {
        if (hasFetchedDropdownsRef.current) return;
        hasFetchedDropdownsRef.current = true;
        fetchDropdownData();
    }, []);

    // Autofill data when in Edit mode
    useEffect(() => {
        if (!id) return;
        if (loadedWorkflowIdRef.current === String(id)) return;
        loadedWorkflowIdRef.current = String(id);

        const loadWorkflowDetails = async () => {
            setIsLoadingDropdowns(true);
            try {
                const res = await workflowService.getWorkflow(id);
                let w = res;
                if (Array.isArray(res)) {
                    w = res.find((item: any) => String(item.id) === String(id)) || res[0];
                } else if (res?.results && Array.isArray(res.results)) {
                    w = res.results.find((item: any) => String(item.id) === String(id)) || res.results[0];
                } else if (res?.data) {
                    w = Array.isArray(res.data) ? res.data.find((item: any) => String(item.id) === String(id)) || res.data[0] : res.data;
                }

                if (w) {
                    const eventObj = typeof w.event === 'object' && w.event !== null ? w.event : null;
                    const eventId = eventObj ? eventObj.id : w.event;

                    // Immediately ensure the workflow's trigger event is registered in events list
                    if (eventObj) {
                        setEvents((prev) => {
                            if (!prev.some((ev) => String(ev.id) === String(eventObj.id))) {
                                return [eventObj, ...prev];
                            }
                            return prev;
                        });
                    } else if (eventId) {
                        workflowService.getNotificationEvent(eventId).catch(() => null).then((evRes) => {
                            const evData = evRes?.data || evRes;
                            if (evData && evData.id) {
                                setEvents((prev) => {
                                    if (!prev.some((ev) => String(ev.id) === String(evData.id))) {
                                        return [evData, ...prev];
                                    }
                                    return prev;
                                });
                            }
                        });
                    }

                    setWorkflowForm((prev) => ({
                        ...prev,
                        workflow_name: w.workflow_name || '',
                        workflow_type: w.workflow_type || defaultWorkflowType || 'APPROVAL',
                        is_active: w.is_active !== false,
                        priority: Number(w.priority ?? 10),
                        stop_after_match: Boolean(w.stop_after_match),
                        event: String(eventId || ''),
                    }));

                    // Load recipients
                    const rawRecs = await workflowService.getWorkflowRecipients(id).catch(() => []);
                    const recList = (Array.isArray(rawRecs) && rawRecs.length > 0)
                        ? rawRecs
                        : (w.recipients || w.approvers || w.notification_recipients || []);

                    const validRecs = Array.isArray(recList)
                        ? recList.filter((r: any) => r && (r.user !== undefined && r.user !== null || r.user_id !== undefined && r.user_id !== null))
                        : [];

                    if (validRecs.length > 0) {
                        const sorted = [...validRecs].sort((a: any, b: any) => (a.step_number || 1) - (b.step_number || 1));

                        // Extract all recipient user IDs
                        const recipientUserIds = sorted.map((r: any) => {
                            const u = typeof r.user === 'object' && r.user !== null ? r.user.id : (r.user ?? r.user_id);
                            return String(u || '');
                        }).filter(Boolean);

                        // Immediately register any users already present as objects in validRecs (depth=1 from backend)
                        setUsers((prevUsers) => {
                            const userMap = new Map<string, any>();
                            prevUsers.forEach((u) => userMap.set(String(u.id), u));
                            sorted.forEach((r: any) => {
                                if (typeof r.user === 'object' && r.user !== null && r.user.id) {
                                    userMap.set(String(r.user.id), {
                                        ...userMap.get(String(r.user.id)),
                                        ...r.user,
                                        display_name: r.user.display_name || r.user.first_name || r.user.username,
                                        username: r.user.username || r.user.display_name,
                                        email: r.user.email || '',
                                    });
                                }
                            });
                            return Array.from(userMap.values());
                        });

                        // Only fetch individual users if their object details were missing
                        const missingIds = recipientUserIds.filter((uid) => {
                            const found = sorted.find((r: any) => {
                                const u = typeof r.user === 'object' && r.user !== null ? r.user.id : (r.user ?? r.user_id);
                                return String(u) === String(uid);
                            });
                            return !(found && typeof found.user === 'object' && found.user !== null && (found.user.username || found.user.display_name));
                        });

                        if (missingIds.length > 0) {
                            try {
                                const fetchedMissing = await Promise.all(
                                    missingIds.map(uid => userService.getUserById(uid).catch(() => null))
                                );
                                setUsers((prevUsers) => {
                                    const userMap = new Map<string, any>();
                                    prevUsers.forEach((u) => userMap.set(String(u.id), u));
                                    fetchedMissing.forEach((u, idx) => {
                                        const uid = missingIds[idx];
                                        if (u && u.id) {
                                            userMap.set(String(u.id), {
                                                ...userMap.get(String(u.id)),
                                                ...u,
                                                display_name: u.display_name || u.first_name || u.username,
                                                username: u.username || u.display_name,
                                                email: u.email || '',
                                            });
                                        } else {
                                            if (!userMap.has(uid)) {
                                                userMap.set(uid, {
                                                    id: Number(uid) || uid,
                                                    username: `User #${uid}`,
                                                    display_name: `User #${uid}`,
                                                    email: '',
                                                });
                                            }
                                        }
                                    });
                                    return Array.from(userMap.values());
                                });
                            } catch {
                                // ignore
                            }
                        }

                        if (isApproval) {
                            // Extract distinct steps map: step_number -> user_id
                            const levelMap = new Map<number, string>();
                            let maxStep = 1;
                            sorted.forEach((r: any) => {
                                const stepNum = Number(r.step_number || 1);
                                if (stepNum > maxStep) maxStep = stepNum;
                                const u = typeof r.user === 'object' && r.user !== null ? r.user.id : (r.user ?? r.user_id);
                                if (u && !levelMap.has(stepNum)) {
                                    levelMap.set(stepNum, String(u));
                                }
                            });

                            const userArr: string[] = [];
                            for (let lvl = 1; lvl <= maxStep; lvl++) {
                                userArr.push(levelMap.get(lvl) || '');
                            }

                            setNumLevels(maxStep);
                            setApproverLevels(userArr);
                            if (sorted[0]?.recipient_type) {
                                setApprovalRecipientType(sorted[0].recipient_type);
                            }
                        } else {
                            setRecipientInput({
                                recipient_type: sorted[0]?.recipient_type || 'TO',
                                step_number: sorted[0]?.step_number || 1,
                                user_ids: Array.from(new Set(recipientUserIds)),
                            });
                        }
                    }

                    // Load conditions directly for this workflow
                    const conds = await workflowService.getWorkflowConditions(id).catch(() => []);
                    const cond = Array.isArray(conds) && conds.length > 0
                        ? conds.find((c: any) => Number(c.workflow) === Number(id) || (typeof c.workflow === 'object' && Number(c.workflow?.id) === Number(id))) || conds[0]
                        : null;

                    if (cond) {
                        setConditionForm({
                            is_conditional: 'conditional',
                            field_name: cond.field_name || '',
                            operator: cond.operator || '=',
                            value: cond.value || '',
                            logical_operator: cond.logical_operator || 'None',
                            display_order: cond.display_order || 1,
                        });
                        setConditionId(cond.id);
                    } else {
                        setConditionForm(prev => ({ ...prev, is_conditional: 'unconditional' }));
                        setConditionId(null);
                    }

                    // Load template directly for this notification rule
                    if (!isApproval) {
                        let matchingTmpl = await workflowService.getWorkflowTemplate(id).catch(() => null);

                        if (!matchingTmpl && (w.template || w.notification_template)) {
                            const wt = w.template || w.notification_template;
                            matchingTmpl = typeof wt === 'object' ? wt : null;
                        }

                        if (matchingTmpl) {
                            setTemplates(prev => {
                                if (!prev.some(t => String(t.id) === String(matchingTmpl.id))) {
                                    return [...prev, matchingTmpl];
                                }
                                return prev;
                            });
                            setTemplateForm({
                                template_id: String(matchingTmpl.id || matchingTmpl.template || ''),
                                subject: matchingTmpl.subject || '',
                                body: matchingTmpl.template_file || matchingTmpl.body || '',
                            });
                        }
                    }
                }
            } catch (err) {
                console.error('Failed to load workflow details for edit mode:', err);
                toast.error('Failed to load rule details');
            } finally {
                setIsLoadingDropdowns(false);
            }
        };
        loadWorkflowDetails();
    }, [id]);

    // Debounce eventSearch changes
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedEventSearch(eventSearch);
        }, 400);
        return () => clearTimeout(handler);
    }, [eventSearch]);

    // Handle Event backend searching
    useEffect(() => {
        if (isFirstSearchRef.current) {
            isFirstSearchRef.current = false;
            return;
        }
        if (isLoadingDropdowns) return;

        const performSearch = async () => {
            setIsSearchingEvents(true);
            try {
                let res;
                if (debouncedEventSearch.trim() !== '') {
                    res = await workflowService.searchEvents(debouncedEventSearch);
                } else {
                    res = await workflowService.getEvents();
                }
                setEvents(res || []);
            } catch (error) {
                console.error('Failed to search events:', error);
            } finally {
                setIsSearchingEvents(false);
            }
        };

        performSearch();
    }, [debouncedEventSearch]);

    // Load fields dynamically as soon as a Trigger Event is selected (with in-memory cache)
    useEffect(() => {
        const loadFields = async () => {
            const selectedEventId = workflowForm.event;
            if (!selectedEventId) {
                setFields([]);
                return;
            }

            const cached = fieldsCacheRef.current.get(String(selectedEventId));
            if (cached) {
                setFields(cached);
                return;
            }

            setIsLoadingFields(true);
            try {
                const res = await workflowService.getWorkflowFields(selectedEventId);
                const fieldList = res || [];
                fieldsCacheRef.current.set(String(selectedEventId), fieldList);
                setFields(fieldList);
            } catch (error) {
                console.error('Failed to load workflow fields:', error);
            } finally {
                setIsLoadingFields(false);
            }
        };
        loadFields();
    }, [workflowForm.event]);

    // Dynamically fetch templates for the selected Trigger Event using the event-templates API
    useEffect(() => {
        const loadEventTemplates = async () => {
            const selectedEventId = workflowForm.event;
            if (!selectedEventId || isApproval) return;

            try {
                const eventTemplates = await workflowService.getTemplatesByEvent(selectedEventId);
                if (Array.isArray(eventTemplates) && eventTemplates.length > 0) {
                    const normalized = eventTemplates.map((t: any) => ({
                        ...t,
                        template_name: t.template_name || t.subject || `${t.event_name || 'Event'} Template #${t.id}`,
                        body: t.template_file || t.body || '',
                        template_file: t.template_file || t.body || '',
                        event_id: t.event_id || t.event,
                        event: t.event_id || t.event,
                    }));

                    setTemplates((prev) => {
                        const map = new Map<string, any>();
                        prev.forEach((t) => map.set(String(t.id), t));
                        normalized.forEach((t) => map.set(String(t.id), t));
                        return Array.from(map.values());
                    });

                    // Auto-select and auto-populate if there is an event template available
                    setTemplateForm((prev) => {
                        const alreadySelected = normalized.find((t) => String(t.id) === String(prev.template_id));
                        const chosen = alreadySelected || normalized[0];
                        if (chosen) {
                            return {
                                ...prev,
                                template_id: String(chosen.id),
                                subject: chosen.subject || '',
                                body: chosen.template_file || chosen.body || '',
                            };
                        }
                        return prev;
                    });
                } else if (Array.isArray(eventTemplates) && eventTemplates.length === 0) {
                    setTemplateForm((prev) => ({
                        ...prev,
                        template_id: '',
                        subject: '',
                        body: '',
                    }));
                }
            } catch (error) {
                console.error('Failed to fetch event-specific templates:', error);
            }
        };

        if (workflowForm.event) {
            loadEventTemplates();
        }
    }, [workflowForm.event, isApproval]);

    // Stepper steps configuration (Used for Create mode)
    const steps = isApproval
        ? [
            { number: 1, label: 'Rule Setup' },
            { number: 2, label: 'Approval Sequence' },
            { number: 3, label: 'Conditions Setup' },
        ]
        : [
            { number: 1, label: 'Rule Setup' },
            { number: 2, label: 'Recipient Setup' },
            { number: 3, label: 'Conditions Setup' },
            { number: 4, label: 'Templates Setup' },
        ];

    // Step navigation handlers for Create mode
    const handleStep1Submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!workflowForm.workflow_name.trim()) {
            toast.error('Workflow Name is required');
            return;
        }
        if (!workflowForm.event) {
            toast.error('Trigger Event is required');
            return;
        }
        setCurrentStep(2);
    };

    const handleStep2Submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isApproval) {
            for (let i = 0; i < numLevels; i++) {
                if (!approverLevels[i]) {
                    toast.error(`Please select an approver user for Level ${i + 1}`);
                    return;
                }
            }
        } else {
            if (recipientInput.user_ids.length === 0) {
                toast.error('Please assign at least one recipient user');
                return;
            }
        }
        setCurrentStep(3);
    };

    const handleStep3Submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (conditionForm.is_conditional === 'conditional') {
            if (!conditionForm.field_name.trim() || !conditionForm.value.trim()) {
                toast.error('Field Name and Value are required for conditions');
                return;
            }
        }
        if (isApproval) {
            handleFinalSubmit(e);
        } else {
            setCurrentStep(4);
        }
    };

    // Final Submit: Creates or Updates Workflow, Recipients, Conditions (and Template for Notification)
    const handleFinalSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!workflowForm.workflow_name.trim()) {
            toast.error('Workflow Name is required');
            return;
        }
        if (!workflowForm.event) {
            toast.error('Trigger Event is required');
            return;
        }

        const recipientsList: any[] = [];
        if (isApproval) {
            for (let i = 0; i < numLevels; i++) {
                const userId = approverLevels[i];
                if (!userId) {
                    toast.error(`Please select an approver user for Level ${i + 1}`);
                    return;
                }
                recipientsList.push({
                    user: Number(userId),
                    recipient_type: approvalRecipientType || 'TO',
                    step_number: i + 1,
                    is_active: true,
                });
            }
        } else {
            if (recipientInput.user_ids.length === 0) {
                toast.error('Please assign at least one recipient user');
                return;
            }
            recipientInput.user_ids.forEach((uid, idx) => {
                recipientsList.push({
                    user: Number(uid),
                    recipient_type: recipientInput.recipient_type || 'TO',
                    step_number: recipientInput.step_number || (idx + 1),
                    is_active: true,
                });
            });
        }

        if (conditionForm.is_conditional === 'conditional') {
            if (!conditionForm.field_name.trim() || !conditionForm.value.trim()) {
                toast.error('Field Name and Value are required for conditions');
                return;
            }
        }

        if (!isApproval) {
            if (!templateForm.template_id || String(templateForm.template_id).trim() === '' || templateForm.template_id === '0') {
                toast.error('Notification Template is mandatory. Please select a template.');
                return;
            }
        }

        setLoading(true);
        try {
            const workflowPayload = {
                workflow_name: workflowForm.workflow_name,
                workflow_type: workflowForm.workflow_type,
                is_active: workflowForm.is_active,
                priority: isApproval ? 1 : Number(workflowForm.priority || 1),
                stop_after_match: workflowForm.stop_after_match,
                event: Number(workflowForm.event || events[0]?.id || 1),
                recipients: recipientsList,
                notification_recipients: recipientsList,
                approvers: recipientsList,
            };

            let targetWorkflowId: number | string;

            const recipientCountInfo = recipientsList.length > 1 ? ` (${recipientsList.length} users assigned)` : '';

            if (isEdit && id) {
                await workflowService.updateWorkflow(id, workflowPayload);
                targetWorkflowId = id;
                toast.success(`${isApproval ? 'Approval' : 'Notification'} rule updated successfully${recipientCountInfo}!`);
            } else {
                const workflowRes = await workflowService.createWorkflow(workflowPayload);
                const newWorkflowId = workflowRes?.data?.id || workflowRes?.id;
                if (!newWorkflowId) {
                    throw new Error('Failed to retrieve created Workflow ID');
                }
                targetWorkflowId = newWorkflowId;
                toast.success(`${isApproval ? 'Approval' : 'Notification'} rule created successfully${recipientCountInfo}!`);
            }

            if (!isApproval && recipientInput.user_ids.length > 0) {
                // Use single bulk recipient endpoint with replace_existing to eliminate N+1 HTTP roundtrips
                await workflowService.createRecipient({
                    workflow: Number(targetWorkflowId),
                    to_recipients: recipientInput.user_ids.map(Number),
                    step_number: Number(recipientInput.step_number || 1),
                    replace_existing: isEdit,
                }).catch(() => { });
            } else if (recipientsList.length > 0) {
                // Delete previous recipients if editing to prevent duplicates
                if (isEdit && targetWorkflowId) {
                    const existingRecs = await workflowService.getWorkflowRecipients(targetWorkflowId).catch(() => []);
                    if (Array.isArray(existingRecs) && existingRecs.length > 0) {
                        await Promise.all(
                            existingRecs.map((r: any) => {
                                if (r && r.id) {
                                    return workflowService.deleteNotificationRecipient(r.id).catch(() => null);
                                }
                                return null;
                            })
                        );
                    }
                }

                await workflowService.createRecipient({
                    workflow: Number(targetWorkflowId),
                    recipients: recipientsList,
                }).catch(() => { });
            }

            // Post or Update condition to api/notification-condition
            if (conditionForm.is_conditional === 'conditional') {
                const conditionPayload = {
                    field_name: conditionForm.field_name,
                    operator: conditionForm.operator,
                    value: conditionForm.value,
                    logical_operator: conditionForm.logical_operator,
                    display_order: Number(conditionForm.display_order || 1),
                    workflow: Number(targetWorkflowId),
                };

                if (isEdit && conditionId) {
                    await workflowService.updateNotificationCondition(conditionId, conditionPayload).catch(() => {
                        return workflowService.createCondition(conditionPayload).catch(() => { });
                    });
                } else {
                    await workflowService.createCondition(conditionPayload).catch(() => { });
                }
            } else if (isEdit && conditionId) {
                await workflowService.deleteNotificationCondition(conditionId).catch(() => { });
            }

            if (!isApproval && templateForm.template_id) {
                const subject = templateForm.subject || selectedTemplate?.subject || '';
                const template_file = templateForm.body || selectedTemplate?.template_file || '';
                await workflowService.createTemplate({
                    workflow: Number(targetWorkflowId),
                    template: Number(templateForm.template_id),
                    subject,
                    template_file,
                }).catch((err) => {
                    console.warn('Template linking notice:', err);
                });
            }

            const targetPath = isApproval
                ? '/admin/approval-rule'
                : '/admin/notification-rule';
            navigate(targetPath);
        } catch (err: any) {
            toast.error(err.message || 'Failed to complete workflow setup');
        } finally {
            setLoading(false);
        }
    };

    const usersByIdMap = useMemo(() => {
        const map = new Map<string, any>();
        users.forEach((u) => {
            if (u && u.id !== undefined && u.id !== null) {
                map.set(String(u.id), u);
            }
        });
        return map;
    }, [users]);

    const selectedUserSet = useMemo(() => {
        return new Set(recipientInput.user_ids.map(String));
    }, [recipientInput.user_ids]);

    const toggleUserRecipient = useCallback((id: string) => {
        setRecipientInput((prev) => {
            const strId = String(id);
            const exists = prev.user_ids.includes(strId);
            return {
                ...prev,
                user_ids: exists
                    ? prev.user_ids.filter((u) => u !== strId)
                    : [...prev.user_ids, strId],
            };
        });
    }, []);

    const filteredUsers = useMemo(() => {
        const query = userSearch.toLowerCase().trim();
        const filtered = users.filter((u) => {
            if (!query) return true;
            const name = (u.display_name || u.username || '').toLowerCase();
            const email = (u.email || '').toLowerCase();
            const code = (u.user_code || '').toLowerCase();
            const designation = (u.designation || '').toLowerCase();
            const idStr = String(u.id || '');
            return name.includes(query) || email.includes(query) || code.includes(query) || designation.includes(query) || idStr.includes(query);
        });

        return [...filtered].sort((a, b) => {
            const aSelected = recipientInput.user_ids.includes(String(a.id));
            const bSelected = recipientInput.user_ids.includes(String(b.id));
            if (aSelected && !bSelected) return -1;
            if (!aSelected && bSelected) return 1;
            const aName = (a.display_name || a.username || '').toLowerCase();
            const bName = (b.display_name || b.username || '').toLowerCase();
            return aName.localeCompare(bName);
        });
    }, [users, userSearch, recipientInput.user_ids]);

    const selectedTemplate = useMemo(() => {
        return templates.find((t) => String(t.id) === String(templateForm.template_id));
    }, [templates, templateForm.template_id]);

    const templateDisplayLabel = useMemo(() => {
        if (selectedTemplate) {
            return selectedTemplate.subject || selectedTemplate.template_name || `Template #${selectedTemplate.id}`;
        }
        if (templateForm.subject) {
            return templateForm.subject;
        }
        if (templateForm.template_id) {
            return `Template #${templateForm.template_id}`;
        }
        return undefined;
    }, [selectedTemplate, templateForm.subject, templateForm.template_id]);

    const triggerEventName = useMemo(() => {
        if (!workflowForm.event) return 'Select trigger event';
        const found = events.find(ev => String(ev.id) === String(workflowForm.event));
        return found?.event_name || `Event #${workflowForm.event}`;
    }, [events, workflowForm.event]);

    const workflowListPath = isApproval
        ? '/admin/approval-rule'
        : '/admin/notification-rule';

    const workflowTypeLabel = isApproval
        ? 'Approval Rule'
        : 'Notification Rule';

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-[1000px] mx-auto p-2 pb-32 sm:pb-40 space-y-6 text-left"
        >
            {/* Breadcrumb Navigation */}
            <Breadcrumb>
                <BreadcrumbList className="dark:text-slate-400">
                    <BreadcrumbItem>
                        <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                        <BreadcrumbLink render={<NavLink to={isApproval ? "/admin/approval-rule" : "/admin/notification-rule"}>
                            {isApproval ? 'Approvals' : 'Notifications'}
                        </NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                        <BreadcrumbLink render={<NavLink to={workflowListPath}>{workflowTypeLabel}</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">
                        {isEdit ? `Edit ${workflowTypeLabel} Details` : `Create ${workflowTypeLabel}`}
                    </BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Top Page Header */}
            <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => navigate(workflowListPath)}
                    className="h-10 w-10 rounded-full border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                >
                    <ArrowLeft className="h-4 w-4 text-slate-700 dark:text-slate-300" />
                </Button>
                <div>
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                        {isEdit ? `Edit ${workflowTypeLabel} Details` : `Create ${workflowTypeLabel}`}
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                        {isEdit
                            ? (isApproval ? 'Update all approval rule parameters, approver sequence, and conditions in one page.' : 'Update all rule parameters, recipients, and conditions in one page.')
                            : (isApproval ? 'Define new approval rule parameters, approval sequence, and triggers step by step.' : 'Define new workflow rule parameters, recipients, and triggers step by step.')}
                    </p>
                </div>
            </div>

            {/* Stepper Progress Bar (ONLY shown when Creating, hidden when Editing) */}
            {!isEdit && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
                    <div className="relative flex justify-between items-center w-full max-w-lg mx-auto">
                        <div className="absolute left-[18px] right-[18px] top-[18px] -translate-y-1/2 h-0.5 bg-slate-200 dark:bg-slate-800 z-0" />
                        <div
                            className="absolute left-[18px] top-[18px] -translate-y-1/2 h-0.5 transition-all duration-300 z-0"
                            style={{
                                backgroundColor: primaryColor,
                                width: `calc(${((currentStep - 1) / (steps.length - 1))} * (100% - 36px))`
                            }}
                        />

                        {steps.map((step) => {
                            const isCompleted = currentStep > step.number;
                            const isActive = currentStep === step.number;

                            return (
                                <div key={step.number} className="relative z-10 flex flex-col items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={step.number > currentStep && !isCompleted}
                                        onClick={() => setCurrentStep(step.number)}
                                        className={cn(
                                            "h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold transition-all border-2",
                                            isCompleted
                                                ? "bg-emerald-500 border-emerald-500 text-white"
                                                : isActive
                                                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                                    : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                                        )}
                                        style={isActive ? { borderColor: primaryColor } : undefined}
                                    >
                                        {isCompleted ? <Check className="h-4 w-4" /> : step.number}
                                    </button>
                                    <span
                                        className={cn(
                                            "text-[10px] font-bold tracking-tight uppercase whitespace-nowrap",
                                            isActive
                                                ? "text-slate-900 dark:text-white"
                                                : isCompleted
                                                    ? "text-emerald-500"
                                                    : "text-slate-400 dark:text-slate-500"
                                        )}
                                    >
                                        {step.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Main Form Container */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 md:p-8 shadow-xs min-h-[300px]">
                {isLoadingDropdowns ? (
                    <div className="flex flex-col items-center justify-center py-16 gap-3">
                        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
                        <p className="text-xs text-slate-500">Loading configurations...</p>
                    </div>
                ) : isEdit ? (
                    /* ======================================================== */
                    /* EDIT MODE: Single Page Layout (All Sections in 1 Page)   */
                    /* ======================================================== */
                    <form onSubmit={handleFinalSubmit} className="space-y-8">

                        {/* SECTION 1: RULE INFORMATION */}
                        <div className="space-y-4">
                            <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                                <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 tracking-wider uppercase">
                                    RULE INFORMATION
                                </h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                        WORKFLOW NAME <span className="text-red-500">*</span>
                                    </label>
                                    <Input
                                        placeholder="e.g. Publish Exam Result, Fee Refund Approval"
                                        value={workflowForm.workflow_name}
                                        onChange={(e) => setWorkflowForm(prev => ({ ...prev, workflow_name: e.target.value }))}
                                        className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                        TRIGGER EVENT <span className="text-red-500">*</span>
                                    </label>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger
                                            render={
                                                <Button
                                                    variant="outline"
                                                    type="button"
                                                    className="w-full justify-between bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium px-4 py-2.5 h-11 flex items-center"
                                                />
                                            }
                                        >
                                            <span className="truncate">
                                                {triggerEventName}
                                            </span>
                                            <ChevronDown className="h-4 w-4 opacity-50 shrink-0 ml-2" />
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent className="w-[300px] md:w-[450px] p-0 overflow-hidden flex flex-col bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-xl" align="start">
                                            <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/10">
                                                <div className="relative">
                                                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                                                    <input
                                                        type="text"
                                                        placeholder="Search events by name..."
                                                        value={eventSearch}
                                                        onChange={(e) => setEventSearch(e.target.value)}
                                                        onKeyDown={(e) => e.stopPropagation()}
                                                        className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700 rounded-md text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400/80"
                                                    />
                                                </div>
                                            </div>

                                            <ScrollArea className="max-h-[220px] overflow-y-auto p-1">
                                                {isSearchingEvents ? (
                                                    <div className="flex items-center justify-center py-6 text-xs text-slate-400 gap-1.5">
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        Searching...
                                                    </div>
                                                ) : events.length === 0 ? (
                                                    <div className="py-6 px-3 text-center text-xs text-slate-400">No events found</div>
                                                ) : (
                                                    events.map((ev) => {
                                                        const isSelected = String(ev.id) === workflowForm.event;
                                                        return (
                                                            <DropdownMenuItem
                                                                key={ev.id}
                                                                onClick={() => setWorkflowForm(prev => ({ ...prev, event: String(ev.id) }))}
                                                                className={cn(
                                                                    "flex items-center justify-between px-2.5 py-2 text-xs rounded-md cursor-pointer transition-colors hover:bg-slate-100 dark:hover:bg-slate-900",
                                                                    isSelected && "bg-slate-50 dark:bg-slate-900 font-bold"
                                                                )}
                                                            >
                                                                <span className="truncate">{ev.event_name}</span>
                                                                {isSelected && <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 ml-2" />}
                                                            </DropdownMenuItem>
                                                        );
                                                    })
                                                )}
                                            </ScrollArea>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </div>
                        </div>

                        {/* SECTION 2: APPROVAL SEQUENCE (for Approval) OR RECIPIENT SETUP (for Notification) */}
                        {isApproval ? (
                            <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                                <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                                    <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 tracking-wider uppercase">
                                        APPROVAL SEQUENCE
                                    </h3>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                            RECIPIENT TYPE
                                        </label>
                                        <Select
                                            value={approvalRecipientType}
                                            onValueChange={(val) => setApprovalRecipientType(val || 'TO')}
                                        >
                                            <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium">
                                                <SelectValue placeholder="Select Recipient Type" />
                                            </SelectTrigger>
                                            <SelectContent className="border-slate-200 dark:border-slate-800">
                                                <SelectItem value="TO" className="text-xs font-medium">TO (Primary)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                            NUMBER OF LEVELS <span className="text-red-500">*</span>
                                        </label>
                                        <Input
                                            type="number"
                                            min={1}
                                            max={10}
                                            value={numLevels}
                                            onChange={(e) => {
                                                const val = Math.max(1, Math.min(10, Number(e.target.value) || 1));
                                                setNumLevels(val);
                                                setApproverLevels((prev) => {
                                                    const next = [...prev];
                                                    if (next.length < val) {
                                                        while (next.length < val) {
                                                            next.push('');
                                                        }
                                                    } else if (next.length > val) {
                                                        return next.slice(0, val);
                                                    }
                                                    return next;
                                                });
                                            }}
                                            className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-3 pt-2">
                                    <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                                        CONFIGURE APPROVERS SEQUENCE
                                    </label>
                                    <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                                        <div className="bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-slate-800 px-6 py-3 grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                LEVEL
                                            </span>
                                            <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider md:col-span-2">
                                                ASSIGN APPROVER USER
                                            </span>
                                        </div>

                                        <div className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
                                            {Array.from({ length: numLevels }).map((_, idx) => {
                                                const levelNum = idx + 1;
                                                const currentUserId = approverLevels[idx] || '';
                                                const selectedUser = users.find((usr) => String(usr.id) === String(currentUserId));

                                                return (
                                                    <div key={levelNum} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center pt-2 first:pt-0">
                                                        <div>
                                                            <span className="inline-block bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs px-6 py-2.5 rounded-xl text-center min-w-[120px]">
                                                                Level {levelNum}
                                                            </span>
                                                        </div>
                                                        <div className="md:col-span-2">
                                                            <Select
                                                                value={currentUserId}
                                                                onValueChange={(val) => {
                                                                    const updated = [...approverLevels];
                                                                    updated[idx] = val || '';
                                                                    setApproverLevels(updated);
                                                                }}
                                                            >
                                                                <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-blue-500/80 focus:ring-2 focus:ring-blue-500/20 rounded-xl text-xs font-medium px-4">
                                                                    {selectedUser ? (
                                                                        <div className="flex items-center gap-2 truncate">
                                                                            <span className="font-bold text-slate-900 dark:text-white text-xs">
                                                                                {selectedUser.display_name || selectedUser.username || `User #${selectedUser.id}`}
                                                                            </span>
                                                                            {selectedUser.email && (
                                                                                <span className="text-slate-400 dark:text-slate-400 font-normal text-[11px] truncate">
                                                                                    ({selectedUser.email})
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-slate-400 dark:text-slate-500 text-xs">Select Approver User</span>
                                                                    )}
                                                                </SelectTrigger>
                                                                <SelectContent className="border-slate-200 dark:border-slate-800 max-h-[250px] overflow-y-auto">
                                                                    {users.map((usr) => (
                                                                        <SelectItem key={String(usr.id)} value={String(usr.id)} className="text-xs font-medium py-2.5 px-3 cursor-pointer">
                                                                            <span className="font-bold text-slate-800 dark:text-slate-200">
                                                                                {usr.display_name || usr.username}
                                                                            </span>
                                                                            {usr.email && (
                                                                                <span className="ml-2 text-[11px] text-slate-400 font-normal">
                                                                                    ({usr.email})
                                                                                </span>
                                                                            )}
                                                                        </SelectItem>
                                                                    ))}
                                                                </SelectContent>
                                                            </Select>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                                <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                                    <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 tracking-wider uppercase">
                                        RECIPIENT SETUP
                                    </h3>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">RECIPIENT TYPE</label>
                                        <Select
                                            value={recipientInput.recipient_type}
                                            onValueChange={(val) => setRecipientInput(prev => ({ ...prev, recipient_type: val || 'TO' }))}
                                        >
                                            <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium">
                                                <SelectValue placeholder="Select Recipient Type" />
                                            </SelectTrigger>
                                            <SelectContent className="border-slate-200 dark:border-slate-800">
                                                <SelectItem value="TO" className="text-xs font-medium">TO (Primary)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">STEP ORDER</label>
                                        <Input
                                            type="number"
                                            value={recipientInput.step_number}
                                            onChange={(e) => setRecipientInput(prev => ({ ...prev, step_number: Number(e.target.value) || 1 }))}
                                            className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                            ASSIGN RECIPIENT USERS
                                        </label>
                                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                                            {recipientInput.user_ids.length} selected
                                        </span>
                                    </div>

                                    {/* Assigned Recipient Badges */}
                                    {recipientInput.user_ids.length > 0 && (
                                        <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                                <span>ASSIGNED RECIPIENTS ({recipientInput.user_ids.length})</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setRecipientInput(prev => ({ ...prev, user_ids: [] }))}
                                                    className="text-[11px] text-red-500 hover:text-red-600 dark:hover:text-red-400 font-semibold cursor-pointer"
                                                >
                                                    Clear all
                                                </button>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                {recipientInput.user_ids.map((uid) => {
                                                    const matchedUser = users.find((u) => String(u.id) === String(uid));
                                                    const label = matchedUser
                                                        ? (matchedUser.display_name || matchedUser.username || `User #${uid}`)
                                                        : `User #${uid}`;
                                                    return (
                                                        <span
                                                            key={uid}
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold shadow-2xs"
                                                        >
                                                            <UserCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                                            <span>{label}</span>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    toggleUserRecipient(String(uid));
                                                                }}
                                                                className="p-0.5 hover:bg-blue-200 dark:hover:bg-blue-800 rounded text-blue-500 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 cursor-pointer"
                                                                title="Remove user"
                                                            >
                                                                <X className="h-3 w-3" />
                                                            </button>
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    <div className="relative">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                        <Input
                                            placeholder="Search users by name, username, email or ID..."
                                            value={userSearch}
                                            onChange={(e) => setUserSearch(e.target.value)}
                                            className="pl-9 h-10 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs"
                                        />
                                    </div>

                                    {recipientInput.user_ids.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200/80 dark:border-slate-800 max-h-[85px] overflow-y-auto">
                                            {recipientInput.user_ids.map((uid) => {
                                                const u = usersByIdMap.get(String(uid));
                                                return (
                                                    <span
                                                        key={uid}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60 shadow-2xs"
                                                    >
                                                        {u ? (u.display_name || u.username) : `User #${uid}`}
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                toggleUserRecipient(String(uid));
                                                            }}
                                                            className="hover:bg-blue-200/60 dark:hover:bg-blue-800/60 rounded-full p-0.5 transition-colors cursor-pointer"
                                                        >
                                                            <X className="h-3 w-3" />
                                                        </button>
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    )}

                                    <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-2 max-h-[220px] overflow-y-auto space-y-1 bg-white dark:bg-slate-950">
                                        {filteredUsers.length === 0 ? (
                                            <div className="py-4 text-center text-xs text-slate-400">
                                                {isLoadingDropdowns ? 'Loading users...' : 'No active users found'}
                                            </div>
                                        ) : (
                                            filteredUsers.map((u) => {
                                                const isSelected = selectedUserSet.has(String(u.id));
                                                return (
                                                    <div
                                                        key={u.id}
                                                        onClick={() => toggleUserRecipient(String(u.id))}
                                                        className={cn(
                                                            "flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors text-xs select-none",
                                                            isSelected
                                                                ? "bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100 font-bold border border-blue-200/80 dark:border-blue-800/80"
                                                                : "hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300 border border-transparent"
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <div className={cn(
                                                                "h-4 w-4 rounded flex items-center justify-center shrink-0 border transition-colors",
                                                                isSelected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                                            )}>
                                                                {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                                            </div>
                                                            <div className="flex items-center gap-2 truncate">
                                                                <span className="font-semibold truncate">
                                                                    {u.display_name || u.username}
                                                                </span>
                                                                {(u.email || u.designation || u.user_code) && (
                                                                    <span className="text-[11px] text-slate-400 dark:text-slate-500 font-normal truncate">
                                                                        ({u.email || u.designation || u.user_code})
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {isSelected && (
                                                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 shrink-0">
                                                                Assigned
                                                            </span>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* SECTION 3: CONDITIONS SETUP */}
                        <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                            <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                                <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 tracking-wider uppercase">
                                    CONDITIONS SETUP
                                </h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2 col-span-1 md:col-span-2">
                                    <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-2">
                                        CONDITION MODE
                                    </label>
                                    <div className="flex gap-6">
                                        <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-800 dark:text-slate-200">
                                            <input
                                                type="radio"
                                                name="condition_mode"
                                                value="unconditional"
                                                checked={conditionForm.is_conditional === 'unconditional'}
                                                onChange={() => setConditionForm(prev => ({ ...prev, is_conditional: 'unconditional' }))}
                                                className="w-4 h-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                            />
                                            Unconditional (Always Runs)
                                        </label>

                                        <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-800 dark:text-slate-200">
                                            <input
                                                type="radio"
                                                name="condition_mode"
                                                value="conditional"
                                                checked={conditionForm.is_conditional === 'conditional'}
                                                onChange={() => setConditionForm(prev => ({ ...prev, is_conditional: 'conditional' }))}
                                                className="w-4 h-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                            />
                                            Conditional (Based on Rules)
                                        </label>
                                    </div>
                                </div>

                                {conditionForm.is_conditional === 'conditional' && (
                                    <>
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                                CONDITION FIELD <span className="text-red-500">*</span>
                                            </label>
                                            <Select
                                                value={conditionForm.field_name}
                                                onValueChange={(val) => setConditionForm(prev => ({ ...prev, field_name: val || '' }))}
                                            >
                                                <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium">
                                                    <SelectValue placeholder={isLoadingFields ? "Loading fields..." : "Select a field"}>
                                                        {(() => {
                                                            const found = fields.find(f => getFieldValue(f) === conditionForm.field_name);
                                                            return formatConditionField(found ? getFieldLabel(found) : conditionForm.field_name);
                                                        })()}
                                                    </SelectValue>
                                                </SelectTrigger>
                                                <SelectContent className="border-slate-200 dark:border-slate-800 max-h-[250px] overflow-y-auto">
                                                    {isLoadingFields ? (
                                                        <div className="flex items-center justify-center py-2 text-xs text-slate-400 gap-1.5">
                                                            <Loader2 className="h-3 w-3 animate-spin" />
                                                            Loading...
                                                        </div>
                                                    ) : fields.length === 0 ? (
                                                        <div className="py-2 px-3 text-xs text-slate-400">No fields found</div>
                                                    ) : (
                                                        fields.map((f, idx) => {
                                                            const fVal = getFieldValue(f);
                                                            const fLbl = getFieldLabel(f);
                                                            return (
                                                                <SelectItem key={idx} value={fVal} className="text-xs font-medium">
                                                                    {formatConditionField(fVal, { [fVal]: fLbl })}
                                                                </SelectItem>
                                                            );
                                                        })
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">OPERATOR</label>
                                            <Select
                                                value={conditionForm.operator}
                                                onValueChange={(val) => setConditionForm(prev => ({ ...prev, operator: val || '=' }))}
                                            >
                                                <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium">
                                                    <SelectValue placeholder="Select operator" />
                                                </SelectTrigger>
                                                <SelectContent className="border-slate-200 dark:border-slate-800">
                                                    <SelectItem value="=" className="text-xs font-semibold">=</SelectItem>
                                                    <SelectItem value="!=" className="text-xs font-semibold">!=</SelectItem>
                                                    <SelectItem value=">" className="text-xs font-semibold">&gt;</SelectItem>
                                                    <SelectItem value="<" className="text-xs font-semibold">&lt;</SelectItem>
                                                    <SelectItem value="contains" className="text-xs font-semibold">contains</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                                VALUE <span className="text-red-500">*</span>
                                            </label>
                                            <Input
                                                placeholder="e.g. Approved"
                                                value={conditionForm.value}
                                                onChange={(e) => setConditionForm(prev => ({ ...prev, value: e.target.value }))}
                                                className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium placeholder:text-slate-400"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">LOGICAL CONNECTOR</label>
                                            <Select
                                                value={conditionForm.logical_operator}
                                                onValueChange={(val) => setConditionForm(prev => ({ ...prev, logical_operator: val || 'None' }))}
                                            >
                                                <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium">
                                                    <SelectValue placeholder="Logical Operator" />
                                                </SelectTrigger>
                                                <SelectContent className="border-slate-200 dark:border-slate-800">
                                                    <SelectItem value="None" className="text-xs font-medium">None</SelectItem>
                                                    <SelectItem value="AND" className="text-xs font-medium">AND</SelectItem>
                                                    <SelectItem value="OR" className="text-xs font-medium">OR</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">DISPLAY ORDER</label>
                                            <Input
                                                type="number"
                                                value={conditionForm.display_order}
                                                onChange={(e) => setConditionForm(prev => ({ ...prev, display_order: Number(e.target.value) || 1 }))}
                                                className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                                            />
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* SECTION 4: NOTIFICATION TEMPLATE SETUP (Only for Notification Rules) */}
                        {!isApproval && (
                            <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                                <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                                    <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 tracking-wider uppercase">
                                        NOTIFICATION TEMPLATE SETUP
                                    </h3>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                        SELECT TEMPLATE <span className="text-red-500">*</span>
                                    </label>
                                    <Select
                                        value={templateForm.template_id}
                                        onValueChange={(val) => {
                                            const selected = templates.find((t) => String(t.id) === String(val));
                                            setTemplateForm({
                                                template_id: val || '',
                                                subject: selected?.subject || '',
                                                body: selected?.template_file || selected?.body || '',
                                            });
                                        }}
                                    >
                                        <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium">
                                            <SelectValue placeholder="Select a template">
                                                {templateDisplayLabel}
                                            </SelectValue>
                                        </SelectTrigger>
                                        <SelectContent className="border-slate-200 dark:border-slate-800 max-h-[250px] overflow-y-auto">
                                            {templates.map((t) => (
                                                <SelectItem key={t.id} value={String(t.id)} className="text-xs font-medium py-2">
                                                    <div className="flex items-center justify-between w-full gap-3">
                                                        <div className="flex items-center gap-2 truncate">
                                                            <FileText className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                                                            <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                                {t.subject || t.template_name || `Template #${t.id}`}
                                                            </span>
                                                        </div>
                                                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                                                            #{t.id}
                                                        </span>
                                                    </div>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>

                                    {/* Selected Template HTML Code Preview with Copy Option */}
                                    {(selectedTemplate || templateForm.subject || templateForm.body) && (
                                        <div className="mt-3">
                                            <HtmlTemplatePreview
                                                templateId={selectedTemplate?.id || templateForm.template_id}
                                                subject={selectedTemplate?.subject || templateForm.subject}
                                                htmlContent={selectedTemplate?.template_file || templateForm.body || ''}
                                                title="Selected Template HTML Preview"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* BOTTOM ACTION BAR */}
                        <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => navigate(workflowListPath)}
                                className="rounded-full px-6 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                                Cancel
                            </Button>

                            <Button
                                type="submit"
                                disabled={loading}
                                className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-7 py-2.5 text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer transition-all"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save className="h-4 w-4" /> {isApproval ? 'Update Approval Rule' : 'Update Details'}
                                    </>
                                )}
                            </Button>
                        </div>
                    </form>
                ) : (
                    /* ======================================================== */
                    /* CREATE MODE: Step-Wise Wizard (Step 1, Step 2, 3, 4)     */
                    /* ======================================================== */
                    <AnimatePresence mode="wait">
                        {/* STEP 1: Rule Setup */}
                        {currentStep === 1 && (
                            <motion.form
                                key="step1"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                onSubmit={handleStep1Submit}
                                className="space-y-6"
                            >
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                                        Step 1: Rule Setup
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                        Define rule parameters and select the triggering event.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                            Workflow Name <span className="text-red-500">*</span>
                                        </label>
                                        <Input
                                            placeholder="e.g. Publish Exam Result, Fee Refund Approval"
                                            value={workflowForm.workflow_name}
                                            onChange={(e) => setWorkflowForm(prev => ({ ...prev, workflow_name: e.target.value }))}
                                            className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                            Trigger Event <span className="text-red-500">*</span>
                                        </label>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger
                                                render={
                                                    <Button
                                                        variant="outline"
                                                        type="button"
                                                        className="w-full justify-between bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium px-4 py-2.5 h-11 flex items-center"
                                                    />
                                                }
                                            >
                                                <span className="truncate">
                                                    {triggerEventName}
                                                </span>
                                                <ChevronDown className="h-4 w-4 opacity-50 shrink-0 ml-2" />
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent className="w-[300px] md:w-[450px] p-0 overflow-hidden flex flex-col bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-xl" align="start">
                                                <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/10">
                                                    <div className="relative">
                                                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                                                        <input
                                                            type="text"
                                                            placeholder="Search events by name..."
                                                            value={eventSearch}
                                                            onChange={(e) => setEventSearch(e.target.value)}
                                                            onKeyDown={(e) => e.stopPropagation()}
                                                            className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700 rounded-md text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400/80"
                                                        />
                                                    </div>
                                                </div>

                                                <ScrollArea className="max-h-[220px] overflow-y-auto p-1">
                                                    {isSearchingEvents ? (
                                                        <div className="flex items-center justify-center py-6 text-xs text-slate-400 gap-1.5">
                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            Searching...
                                                        </div>
                                                    ) : events.length === 0 ? (
                                                        <div className="py-6 px-3 text-center text-xs text-slate-400">No events found</div>
                                                    ) : (
                                                        events.map((ev) => {
                                                            const isSelected = String(ev.id) === workflowForm.event;
                                                            return (
                                                                <DropdownMenuItem
                                                                    key={ev.id}
                                                                    onClick={() => setWorkflowForm(prev => ({ ...prev, event: String(ev.id) }))}
                                                                    className={cn(
                                                                        "flex items-center justify-between px-2.5 py-2 text-xs rounded-md cursor-pointer transition-colors hover:bg-slate-100 dark:hover:bg-slate-900",
                                                                        isSelected && "bg-slate-50 dark:bg-slate-900 font-bold"
                                                                    )}
                                                                >
                                                                    <span className="truncate">{ev.event_name}</span>
                                                                    {isSelected && <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0 ml-2" />}
                                                                </DropdownMenuItem>
                                                            );
                                                        })
                                                    )}
                                                </ScrollArea>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>

                                </div>


                                <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => navigate(workflowListPath)}
                                        className="rounded-full px-6 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                    >
                                        Cancel
                                    </Button>

                                    <Button
                                        type="submit"
                                        className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-6 py-2.5 text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer transition-all"
                                    >
                                        Next <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </motion.form>
                        )}

                        {/* STEP 2: Approval Sequence (For APPROVAL) OR Recipient Setup (For NOTIFICATION) */}
                        {currentStep === 2 && isApproval && (
                            <motion.form
                                key="step2-approval"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                onSubmit={handleStep2Submit}
                                className="space-y-6"
                            >
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                                        Step 2: Approval Sequence
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                        Define approval sequence, roles, and levels for this workflow.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                            Recipient Type
                                        </label>
                                        <Select
                                            value={approvalRecipientType}
                                            onValueChange={(val) => setApprovalRecipientType(val || 'TO')}
                                        >
                                            <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium">
                                                <SelectValue placeholder="Select Recipient Type" />
                                            </SelectTrigger>
                                            <SelectContent className="border-slate-200 dark:border-slate-800">
                                                <SelectItem value="TO" className="text-xs font-medium">TO (Primary)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                            Number of Levels <span className="text-red-500">*</span>
                                        </label>
                                        <Input
                                            type="number"
                                            min={1}
                                            max={10}
                                            value={numLevels}
                                            onChange={(e) => {
                                                const val = Math.max(1, Math.min(10, Number(e.target.value) || 1));
                                                setNumLevels(val);
                                                setApproverLevels((prev) => {
                                                    const next = [...prev];
                                                    if (next.length < val) {
                                                        while (next.length < val) {
                                                            next.push('');
                                                        }
                                                    } else if (next.length > val) {
                                                        return next.slice(0, val);
                                                    }
                                                    return next;
                                                });
                                            }}
                                            className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-4 pt-2">
                                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                        Configure Approvers Sequence
                                    </h3>

                                    <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                                        <div className="bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-slate-800 px-6 py-3.5 grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                LEVEL
                                            </span>
                                            <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider md:col-span-2">
                                                ASSIGN APPROVER USER
                                            </span>
                                        </div>

                                        <div className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
                                            {Array.from({ length: numLevels }).map((_, idx) => {
                                                const levelNum = idx + 1;
                                                const currentUserId = approverLevels[idx] || '';
                                                const selectedUser = users.find((usr) => String(usr.id) === String(currentUserId));

                                                return (
                                                    <div key={levelNum} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center pt-2 first:pt-0">
                                                        <div>
                                                            <span className="inline-block bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs px-6 py-2.5 rounded-xl text-center min-w-[120px]">
                                                                Level {levelNum}
                                                            </span>
                                                        </div>
                                                        <div className="md:col-span-2">
                                                            <Select
                                                                value={currentUserId}
                                                                onValueChange={(val) => {
                                                                    const updated = [...approverLevels];
                                                                    updated[idx] = val || '';
                                                                    setApproverLevels(updated);
                                                                }}
                                                            >
                                                                <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-blue-500/80 focus:ring-2 focus:ring-blue-500/20 rounded-xl text-xs font-medium px-4">
                                                                    {selectedUser ? (
                                                                        <div className="flex items-center gap-2 truncate">
                                                                            <span className="font-bold text-slate-900 dark:text-white text-xs">
                                                                                {selectedUser.display_name || selectedUser.username || `User #${selectedUser.id}`}
                                                                            </span>
                                                                            {selectedUser.email && (
                                                                                <span className="text-slate-400 dark:text-slate-400 font-normal text-[11px] truncate">
                                                                                    ({selectedUser.email})
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-slate-400 dark:text-slate-500 text-xs">Select Approver User</span>
                                                                    )}
                                                                </SelectTrigger>
                                                                <SelectContent className="border-slate-200 dark:border-slate-800 max-h-[250px] overflow-y-auto">
                                                                    {users.map((usr) => (
                                                                        <SelectItem key={String(usr.id)} value={String(usr.id)} className="text-xs font-medium py-2.5 px-3 cursor-pointer">
                                                                            <span className="font-bold text-slate-800 dark:text-slate-200">
                                                                                {usr.display_name || usr.username}
                                                                            </span>
                                                                            {usr.email && (
                                                                                <span className="ml-2 text-[11px] text-slate-400 font-normal">
                                                                                    ({usr.email})
                                                                                </span>
                                                                            )}
                                                                        </SelectItem>
                                                                    ))}
                                                                </SelectContent>
                                                            </Select>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setCurrentStep(1)}
                                        className="rounded-full px-6 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                    >
                                        <ArrowLeft className="h-3.5 w-3.5" /> Back
                                    </Button>

                                    <Button
                                        type="submit"
                                        className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-6 py-2.5 text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer transition-all"
                                    >
                                        Next <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </motion.form>
                        )}

                        {currentStep === 2 && !isApproval && (
                            <motion.form
                                key="step2-notification"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                onSubmit={handleStep2Submit}
                                className="space-y-6"
                            >
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                                        Step 2: Recipient Setup
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                        Define who will receive notifications when this rule is triggered.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Recipient Type</label>
                                        <Select
                                            value={recipientInput.recipient_type}
                                            onValueChange={(val) => setRecipientInput(prev => ({ ...prev, recipient_type: val || 'TO' }))}
                                        >
                                            <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium">
                                                <SelectValue placeholder="Select Recipient Type" />
                                            </SelectTrigger>
                                            <SelectContent className="border-slate-200 dark:border-slate-800">
                                                <SelectItem value="TO" className="text-xs font-medium">TO (Primary)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Step Order</label>
                                        <Input
                                            type="number"
                                            value={recipientInput.step_number}
                                            onChange={(e) => setRecipientInput(prev => ({ ...prev, step_number: Number(e.target.value) || 1 }))}
                                            className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Assign Users</label>
                                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                                            {recipientInput.user_ids.length} selected
                                        </span>
                                    </div>

                                    {/* Assigned Recipient Badges */}
                                    {recipientInput.user_ids.length > 0 && (
                                        <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                                <span>ASSIGNED RECIPIENTS ({recipientInput.user_ids.length})</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setRecipientInput(prev => ({ ...prev, user_ids: [] }))}
                                                    className="text-[11px] text-red-500 hover:text-red-600 dark:hover:text-red-400 font-semibold cursor-pointer"
                                                >
                                                    Clear all
                                                </button>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                {recipientInput.user_ids.map((uid) => {
                                                    const matchedUser = users.find((u) => String(u.id) === String(uid));
                                                    const label = matchedUser
                                                        ? (matchedUser.display_name || matchedUser.username || `User #${uid}`)
                                                        : `User #${uid}`;
                                                    return (
                                                        <span
                                                            key={uid}
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold shadow-2xs"
                                                        >
                                                            <UserCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                                            <span>{label}</span>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    toggleUserRecipient(String(uid));
                                                                }}
                                                                className="p-0.5 hover:bg-blue-200 dark:hover:bg-blue-800 rounded text-blue-500 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 cursor-pointer"
                                                                title="Remove user"
                                                            >
                                                                <X className="h-3 w-3" />
                                                            </button>
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    <div className="relative">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                        <Input
                                            placeholder="Search users by name, username, email or ID..."
                                            value={userSearch}
                                            onChange={(e) => setUserSearch(e.target.value)}
                                            className="pl-9 h-10 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs"
                                        />
                                    </div>

                                    {recipientInput.user_ids.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200/80 dark:border-slate-800 max-h-[85px] overflow-y-auto">
                                            {recipientInput.user_ids.map((uid) => {
                                                const u = usersByIdMap.get(String(uid));
                                                return (
                                                    <span
                                                        key={uid}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60 shadow-2xs"
                                                    >
                                                        {u ? (u.display_name || u.username) : `User #${uid}`}
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                toggleUserRecipient(String(uid));
                                                            }}
                                                            className="hover:bg-blue-200/60 dark:hover:bg-blue-800/60 rounded-full p-0.5 transition-colors cursor-pointer"
                                                        >
                                                            <X className="h-3 w-3" />
                                                        </button>
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    )}

                                    <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-2 max-h-[220px] overflow-y-auto space-y-1">
                                        {filteredUsers.length === 0 ? (
                                            <div className="py-4 text-center text-xs text-slate-400">
                                                {isLoadingDropdowns ? 'Loading users...' : 'No active users found'}
                                            </div>
                                        ) : (
                                            filteredUsers.map((u) => {
                                                const isSelected = selectedUserSet.has(String(u.id));
                                                return (
                                                    <div
                                                        key={u.id}
                                                        onClick={() => toggleUserRecipient(String(u.id))}
                                                        className={cn(
                                                            "flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors text-xs select-none",
                                                            isSelected
                                                                ? "bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100 font-bold border border-blue-200/80 dark:border-blue-800/80"
                                                                : "hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300 border border-transparent"
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <div className={cn(
                                                                "h-4 w-4 rounded flex items-center justify-center shrink-0 border transition-colors",
                                                                isSelected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                                            )}>
                                                                {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                                            </div>
                                                            <div className="flex items-center gap-2 truncate">
                                                                <span className="font-semibold truncate">
                                                                    {u.display_name || u.username}
                                                                </span>
                                                                {(u.email || u.designation || u.user_code) && (
                                                                    <span className="text-[11px] text-slate-400 dark:text-slate-500 font-normal truncate">
                                                                        ({u.email || u.designation || u.user_code})
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {isSelected && (
                                                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 shrink-0">
                                                                Assigned
                                                            </span>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setCurrentStep(1)}
                                        className="rounded-full px-6 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                    >
                                        <ArrowLeft className="h-3.5 w-3.5" /> Back
                                    </Button>

                                    <Button
                                        type="submit"
                                        className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-6 py-2.5 text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer transition-all"
                                    >
                                        Next <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </motion.form>
                        )}

                        {/* STEP 3: Conditions Setup */}
                        {currentStep === 3 && (
                            <motion.form
                                key="step3"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                onSubmit={handleStep3Submit}
                                className="space-y-6"
                            >
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                                        Step 3: Conditions Setup
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                        Configure rules that fields must match to trigger this workflow.
                                    </p>
                                </div>

                                {/* Read-only Context Header */}
                                <div className="bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl">
                                    <div className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                                        Configuring For Workflow
                                    </div>
                                    <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                                        {workflowForm.workflow_name || 'New Workflow'}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2 col-span-1 md:col-span-2">
                                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-2">
                                            Condition Mode
                                        </label>
                                        <div className="flex gap-6">
                                            <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-800 dark:text-slate-200">
                                                <input
                                                    type="radio"
                                                    name="condition_mode"
                                                    value="unconditional"
                                                    checked={conditionForm.is_conditional === 'unconditional'}
                                                    onChange={() => setConditionForm(prev => ({ ...prev, is_conditional: 'unconditional' }))}
                                                    className="w-4 h-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                />
                                                Unconditional (Always Runs)
                                            </label>

                                            <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-800 dark:text-slate-200">
                                                <input
                                                    type="radio"
                                                    name="condition_mode"
                                                    value="conditional"
                                                    checked={conditionForm.is_conditional === 'conditional'}
                                                    onChange={() => setConditionForm(prev => ({ ...prev, is_conditional: 'conditional' }))}
                                                    className="w-4 h-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                />
                                                Conditional (Based on Rules)
                                            </label>
                                        </div>
                                    </div>

                                    {conditionForm.is_conditional === 'conditional' && (
                                        <>
                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                                    Condition Field <span className="text-red-500">*</span>
                                                </label>
                                                <Select
                                                    value={conditionForm.field_name}
                                                    onValueChange={(val) => setConditionForm(prev => ({ ...prev, field_name: val || '' }))}
                                                >
                                                    <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium">
                                                        <SelectValue placeholder={isLoadingFields ? "Loading fields..." : "Select a field"}>
                                                            {(() => {
                                                                const found = fields.find(f => getFieldValue(f) === conditionForm.field_name);
                                                                return formatConditionField(found ? getFieldLabel(found) : conditionForm.field_name);
                                                            })()}
                                                        </SelectValue>
                                                    </SelectTrigger>
                                                    <SelectContent className="border-slate-200 dark:border-slate-800 max-h-[250px] overflow-y-auto">
                                                        {isLoadingFields ? (
                                                            <div className="flex items-center justify-center py-2 text-xs text-slate-400 gap-1.5">
                                                                <Loader2 className="h-3 w-3 animate-spin" />
                                                                Loading...
                                                            </div>
                                                        ) : fields.length === 0 ? (
                                                            <div className="py-2 px-3 text-xs text-slate-400">No fields found</div>
                                                        ) : (
                                                            fields.map((f, idx) => {
                                                                const fVal = getFieldValue(f);
                                                                const fLbl = getFieldLabel(f);
                                                                return (
                                                                    <SelectItem key={idx} value={fVal} className="text-xs font-medium">
                                                                        {formatConditionField(fVal, { [fVal]: fLbl })}
                                                                    </SelectItem>
                                                                );
                                                            })
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Operator</label>
                                                <Select
                                                    value={conditionForm.operator}
                                                    onValueChange={(val) => setConditionForm(prev => ({ ...prev, operator: val || '=' }))}
                                                >
                                                    <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium">
                                                        <SelectValue placeholder="Select operator" />
                                                    </SelectTrigger>
                                                    <SelectContent className="border-slate-200 dark:border-slate-800">
                                                        <SelectItem value="=" className="text-xs font-semibold">=</SelectItem>
                                                        <SelectItem value="!=" className="text-xs font-semibold">!=</SelectItem>
                                                        <SelectItem value=">" className="text-xs font-semibold">&gt;</SelectItem>
                                                        <SelectItem value="<" className="text-xs font-semibold">&lt;</SelectItem>
                                                        <SelectItem value="contains" className="text-xs font-semibold">contains</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                                    Value <span className="text-red-500">*</span>
                                                </label>
                                                <Input
                                                    placeholder="e.g. Approved"
                                                    value={conditionForm.value}
                                                    onChange={(e) => setConditionForm(prev => ({ ...prev, value: e.target.value }))}
                                                    className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium placeholder:text-slate-400"
                                                />
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Logical Connector</label>
                                                <Select
                                                    value={conditionForm.logical_operator}
                                                    onValueChange={(val) => setConditionForm(prev => ({ ...prev, logical_operator: val || 'None' }))}
                                                >
                                                    <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-medium">
                                                        <SelectValue placeholder="Logical Operator" />
                                                    </SelectTrigger>
                                                    <SelectContent className="border-slate-200 dark:border-slate-800">
                                                        <SelectItem value="None" className="text-xs font-medium">None</SelectItem>
                                                        <SelectItem value="AND" className="text-xs font-medium">AND</SelectItem>
                                                        <SelectItem value="OR" className="text-xs font-medium">OR</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Display Order</label>
                                                <Input
                                                    type="number"
                                                    value={conditionForm.display_order}
                                                    onChange={(e) => setConditionForm(prev => ({ ...prev, display_order: Number(e.target.value) || 1 }))}
                                                    className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                                                />
                                            </div>
                                        </>
                                    )}
                                </div>

                                <div className="flex items-center justify-between pt-6 border-t border-slate-100 dark:border-slate-800">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setCurrentStep(2)}
                                        className="rounded-full px-6 text-xs font-bold text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                    >
                                        <ArrowLeft className="h-3.5 w-3.5" /> Back
                                    </Button>

                                    {isApproval ? (
                                        <Button
                                            type="submit"
                                            disabled={loading}
                                            className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-7 py-2.5 text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer transition-all"
                                        >
                                            {loading ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                                                </>
                                            ) : (
                                                <>
                                                    <Save className="h-4 w-4" /> Save Approval Rule
                                                </>
                                            )}
                                        </Button>
                                    ) : (
                                        <Button
                                            type="submit"
                                            className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-6 py-2.5 text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer transition-all"
                                        >
                                            Next <ArrowRight className="h-3.5 w-3.5" />
                                        </Button>
                                    )}
                                </div>
                            </motion.form>
                        )}

                        {/* STEP 4: Templates Setup (Only for NOTIFICATION Flow) */}
                        {currentStep === 4 && !isApproval && (
                            <motion.form
                                key="step4-notification"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                onSubmit={handleFinalSubmit}
                                className="space-y-6"
                            >
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
                                        Step 4: Notification Template Setup
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                        Assign an email notification template to send when triggered.
                                    </p>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                        Select Template <span className="text-red-500">*</span>
                                    </label>
                                    <Select
                                        value={templateForm.template_id}
                                        onValueChange={(val) => {
                                            const selected = templates.find((t) => String(t.id) === String(val));
                                            setTemplateForm({
                                                template_id: val || '',
                                                subject: selected?.subject || '',
                                                body: selected?.template_file || selected?.body || '',
                                            });
                                        }}
                                    >
                                        <SelectTrigger className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium">
                                            <SelectValue placeholder="Select a template">
                                                {templateDisplayLabel}
                                            </SelectValue>
                                        </SelectTrigger>
                                        <SelectContent className="border-slate-200 dark:border-slate-800 max-h-[250px] overflow-y-auto">
                                            {templates.map((t) => (
                                                <SelectItem key={t.id} value={String(t.id)} className="text-xs font-medium py-2">
                                                    <div className="flex items-center justify-between w-full gap-3">
                                                        <div className="flex items-center gap-2 truncate">
                                                            <FileText className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                                                            <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                                {t.subject || t.template_name || `Template #${t.id}`}
                                                            </span>
                                                        </div>
                                                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                                                            #{t.id}
                                                        </span>
                                                    </div>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>

                                    {/* Selected Template HTML Code Preview with Copy Option */}
                                    {(selectedTemplate || templateForm.subject || templateForm.body) && (
                                        <div className="mt-3">
                                            <HtmlTemplatePreview
                                                templateId={selectedTemplate?.id || templateForm.template_id}
                                                subject={selectedTemplate?.subject || templateForm.subject}
                                                htmlContent={selectedTemplate?.template_file || templateForm.body || ''}
                                                title="Selected Template HTML Preview"
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center justify-between pt-6 border-t border-slate-100 dark:border-slate-800">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setCurrentStep(3)}
                                        className="rounded-full px-6 text-xs font-bold text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                    >
                                        <ArrowLeft className="h-3.5 w-3.5" /> Back
                                    </Button>

                                    <Button
                                        type="submit"
                                        disabled={loading}
                                        className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-7 py-2.5 text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer transition-all"
                                    >
                                        {loading ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Save className="h-4 w-4" /> {isApproval ? 'Save Approval Rule' : 'Save Rule'}
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </motion.form>
                        )}
                    </AnimatePresence>
                )}
            </div>
        </motion.div>
    );
}
