import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams, NavLink } from 'react-router-dom';
import {
    ChevronLeft,
    User,
    Mail,
    Filter,
    AlertCircle,
    Layers,
    CheckCircle2,
    Clock,
    XCircle,
    MessageSquare,
    ShieldCheck,
    FileText,
    CheckCheck
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { workflowService } from '@/services/admin/workflowService';
import { userService } from '@/services/admin/userService';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';
import { motion, AnimatePresence } from 'motion/react';
import { HtmlTemplatePreview } from '@/components/admin/HtmlTemplatePreview';

interface WorkflowOverviewPageProps {
    workflowType?: 'NOTIFICATION' | 'APPROVAL';
}

export default function WorkflowOverviewPage({ workflowType: propWorkflowType }: WorkflowOverviewPageProps) {
    const { id } = useParams<{ id: string }>();
    const [activeTab, setActiveTab] = useState<'overview' | 'recipients' | 'conditions' | 'template' | 'decisions'>('overview');

    // 1. Fetch Workflow details
    const { data: workflowResponse, isLoading: isLoadingWorkflow } = useQuery({
        queryKey: ['workflow', id],
        queryFn: async () => {
            if (!id) return null;
            const res = await workflowService.getWorkflow(id);
            if (Array.isArray(res)) {
                return res.find((item: any) => String(item.id) === String(id)) || res[0] || null;
            }
            if (res?.results && Array.isArray(res.results)) {
                return res.results.find((item: any) => String(item.id) === String(id)) || res.results[0] || null;
            }
            if (res?.data) {
                if (Array.isArray(res.data)) {
                    return res.data.find((item: any) => String(item.id) === String(id)) || res.data[0] || null;
                }
                return res.data;
            }
            return res;
        },
        enabled: !!id,
    });

    // 2. Fetch Events
    const { data: eventsData } = useQuery({
        queryKey: ['notificationEvents'],
        queryFn: () => workflowService.getEvents(),
    });
    const events = eventsData || [];

    // 3. Fetch Recipients for this Workflow
    const { data: rawRecipients = [], isLoading: isLoadingRecipients } = useQuery({
        queryKey: ['workflowRecipients', id],
        queryFn: () => workflowService.getWorkflowRecipients(id),
        enabled: !!id,
    });

    // 4. Fetch Users list to resolve user names & details
    const { data: usersData } = useQuery({
        queryKey: ['allUsersList'],
        queryFn: async () => {
            let loadedUsers: any[] = [];
            try {
                const spRes: any = await dropdownService.getSalesPersons().catch(() => []);
                if (Array.isArray(spRes) && spRes.length > 0) {
                    loadedUsers = spRes;
                }
            } catch (err) {
                console.error('Failed fetching dropdown users:', err);
            }

            if (loadedUsers.length === 0) {
                try {
                    const fallbackRes: any = await apiClient.get<any>('/api/auth/user/additional/?page_size=100').catch(() => null);
                    const addList = fallbackRes?.results || fallbackRes?.data || (Array.isArray(fallbackRes) ? fallbackRes : []);
                    if (Array.isArray(addList) && addList.length > 0) {
                        loadedUsers = addList;
                    }
                } catch (err) {
                    console.error('Fallback users fetch failed:', err);
                }
            }

            const map = new Map<string, any>();
            loadedUsers.forEach((u: any) => {
                if (u && u.id !== undefined && u.id !== null) {
                    map.set(String(u.id), {
                        ...u,
                        display_name: u.display_name || u.first_name || u.username,
                        username: u.username || u.display_name,
                        email: u.email || '',
                    });
                }
            });
            return Array.from(map.values());
        },
    });
    const usersList = usersData || [];
    const [extraUsers, setExtraUsers] = useState<Record<string, any>>({});

    // 5. Fetch Conditions for this Workflow
    const { data: conditionsData, isLoading: isLoadingConditions } = useQuery({
        queryKey: ['workflowConditions', id],
        queryFn: () => workflowService.getWorkflowConditions(id!),
        enabled: !!id,
    });

    // Derived values
    const workflow = workflowResponse;
    const ruleType = workflow?.workflow_type || propWorkflowType || 'NOTIFICATION';
    const isApproval = String(ruleType).toUpperCase() === 'APPROVAL';

    // 6. Fetch Notification Template for this Workflow (Only for Notification Rules)
    const { data: templateData, isLoading: isLoadingTemplate } = useQuery({
        queryKey: ['workflowTemplate', id],
        queryFn: () => workflowService.getWorkflowTemplate(id!),
        enabled: !!id && !isApproval,
    });

    useEffect(() => {
        if (isApproval && activeTab === 'template') {
            setActiveTab('overview');
        }
    }, [isApproval, activeTab]);

    // Approval metrics & decisions
    const approvalStats = workflow?.approval_stats;
    const approvalDecisionsList: any[] = workflow?.approval_decisions || [];
    const approvedCount = approvalStats?.approved_count ?? 0;
    const pendingCount = approvalStats?.pending_count ?? 0;
    const rejectedCount = approvalStats?.rejected_count ?? 0;
    const totalRequests = approvalStats?.total_requests ?? 0;

    // Resolve Template details
    const workflowTemplate = useMemo(() => {
        if (templateData) return templateData;
        if (workflow?.template && typeof workflow.template === 'object') return workflow.template;
        if (workflow?.notification_template && typeof workflow.notification_template === 'object') return workflow.notification_template;
        return null;
    }, [templateData, workflow]);

    // Find trigger event details
    const triggerEvent = useMemo(() => {
        if (!workflow?.event) return null;
        if (typeof workflow.event === 'object' && workflow.event !== null) {
            return workflow.event;
        }
        return events.find((e: any) => Number(e.id) === Number(workflow.event)) || null;
    }, [workflow, events]);

    const triggerEventId = triggerEvent ? (typeof triggerEvent === 'object' ? triggerEvent.id : triggerEvent) : null;
    const { data: eventFields = [] } = useQuery({
        queryKey: ['workflowEventFields', triggerEventId],
        queryFn: () => triggerEventId ? workflowService.getWorkflowFields(triggerEventId) : Promise.resolve([]),
        enabled: !!triggerEventId,
    });

    const eventFieldsMap = useMemo(() => {
        const map: Record<string, string> = {};
        if (Array.isArray(eventFields)) {
            eventFields.forEach((f: any) => {
                const val = typeof f === 'object' && f !== null ? (f.field_name || f.name) : f;
                const lbl = typeof f === 'object' && f !== null ? (f.display_name || f.label || f.name) : f;
                if (val && lbl) {
                    map[String(val)] = String(lbl);
                }
            });
        }
        return map;
    }, [eventFields]);

    // Filter and resolve recipients for this workflow
    const filteredRecipients = useMemo(() => {
        let list: any[] = [];
        if (Array.isArray(rawRecipients) && rawRecipients.length > 0) {
            list = [...list, ...rawRecipients];
        }
        if (workflow) {
            if (Array.isArray(workflow.recipients)) {
                list = [...list, ...workflow.recipients];
            }
            if (Array.isArray(workflow.notification_recipients)) {
                list = [...list, ...workflow.notification_recipients];
            }
            if (Array.isArray(workflow.approvers)) {
                list = [...list, ...workflow.approvers];
            }
        }

        if (!list || list.length === 0) return [];

        const filtered = list.filter((r: any) => {
            if (!r) return false;
            const wId = typeof r.workflow === 'object' && r.workflow !== null ? r.workflow.id : (r.workflow ?? r.workflow_id);
            if (wId !== undefined && wId !== null && id) {
                return Number(wId) === Number(id);
            }
            return true;
        });

        const seen = new Set();
        const unique: any[] = [];
        for (const item of filtered) {
            const itemUser = typeof item.user === 'object' && item.user !== null ? item.user.id : (item.user || item.user_id);
            const key = isApproval
                ? `step-${item.step_number || 1}`
                : (item.id ? `id-${item.id}` : `user-${itemUser}-step-${item.step_number}`);
            if (!seen.has(key)) {
                seen.add(key);
                unique.push(item);
            }
        }

        const validItems = unique.filter((item: any) => {
            const uVal = typeof item.user === 'object' && item.user !== null ? (item.user.id ?? item.user.user_id) : (item.user ?? item.user_id);
            const hasUser = uVal !== null && uVal !== undefined && String(uVal).trim() !== '' && String(uVal) !== 'null' && String(uVal) !== 'undefined';
            const hasEmail = item.email && String(item.email).trim() !== '';
            return hasUser || hasEmail;
        });

        return validItems.sort((a: any, b: any) => (a.step_number || 1) - (b.step_number || 1));
    }, [rawRecipients, workflow, id]);

    useEffect(() => {
        if (!filteredRecipients.length) return;
        const missingUserIds = filteredRecipients
            .map((rec: any) => {
                const userRaw = rec.user;
                return typeof userRaw === 'object' && userRaw !== null ? (userRaw.id ?? userRaw.user_id) : (userRaw ?? rec.user_id);
            })
            .filter((uid: any) => {
                if (!uid || uid === 'null' || uid === 'undefined') return false;
                const uidStr = String(uid);
                const rec = filteredRecipients.find((r: any) => {
                    const u = typeof r.user === 'object' && r.user !== null ? (r.user.id ?? r.user.user_id) : (r.user ?? r.user_id);
                    return String(u) === uidStr;
                });
                const hasUserObj = rec && typeof rec.user === 'object' && rec.user !== null && (rec.user.username || rec.user.display_name);
                if (hasUserObj) return false;
                return !usersList.some((u: any) => String(u.id) === uidStr) && !extraUsers[uidStr];
            });

        if (missingUserIds.length > 0) {
            Promise.all(missingUserIds.map((uid: any) => userService.getUserById(uid).catch(() => null))).then((fetched) => {
                const newMap: Record<string, any> = {};
                fetched.forEach((u: any, idx: number) => {
                    const uid = String(missingUserIds[idx]);
                    if (u && u.id) {
                        newMap[String(u.id)] = u;
                    } else {
                        newMap[uid] = { id: uid, username: `User #${uid}`, display_name: `User #${uid}` };
                    }
                });
                setExtraUsers(prev => ({ ...prev, ...newMap }));
            });
        }
    }, [filteredRecipients, usersList]);

    const resolveRecipientUser = (rec: any) => {
        const userRaw = rec.user;
        const userId = typeof userRaw === 'object' && userRaw !== null ? (userRaw.id ?? userRaw.user_id) : (userRaw ?? rec.user_id);
        const hasValidUserId = userId !== null && userId !== undefined && String(userId).trim() !== '' && String(userId) !== 'null' && String(userId) !== 'undefined';

        let userObj = typeof userRaw === 'object' && userRaw !== null && (userRaw.username || userRaw.first_name || userRaw.display_name || userRaw.email)
            ? userRaw
            : null;

        if (!userObj && hasValidUserId) {
            const idStr = String(userId);
            userObj = usersList.find((u: any) =>
                String(u.id) === idStr ||
                (u.user_code && String(u.user_code) === idStr) ||
                (u.code && String(u.code) === idStr)
            ) || extraUsers[idStr] || null;
        }

        if (!userObj && rec.email) {
            userObj = usersList.find((u: any) => u.email && String(u.email).toLowerCase() === String(rec.email).toLowerCase()) || null;
        }

        const userName =
            userObj?.display_name ||
            userObj?.first_name ||
            userObj?.username ||
            userObj?.name ||
            rec.display_name ||
            rec.first_name ||
            rec.username ||
            rec.user_name ||
            (userObj?.email ? userObj.email.split('@')[0] : (rec.email ? rec.email.split('@')[0] : (hasValidUserId ? `User #${userId}` : 'Recipient')));

        const userEmail = userObj?.email || rec.email || '';
        const userDesignation = userObj?.designation || rec.designation || '';

        return {
            userId,
            userName,
            userEmail,
            userDesignation,
            hasValidUserId,
        };
    };

    // Filter conditions for this workflow
    const workflowConditions = useMemo(() => {
        const allConds = Array.isArray(conditionsData)
            ? conditionsData
            : ((conditionsData as any)?.results || []);
        return allConds.filter(
            (c: any) =>
                Number(c.workflow) === Number(id) ||
                (typeof c.workflow === 'object' && Number(c.workflow?.id) === Number(id))
        ).sort((a: any, b: any) => (a.display_order || 1) - (b.display_order || 1));
    }, [conditionsData, id]);

    const formatDateTime = (dateStr?: string) => {
        if (!dateStr) return 'N/A';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return dateStr;
        }
    };

    const getInitials = (name?: string) => {
        if (!name) return 'WF';
        const parts = name.trim().split(' ');
        if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
        return name.substring(0, 2).toUpperCase();
    };

    const backPath = isApproval ? '/admin/approval-rule' : '/admin/notification-rule';
    const breadcrumbTitle = isApproval ? 'Approval Rule Setup' : 'Notification Rule Setup';

    if (isLoadingWorkflow) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
                <div className="relative">
                    <div className="absolute inset-0 blur-xl bg-gradient-to-r from-blue-400 to-indigo-600 opacity-30 rounded-full animate-pulse"></div>
                    <div className="h-10 w-10 border-4 border-slate-100 border-t-indigo-600 dark:border-slate-800 dark:border-t-indigo-400 rounded-full animate-spin relative z-10 shadow-xl"></div>
                </div>
                <p className="text-slate-500 font-bold tracking-widest uppercase text-[10px] animate-pulse">Loading Rule Details...</p>
            </div>
        );
    }

    if (!workflow) {
        return (
            <div className="p-8 text-center text-slate-500 space-y-4 max-w-xl mx-auto my-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <AlertCircle className="h-12 w-12 text-amber-500 mx-auto" />
                <h3 className="text-lg font-bold text-slate-800 dark:text-white">Rule Details Not Found</h3>
                <p className="text-sm text-slate-500">The rule with ID <span className="font-mono font-bold text-slate-700 dark:text-slate-300">#{id}</span> could not be loaded or does not exist.</p>
                <Link to={backPath} className={cn(buttonVariants({ variant: 'outline' }), 'mt-2')}>
                    <ChevronLeft className="mr-2 h-4 w-4" /> Back to Rules List
                </Link>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="p-3 sm:p-6 space-y-6 bg-slate-50/60 dark:bg-slate-950 min-h-screen max-w-7xl mx-auto text-left"
        >
            {/* Breadcrumb Navigation */}
            <Breadcrumb>
                <BreadcrumbList className="dark:text-slate-400 text-xs font-semibold">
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
                        <BreadcrumbLink render={<NavLink to={backPath}>{breadcrumbTitle}</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300 font-bold">
                        Rule Overview
                    </BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* TOP PROFILE BANNER CARD */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm relative overflow-hidden">
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">

                    {/* Left: Avatar & Title */}
                    <div className="flex items-center gap-4">
                        <div className="h-16 w-16 rounded-full bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-300 font-extrabold text-xl flex items-center justify-center border-2 border-blue-200 dark:border-blue-800 shrink-0 shadow-sm">
                            {getInitials(workflow.workflow_name)}
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-3">
                                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                                    {workflow.workflow_name || `Rule #${id}`}
                                </h1>
                                <span className={cn(
                                    "inline-flex items-center px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider",
                                    isApproval
                                        ? "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                                        : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                                )}>
                                    {isApproval ? 'Approval Rule' : 'Notification Rule'}
                                </span>
                            </div>

                            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                {workflow.workflow_type || ruleType}
                            </p>
                        </div>
                    </div>

                    {/* Right: Key Metadata Fields (Trigger Event) & Back Button */}
                    <div className="flex flex-wrap lg:flex-nowrap items-center gap-6 lg:gap-8 self-stretch lg:self-center pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
                        {/* Trigger Event */}
                        <div className="space-y-1">
                            <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">TRIGGER EVENT</p>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                {triggerEvent?.event_name || triggerEvent?.event_code || (workflow.event ? `Event #${workflow.event}` : 'Website')}
                            </p>
                        </div>

                        {/* Back Button */}

                    </div>

                </div>

                {/* NAVIGATION TABS BAR */}
                <div className="border-b border-slate-200 dark:border-slate-800 mt-6 -mb-6 flex items-center gap-8 overflow-x-auto scrollbar-none">
                    <button
                        onClick={() => setActiveTab('overview')}
                        className={cn(
                            "pb-3 text-sm transition-all duration-200 cursor-pointer whitespace-nowrap bg-transparent border-0",
                            activeTab === 'overview'
                                ? "border-b-2 border-rose-500 text-rose-600 dark:text-rose-400 font-extrabold"
                                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-semibold border-b-2 border-transparent"
                        )}
                    >
                        Overview
                    </button>

                    <button
                        onClick={() => setActiveTab('recipients')}
                        className={cn(
                            "pb-3 text-sm transition-all duration-200 cursor-pointer whitespace-nowrap flex items-center gap-1.5 bg-transparent border-0",
                            activeTab === 'recipients'
                                ? "border-b-2 border-rose-500 text-rose-600 dark:text-rose-400 font-extrabold"
                                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-semibold border-b-2 border-transparent"
                        )}
                    >
                        {isApproval ? 'Approval Flow' : 'Recipients'}
                        <span className="ml-1 px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold">
                            {filteredRecipients.length}
                        </span>
                    </button>

                    {isApproval && (
                        <button
                            onClick={() => setActiveTab('decisions')}
                            className={cn(
                                "pb-3 text-sm transition-all duration-200 cursor-pointer whitespace-nowrap flex items-center gap-1.5 bg-transparent border-0",
                                activeTab === 'decisions'
                                    ? "border-b-2 border-rose-500 text-rose-600 dark:text-rose-400 font-extrabold"
                                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-semibold border-b-2 border-transparent"
                            )}
                        >
                            Approver Decisions & Comments
                            <span className="ml-1 px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold">
                                {approvalDecisionsList.length}
                            </span>
                        </button>
                    )}

                    <button
                        onClick={() => setActiveTab('conditions')}
                        className={cn(
                            "pb-3 text-sm transition-all duration-200 cursor-pointer whitespace-nowrap flex items-center gap-1.5 bg-transparent border-0",
                            activeTab === 'conditions'
                                ? "border-b-2 border-rose-500 text-rose-600 dark:text-rose-400 font-extrabold"
                                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-semibold border-b-2 border-transparent"
                        )}
                    >
                        Conditions
                        <span className="ml-1 px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold">
                            {workflowConditions.length}
                        </span>
                    </button>

                    {!isApproval && (
                        <button
                            onClick={() => setActiveTab('template')}
                            className={cn(
                                "pb-3 text-sm transition-all duration-200 cursor-pointer whitespace-nowrap flex items-center gap-1.5 bg-transparent border-0",
                                activeTab === 'template'
                                    ? "border-b-2 border-rose-500 text-rose-600 dark:text-rose-400 font-extrabold"
                                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-semibold border-b-2 border-transparent"
                            )}
                        >
                            Notification Template
                            {workflowTemplate && (
                                <span className="ml-1 px-1.5 py-0.2 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                                    HTML
                                </span>
                            )}
                        </button>
                    )}
                </div>
            </div>

            {/* TAB CONTENT AREA */}
            <AnimatePresence mode="wait">
                {activeTab === 'overview' && (
                    <motion.div
                        key="overview"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-6"
                    >
                        {/* Approval Metrics Cards (For APPROVAL rules) */}
                        {isApproval && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                <Card className="p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-2xs">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Approvals Done</p>
                                        <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300">
                                            <CheckCircle2 className="h-4 w-4" />
                                        </div>
                                    </div>
                                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">{approvedCount}</p>
                                    <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">Documents fully approved</p>
                                </Card>

                                <Card className="p-4 rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 shadow-2xs">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">Approvals Pending</p>
                                        <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-300">
                                            <Clock className="h-4 w-4" />
                                        </div>
                                    </div>
                                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">{pendingCount}</p>
                                    <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5">Awaiting approver actions</p>
                                </Card>

                                <Card className="p-4 rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 shadow-2xs">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[11px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-400">Rejected</p>
                                        <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300">
                                            <XCircle className="h-4 w-4" />
                                        </div>
                                    </div>
                                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">{rejectedCount}</p>
                                    <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-0.5">Disapproved requests</p>
                                </Card>

                                <Card className="p-4 rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 shadow-2xs">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[11px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-400">Total Triggered</p>
                                        <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300">
                                            <ShieldCheck className="h-4 w-4" />
                                        </div>
                                    </div>
                                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">{totalRequests}</p>
                                    <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 mt-0.5">Total workflow requests</p>
                                </Card>
                            </div>
                        )}

                        {/* 3-Column Card Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

                            {/* Card 1: RULE SUMMARY */}
                            <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden">
                                <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
                                    <CardTitle className="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">
                                        RULE SUMMARY
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 space-y-4 text-xs">
                                    <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800/60">
                                        <span className="font-semibold text-slate-500 dark:text-slate-400">Rule Name</span>
                                        <span className="font-bold text-slate-900 dark:text-white">{workflow.workflow_name || 'N/A'}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800/60">
                                        <span className="font-semibold text-slate-500 dark:text-slate-400">Rule Type</span>
                                        <span className="font-bold text-slate-900 dark:text-white">{workflow.workflow_type || ruleType}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800/60">
                                        <span className="font-semibold text-slate-500 dark:text-slate-400">Created At</span>
                                        <span className="font-bold text-slate-900 dark:text-white">{formatDateTime(workflow.created_at)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-1">
                                        <span className="font-semibold text-slate-500 dark:text-slate-400">Stop After Match</span>
                                        <span className={cn(
                                            "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                                            workflow.stop_after_match
                                                ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                        )}>
                                            {workflow.stop_after_match ? 'Yes' : 'No'}
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Card 2: TRIGGER EVENT DETAILS */}
                            <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden">
                                <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                    <CardTitle className="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">
                                        TRIGGER EVENT DETAILS
                                    </CardTitle>
                                    <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900/50">
                                        Event {typeof workflow.event === 'object' ? workflow.event?.id : workflow.event}
                                    </span>
                                </CardHeader>
                                <CardContent className="pt-4 space-y-4 text-xs">
                                    <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800/60">
                                        <span className="font-semibold text-slate-500 dark:text-slate-400">Event Name</span>
                                        <span className="font-bold text-slate-900 dark:text-white">
                                            {triggerEvent?.event_name || triggerEvent?.event_code || (workflow.event ? `Event #${workflow.event}` : 'N/A')}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800/60">
                                        <span className="font-semibold text-slate-500 dark:text-slate-400">Event Status</span>
                                        <span className={cn(
                                            "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                                            triggerEvent?.is_active !== false
                                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                        )}>
                                            {triggerEvent?.is_active !== false ? "Active" : "Inactive"}
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Card 3: APPROVAL SEQUENCE / RECIPIENTS PIPELINE */}
                            <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden">
                                <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                    <CardTitle className="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">
                                        {isApproval ? 'APPROVAL SEQUENCE PIPELINE' : 'RECIPIENTS PIPELINE'}
                                    </CardTitle>
                                    <button
                                        onClick={() => setActiveTab('recipients')}
                                        className="text-xs font-extrabold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer bg-transparent border-0"
                                    >
                                        View All
                                    </button>
                                </CardHeader>
                                <CardContent className="pt-4 space-y-3">
                                    {filteredRecipients.length === 0 ? (
                                        <div className="py-6 text-center text-xs text-slate-400 font-medium">
                                            No recipients configured yet.
                                        </div>
                                    ) : (
                                        filteredRecipients.slice(0, 5).map((rec: any, idx: number) => {
                                            const { userName, userEmail, userDesignation, hasValidUserId, userId } = resolveRecipientUser(rec);
                                            const stepNum = rec.step_number || idx + 1;

                                            return (
                                                <div key={rec.id || idx} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className="h-7 w-7 rounded-full bg-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                                                            {stepNum}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[160px]">{userName}</p>
                                                            <p className="text-[10px] text-slate-400 font-mono truncate max-w-[160px]">{userEmail || userDesignation || (hasValidUserId ? `ID: ${userId}` : 'Recipient')}</p>
                                                        </div>
                                                    </div>
                                                    <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 shrink-0">
                                                        {isApproval ? `L${stepNum}` : (rec.recipient_type || 'TO')}
                                                    </span>
                                                </div>
                                            );
                                        })
                                    )}
                                    {filteredRecipients.length > 5 && (
                                        <button
                                            onClick={() => setActiveTab('recipients')}
                                            className="w-full py-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 text-xs font-bold text-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-slate-200/60 dark:border-slate-800"
                                        >
                                            + {filteredRecipients.length - 5} more item(s)
                                        </button>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Approver Decisions & Comments Section in Overview */}
                        {isApproval && (
                            <div className="w-full">
                                <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden">
                                    <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <MessageSquare className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                                            <div>
                                                <CardTitle className="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">
                                                    APPROVER DECISIONS & COMMENTS LOG
                                                </CardTitle>
                                            </div>
                                        </div>
                                        {approvalDecisionsList.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('decisions')}
                                                className="text-xs font-extrabold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer bg-transparent border-0"
                                            >
                                                View All ({approvalDecisionsList.length}) →
                                            </button>
                                        )}
                                    </CardHeader>
                                    <CardContent className="pt-4">
                                        {approvalDecisionsList.length === 0 ? (
                                            <div className="p-6 bg-slate-50/50 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center">
                                                <MessageSquare className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto mb-1.5" />
                                                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No Approver Decisions Yet</p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                    When approvers review and leave comments on documents under this rule, their remarks will appear here.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                                {approvalDecisionsList.slice(0, 5).map((d: any, idx: number) => {
                                                    const isDone = d.action === 'APPROVED';
                                                    return (
                                                        <div key={d.id || idx} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                                            <div className="space-y-1.5 min-w-0 flex-1">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-900/60">
                                                                        {d.document_no || `Req #${d.request_id}`}
                                                                    </span>
                                                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                                        Level {d.step_number || 1}
                                                                    </span>
                                                                    <span className={cn(
                                                                        "inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full",
                                                                        isDone
                                                                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/70"
                                                                            : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/70 dark:border-rose-800/70"
                                                                    )}>
                                                                        {isDone ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                                                                        {d.action}
                                                                    </span>
                                                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                                                        {d.approver_name}
                                                                    </span>
                                                                    {d.approver_email && (
                                                                        <span className="text-[11px] text-slate-400 font-mono hidden md:inline">
                                                                            ({d.approver_email})
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                {/* Approver Comment Callout */}
                                                                <div className="mt-1">
                                                                    {d.comments ? (
                                                                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-start gap-2 shadow-2xs">
                                                                            <MessageSquare className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
                                                                            <div className="min-w-0">
                                                                                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 italic">
                                                                                    "{d.comments}"
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <p className="text-xs italic text-slate-400 pl-1">
                                                                            (No comment entered by approver)
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="sm:text-right shrink-0">
                                                                <span className="text-[11px] text-slate-400 font-medium">
                                                                    {formatDateTime(d.actioned_at)}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        )}

                        {/* Row 2: TRIGGER CONDITIONS */}
                        <div className="w-full">
                            <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden">
                                <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Filter className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                        <CardTitle className="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">
                                            TRIGGER CONDITIONS
                                        </CardTitle>
                                    </div>
                                    <span className={cn(
                                        "text-xs font-bold px-2.5 py-0.5 rounded-full border",
                                        workflowConditions.length > 0
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800"
                                            : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                                    )}>
                                        {workflowConditions.length > 0 ? `${workflowConditions.length} Condition(s)` : 'Unconditional'}
                                    </span>
                                </CardHeader>
                                <CardContent className="pt-4">
                                    {workflowConditions.length === 0 ? (
                                        <div className="p-4 bg-slate-50/50 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center">
                                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Unconditional Rule</p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">This rule executes unconditionally whenever the trigger event fires.</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-2">
                                            {workflowConditions.slice(0, 3).map((cond: any, idx: number) => (
                                                <div key={cond.id || idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-bold text-slate-900 dark:text-white">{formatConditionField(cond.field_name, eventFieldsMap)}</span>
                                                        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-bold font-mono">{formatConditionOperator(cond.operator)}</span>
                                                        <span className="text-indigo-600 dark:text-indigo-400 font-bold font-mono">"{cond.value}"</span>
                                                    </div>
                                                    <span className="text-[10px] uppercase font-extrabold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                                                        {cond.logical_operator || 'AND'}
                                                    </span>
                                                </div>
                                            ))}
                                            {workflowConditions.length > 3 && (
                                                <button
                                                    onClick={() => setActiveTab('conditions')}
                                                    className="w-full py-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline text-center cursor-pointer bg-transparent border-0"
                                                >
                                                    View all {workflowConditions.length} conditions →
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Row 3: NOTIFICATION TEMPLATE PREVIEW WITH HTML CODE & COPY (Only for Notification Rules) */}
                        {!isApproval && (
                            <div className="w-full">
                                <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden">
                                    <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                            <CardTitle className="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">
                                                NOTIFICATION EMAIL TEMPLATE
                                            </CardTitle>
                                        </div>
                                        {workflowTemplate && (
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('template')}
                                                className="text-xs font-extrabold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer bg-transparent border-0"
                                            >
                                                Full Template View →
                                            </button>
                                        )}
                                    </CardHeader>
                                    <CardContent className="pt-4">
                                        {isLoadingTemplate ? (
                                            <div className="py-8 text-center text-xs text-slate-400 animate-pulse">
                                                Loading notification template preview...
                                            </div>
                                        ) : workflowTemplate ? (
                                            <HtmlTemplatePreview
                                                templateId={workflowTemplate.id}
                                                subject={workflowTemplate.subject}
                                                htmlContent={workflowTemplate.template_file || workflowTemplate.body || ''}
                                                title="Template HTML Code Preview"
                                                defaultMode="preview"
                                                fullHeight={false}
                                            />
                                        ) : (
                                            <div className="p-5 bg-slate-50/50 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center">
                                                <Mail className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto mb-1.5" />
                                                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No Notification Template Attached</p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                    This workflow rule currently has no HTML email template linked.
                                                </p>
                                                <Link
                                                    to={`/admin/notification-rule/edit/${id}`}
                                                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3 text-xs font-bold rounded-xl')}
                                                >
                                                    Edit Rule to Select Template
                                                </Link>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        )}
                    </motion.div>
                )}

                {/* RECIPIENTS / SEQUENCE TAB CONTENT */}
                {activeTab === 'recipients' && (
                    <motion.div
                        key="recipients"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                    >
                        <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden">
                            <CardHeader className="pb-4 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-900/50">
                                        <Layers className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                                            {isApproval ? 'Approval Sequence Flow' : 'Notification Recipients Configured'}
                                        </CardTitle>
                                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                                            {isApproval ? 'Sequential step-by-step approval chain' : 'Users assigned to receive notifications for this rule'}
                                        </p>
                                    </div>
                                </div>
                                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                                    {filteredRecipients.length} {filteredRecipients.length === 1 ? 'Recipient' : 'Recipients'}
                                </span>
                            </CardHeader>
                            <CardContent className="pt-6">
                                {isLoadingRecipients && filteredRecipients.length === 0 ? (
                                    <div className="py-8 text-center text-xs text-slate-400 animate-pulse">Loading recipients sequence...</div>
                                ) : filteredRecipients.length === 0 ? (
                                    <div className="py-10 text-center space-y-2">
                                        <User className="h-10 w-10 text-slate-300 dark:text-slate-700 mx-auto" />
                                        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">No approvers or recipients configured for this rule.</p>
                                    </div>
                                ) : isApproval ? (
                                    /* APPROVAL FLOW: Timeline Chain */
                                    <div className="relative pl-6 space-y-6 before:absolute before:left-3 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                                        {filteredRecipients.map((rec: any, idx: number) => {
                                            const { userName, userEmail, userDesignation, hasValidUserId, userId } = resolveRecipientUser(rec);
                                            const stepNum = rec.step_number || idx + 1;

                                            return (
                                                <div key={rec.id || idx} className="relative flex items-start gap-4 group">
                                                    <div className="absolute -left-6 top-0.5 h-6 w-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-black ring-4 ring-white dark:ring-slate-900 shadow-sm">
                                                        {stepNum}
                                                    </div>
                                                    <div className="flex-1 bg-slate-50/80 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group-hover:border-blue-300 dark:group-hover:border-blue-700 transition-colors">
                                                        <div className="flex items-center gap-3">
                                                            <div className="h-10 w-10 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-bold flex items-center justify-center text-sm border border-purple-200 dark:border-purple-800">
                                                                {getInitials(userName)}
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-2">
                                                                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{userName}</h4>
                                                                    <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-md uppercase">
                                                                        LEVEL {stepNum} APPROVER
                                                                    </span>
                                                                </div>
                                                                <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
                                                                    {userEmail && (
                                                                        <span className="flex items-center gap-1">
                                                                            <Mail className="h-3 w-3 text-slate-400" /> {userEmail}
                                                                        </span>
                                                                    )}
                                                                    {userDesignation && (
                                                                        <>
                                                                            <span>•</span>
                                                                            <span>{userDesignation}</span>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2 self-end sm:self-center">
                                                            <span className={cn(
                                                                "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                                                                rec.is_active !== false
                                                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                                                                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                                            )}>
                                                                {rec.is_active !== false ? "ACTIVE" : "INACTIVE"}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    /* NOTIFICATION FLOW: Grid Cards */
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                        {filteredRecipients.map((rec: any, idx: number) => {
                                            const { userName, userEmail, userDesignation, hasValidUserId, userId } = resolveRecipientUser(rec);
                                            const recipientType = rec.recipient_type || 'TO';

                                            return (
                                                <div
                                                    key={rec.id || idx}
                                                    className="bg-slate-50/80 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800 flex items-start gap-3"
                                                >
                                                    <div className="h-9 w-9 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center text-xs shrink-0 border border-blue-200 dark:border-blue-800">
                                                        {getInitials(userName)}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-1">
                                                            <h5 className="text-xs font-bold text-slate-900 dark:text-white truncate">{userName}</h5>
                                                            <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                                                                {recipientType}
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono">
                                                            {userEmail || userDesignation || (hasValidUserId ? `User ID: ${userId}` : 'Recipient')}
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </motion.div>
                )}

                {/* CONDITIONS TAB CONTENT */}
                {activeTab === 'conditions' && (
                    <motion.div
                        key="conditions"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                    >
                        <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden">
                            <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/50">
                                        <Filter className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                                            Trigger Conditions
                                        </CardTitle>
                                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                                            Rule evaluation criteria and logic
                                        </p>
                                    </div>
                                </div>
                                <span className={cn(
                                    "text-xs font-bold px-3 py-1 rounded-lg border",
                                    workflowConditions.length > 0
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800"
                                        : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                                )}>
                                    {workflowConditions.length > 0 ? `${workflowConditions.length} Condition(s)` : 'Unconditional'}
                                </span>
                            </CardHeader>
                            <CardContent className="pt-4">
                                {isLoadingConditions ? (
                                    <div className="py-6 text-center text-xs text-slate-400 animate-pulse">Loading conditions...</div>
                                ) : workflowConditions.length === 0 ? (
                                    <div className="p-8 bg-slate-50/50 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-1">
                                        <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Unconditional Rule</p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">This rule executes unconditionally whenever the trigger event fires.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-xs text-left">
                                            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase tracking-widest font-bold">
                                                <tr>
                                                    <th className="px-4 py-2.5">Order</th>
                                                    <th className="px-4 py-2.5">Field Name</th>
                                                    <th className="px-4 py-2.5">Operator</th>
                                                    <th className="px-4 py-2.5">Value</th>
                                                    <th className="px-4 py-2.5">Logical Operator</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {workflowConditions.map((cond: any, idx: number) => (
                                                    <tr key={cond.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                                                        <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">
                                                            {cond.display_order || idx + 1}
                                                        </td>
                                                        <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                                                            {formatConditionField(cond.field_name, eventFieldsMap)}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <span className="inline-block px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-bold font-mono text-slate-700 dark:text-slate-300">
                                                                {formatConditionOperator(cond.operator)}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3 font-semibold text-indigo-600 dark:text-indigo-400 font-mono">
                                                            "{cond.value}"
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <span className="inline-block px-2 py-0.5 rounded font-extrabold text-[10px] uppercase bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                                                                {cond.logical_operator || 'None'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </motion.div>
                )}

                {/* TEMPLATE TAB CONTENT (Only for Notification Rules) */}
                {activeTab === 'template' && !isApproval && (
                    <motion.div
                        key="template"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-4"
                    >
                        {isLoadingTemplate ? (
                            <div className="py-12 text-center text-xs text-slate-400 animate-pulse">
                                Loading notification template code and preview...
                            </div>
                        ) : workflowTemplate ? (
                            <HtmlTemplatePreview
                                templateId={workflowTemplate.id}
                                subject={workflowTemplate.subject}
                                htmlContent={workflowTemplate.template_file || workflowTemplate.body || ''}
                                title="Notification Template HTML Preview & Code"
                                className="shadow-sm"
                                defaultMode="preview"
                                fullHeight={true}
                            />
                        ) : (
                            <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl p-10 text-center">
                                <Mail className="h-10 w-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Template Linked</h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                                    There is no notification template associated with this workflow rule.
                                </p>
                                <Link
                                    to={`/admin/notification-rule/edit/${id}`}
                                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-4 text-xs font-bold rounded-xl')}
                                >
                                    Edit Rule to Add Template
                                </Link>
                            </Card>
                        )}
                    </motion.div>
                )}
                {/* DECISIONS & COMMENTS TAB CONTENT */}
                {activeTab === 'decisions' && (
                    <motion.div
                        key="decisions"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-4"
                    >
                        <Card className="shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl overflow-hidden">
                            <CardHeader className="pb-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-2.5">
                                    <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-900/50">
                                        <MessageSquare className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                                            Approver Decisions & Comments History
                                        </CardTitle>
                                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                                            Complete audit log of all decisions, approver notes, and verification comments for this rule
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/70">
                                        <CheckCircle2 className="h-3.5 w-3.5" /> {approvedCount} Done
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/70">
                                        <Clock className="h-3.5 w-3.5" /> {pendingCount} Pending
                                    </span>
                                </div>
                            </CardHeader>
                            <CardContent className="pt-4">
                                {approvalDecisionsList.length === 0 ? (
                                    <div className="p-12 text-center text-slate-400">
                                        <MessageSquare className="h-10 w-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Approver Decisions Recorded</h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                                            Documents matching this rule will record approver feedback, comments, and decisions here as they are actioned.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {approvalDecisionsList.map((d: any, idx: number) => {
                                            const isDone = d.action === 'APPROVED';
                                            return (
                                                <div
                                                    key={d.id || idx}
                                                    className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-3"
                                                >
                                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/60">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-900/60">
                                                                {d.document_no || `Req #${d.request_id}`}
                                                            </span>
                                                            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-lg uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                                Level {d.step_number || 1}
                                                            </span>
                                                            <span className={cn(
                                                                "inline-flex items-center gap-1 text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full",
                                                                isDone
                                                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/70"
                                                                    : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/70 dark:border-rose-800/70"
                                                            )}>
                                                                {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                                                                {d.action}
                                                            </span>
                                                        </div>

                                                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                                                            <span>Actioned:</span>
                                                            <span className="font-bold text-slate-700 dark:text-slate-300">{formatDateTime(d.actioned_at)}</span>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                                        <div className="space-y-1">
                                                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">APPROVER</p>
                                                            <p className="text-sm font-bold text-slate-900 dark:text-white">{d.approver_name}</p>
                                                            {d.approver_email && (
                                                                <p className="text-xs text-slate-500 font-mono">{d.approver_email}</p>
                                                            )}
                                                        </div>

                                                        <div className="flex-1 max-w-2xl">
                                                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">APPROVER COMMENT / REMARKS</p>
                                                            {d.comments ? (
                                                                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 flex items-start gap-2.5 shadow-2xs">
                                                                    <MessageSquare className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
                                                                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 italic leading-relaxed">
                                                                        "{d.comments}"
                                                                    </p>
                                                                </div>
                                                            ) : (
                                                                <p className="text-xs italic text-slate-400">
                                                                    (No comment entered by approver)
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}
