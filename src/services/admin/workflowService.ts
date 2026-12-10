import { apiClient } from '@/lib/api-client';

export interface ApiWorkflow {
    id: number;
    workflow_name: string;
    workflow_type: string;
    is_active: boolean;
    priority: number;
    stop_after_match: boolean;
    created_at: string;
    event: number;
    recipients?: any[];
    approval_stats?: {
        total_requests: number;
        approved_count: number;
        pending_count: number;
        rejected_count: number;
        cancelled_count: number;
        latest_decision?: {
            id: number;
            request_id: number;
            document_no: string;
            step_number: number;
            action: string;
            comments: string;
            approver_id: number;
            approver_name: string;
            approver_email: string;
            actioned_at: string;
        };
        latest_approval_comment?: {
            id: number;
            request_id: number;
            document_no: string;
            step_number: number;
            action: string;
            comments: string;
            approver_name: string;
            approver_email: string;
            actioned_at: string;
        };
    };
    approval_decisions?: any[];
}

export interface ApiNotificationEvent {
    id: number;
    event_code: string;
    event_name: string;
    app_name: string;
    model_name: string;
    is_active: boolean;
    created_at?: string;
}

export interface ApiNotificationRecipient {
    id: number;
    recipient_type: string;
    step_number: number;
    is_active: boolean;
    workflow: any;
    user: any;
    created_at?: string;
}

export interface ApiNotificationCondition {
    id: number;
    field_name: string;
    operator: string;
    value: string;
    logical_operator: string;
    display_order: number;
    workflow: any;
}

export interface ApiNotificationLog {
    id: number;
    log_code?: string;
    recipient: string;
    subject: string;
    status: string;
    error_message?: string;
    sent_at?: string;
    workflow?: any;
}

export interface ApiNotificationTemplate {
    id: number;
    event_id: number;
    event_name?: string;
    workflow?: number;
    workflow_name?: string;
    subject: string;
    template_file?: string;
    body?: string;
    template_name?: string;
    html_enabled?: boolean;
}

export const workflowService = {
    getWorkflows: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number,
        workflowType?: string
    ): Promise<{ results: ApiWorkflow[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-workflow/additional/', {
            params: {
                page,
                search: searchQuery || undefined,
                page_size: entriesPerPage,
                workflow_type: workflowType || undefined
            }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return {
            results,
            count: response?.count || results.length || 0
        };
    },

    createWorkflow: async (payload: any): Promise<any> => {
        return await apiClient.post<any>('/api/notification-workflow/', payload);
    },

    getWorkflow: async (id: number | string): Promise<any> => {
        return await apiClient.get<any>('/api/notification-workflow/', { params: { id } });
    },

    updateWorkflow: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.put<any>('/api/notification-workflow/', { ...payload, id });
    },

    deleteWorkflow: async (id: number | string): Promise<any> => {
        return await apiClient.delete<any>('/api/notification-workflow/', { params: { id } });
    },

    toggleWorkflowActive: async (id: number | string, is_active: boolean): Promise<any> => {
        return await apiClient.patch<any>('/api/notification-workflow/', { id, is_active });
    },

    createEvent: async (payload: any): Promise<any> => {
        return await apiClient.post<any>('/api/notification-event/', payload);
    },

    getNotificationEventsPaginated: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number
    ): Promise<{ results: ApiNotificationEvent[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-event/additional/', {
            params: {
                page,
                search: searchQuery || undefined,
                page_size: entriesPerPage
            }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return {
            results,
            count: response?.count || results.length || 0
        };
    },

    updateNotificationEvent: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.put<any>('/api/notification-event/', { ...payload, id });
    },

    deleteNotificationEvent: async (id: number | string): Promise<any> => {
        return await apiClient.delete<any>('/api/notification-event/', { params: { id } });
    },

    getNotificationRecipientsPaginated: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number
    ): Promise<{ results: ApiNotificationRecipient[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-recipient/additional/', {
            params: {
                page,
                search: searchQuery || undefined,
                page_size: entriesPerPage
            }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return {
            results,
            count: response?.count || results.length || 0
        };
    },

    createRecipient: async (payload: any): Promise<any> => {
        if (!payload) return null;

        const mapRecipientItem = (u: any) => {
            if (typeof u === 'object' && u !== null) {
                return u.email || u.EmailId || u.email_id || u.username || u.id || u;
            }
            return u;
        };

        const workflowId = Number(payload.workflow || payload.workflow_id);

        // If bulk recipients lists (recipients, to_recipients, cc_recipients, bcc_recipients) are passed, hit /api/notification-recipient/bulk/
        if (
            Array.isArray(payload.recipients) ||
            Array.isArray(payload.to_recipients) ||
            Array.isArray(payload.cc_recipients) ||
            Array.isArray(payload.bcc_recipients)
        ) {
            const formattedRecipients = Array.isArray(payload.recipients)
                ? payload.recipients.map((r: any, idx: number) => {
                    const userVal = typeof r.user === 'object' && r.user !== null ? (r.user.id ?? r.user.user_id) : (r.user ?? r.user_id);
                    return {
                        workflow: workflowId,
                        user: typeof userVal === 'number' ? userVal : Number(userVal) || userVal,
                        recipient_type: (r.recipient_type || 'TO').toUpperCase(),
                        step_number: Number(r.step_number || idx + 1),
                        is_active: r.is_active !== false,
                    };
                })
                : [];

            const bulkPayload = {
                workflow: workflowId,
                recipients: formattedRecipients,
                to_recipients: Array.isArray(payload.to_recipients) ? payload.to_recipients.map(mapRecipientItem) : [],
                cc_recipients: Array.isArray(payload.cc_recipients) ? payload.cc_recipients.map(mapRecipientItem) : [],
                bcc_recipients: Array.isArray(payload.bcc_recipients) ? payload.bcc_recipients.map(mapRecipientItem) : [],
                step_number: Number(payload.step_number || 1),
                is_active: payload.is_active !== false,
                replace_existing: payload.replace_existing !== undefined ? payload.replace_existing : true,
            };
            return await apiClient.post<any>('/api/notification-recipient/bulk/', bulkPayload);
        }

        // Single user POST call to /api/notification-recipient/
        if (payload.workflow && payload.user) {
            const userVal = typeof payload.user === 'object' && payload.user !== null ? payload.user.id : payload.user;
            return await apiClient.post<any>('/api/notification-recipient/', {
                workflow: workflowId,
                user: typeof userVal === 'number' ? userVal : Number(userVal) || userVal,
                recipient_type: payload.recipient_type || 'TO',
                step_number: Number(payload.step_number || 1),
                is_active: payload.is_active !== false,
            });
        }

        return await apiClient.post<any>('/api/notification-recipient/', payload);
    },

    createNotificationRecipient: async (payload: any): Promise<any> => {
        return await workflowService.createRecipient(payload);
    },

    updateNotificationRecipient: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.put<any>('/api/notification-recipient/', { ...payload, id });
    },

    patchNotificationRecipient: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.patch<any>('/api/notification-recipient/', { ...payload, id }, { params: { id } });
    },

    deleteNotificationRecipient: async (id: number | string): Promise<any> => {
        return await apiClient.delete<any>('/api/notification-recipient/', { params: { id } });
    },

    createCondition: async (payload: any): Promise<any> => {
        return await apiClient.post<any>('/api/notification-condition/', payload);
    },

    getNotificationConditionsPaginated: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number
    ): Promise<{ results: ApiNotificationCondition[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-condition/additional/', {
            params: {
                page,
                search: searchQuery || undefined,
                page_size: entriesPerPage
            }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return {
            results,
            count: response?.count || results.length || 0
        };
    },

    createNotificationCondition: async (payload: { field_name: string; operator: string; value: string; logical_operator: string; display_order: number; workflow: number }): Promise<any> => {
        return await apiClient.post<any>('/api/notification-condition/', payload);
    },

    updateNotificationCondition: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.put<any>('/api/notification-condition/', { ...payload, id });
    },

    patchNotificationCondition: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.patch<any>('/api/notification-condition/', { ...payload, id }, { params: { id } });
    },

    deleteNotificationCondition: async (id: number | string): Promise<any> => {
        return await apiClient.delete<any>('/api/notification-condition/', { params: { id } });
    },

    getNotificationLogsPaginated: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number
    ): Promise<{ results: ApiNotificationLog[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-log/additional/', {
            params: {
                page,
                search: searchQuery || undefined,
                page_size: entriesPerPage,
                workflow_type: 'NOTIFICATION'
            }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return {
            results,
            count: response?.count || results.length || 0
        };
    },

    getWorkflowConditions: async (workflowId?: number | string): Promise<any[]> => {
        try {
            const params = workflowId ? { workflow: workflowId } : undefined;
            const res = await apiClient.get<any>('/api/notification-condition/', { params });
            return res?.data || res?.results || (Array.isArray(res) ? res : []);
        } catch {
            return [];
        }
    },

    getNotificationEvent: async (id: number | string): Promise<any> => {
        const response = await apiClient.get<any>('/api/notification-event/', { params: { id } });
        return response?.data || response;
    },

    getEvents: async (): Promise<any[]> => {
        const response = await apiClient.get<any>('/api/notification-event/');
        return response?.data || response?.results || (Array.isArray(response) ? response : []);
    },

    searchEvents: async (searchQuery: string): Promise<any[]> => {
        const response = await apiClient.get<any>('/api/notification-event/search/', {
            params: { search: searchQuery }
        });
        return response?.data || response?.results || (Array.isArray(response) ? response : []);
    },

    getWorkflowFields: async (eventId: string | number): Promise<any[]> => {
        const response = await apiClient.get<any>(`/api/notification/workflow-fields/${eventId}/`);
        return response?.data || response?.results || (Array.isArray(response) ? response : []);
    },

    getTemplates: async (workflowId?: number | string): Promise<any[]> => {
        try {
            const params = workflowId ? { workflow: workflowId } : undefined;
            const response = await apiClient.get<any>('/api/notification-template/', { params });
            const list = response?.data || response?.results || (Array.isArray(response) ? response : []);
            if (Array.isArray(list) && list.length > 0) return list;
        } catch (e) {
            console.warn('Failed fetching /api/notification-template/:', e);
        }
        return [];
    },

    getWorkflowTemplate: async (workflowId: number | string): Promise<any> => {
        try {
            const res = await apiClient.get<any>('/api/notification-template/', { params: { workflow: workflowId } });
            const list = res?.data || res?.results || (Array.isArray(res) ? res : []);
            if (Array.isArray(list) && list.length > 0) {
                return list[0];
            }
        } catch { }
        return null;
    },

    getTemplatesByEvent: async (eventId: number | string): Promise<ApiNotificationTemplate[]> => {
        try {
            const response = await apiClient.get<any>(
                `/api/notification/event-templates/${eventId}/`
            );
            const list = Array.isArray(response) ? response : (response?.data || response?.results);
            if (Array.isArray(list)) {
                return list;
            }
        } catch (err) {
            console.warn('Primary event-templates endpoint failed, falling back to query parameter:', err);
        }

        try {
            const response = await apiClient.get<any>(
                `/api/notification-template/`,
                { params: { event_id: eventId } }
            );
            const list = Array.isArray(response) ? response : (response?.data || response?.results || []);
            return Array.isArray(list) ? list : [];
        } catch {
            return [];
        }
    },

    createTemplate: async (payload: any): Promise<any> => {
        return await apiClient.post<any>('/api/notification-template/', payload);
    },

    getWorkflowRecipients: async (workflowId?: number | string): Promise<any[]> => {
        const extractList = (res: any): any[] => {
            if (!res) return [];
            if (Array.isArray(res)) return res;
            if (Array.isArray(res.results)) return res.results;
            if (Array.isArray(res.data)) return res.data;
            if (res.data && Array.isArray(res.data.results)) return res.data.results;
            return [];
        };

        try {
            const res = await apiClient.get<any>('/api/notification-recipient/additional/', {
                params: { page_size: 1000 }
            });
            const list = extractList(res);
            if (workflowId) {
                return list.filter((r: any) => {
                    const wid = typeof r.workflow === 'object' && r.workflow !== null ? r.workflow.id : r.workflow;
                    return String(wid) === String(workflowId);
                });
            }
            return list;
        } catch (err) {
            console.warn('Recipients fetch failed:', err);
        }

        return [];
    },

    // Approval Workflows & Submodules API endpoints (using notification endpoints)
    getApprovalWorkflows: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number
    ): Promise<{ results: ApiWorkflow[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-workflow/additional/', {
            params: {
                page,
                search: searchQuery || undefined,
                page_size: entriesPerPage,
                workflow_type: 'APPROVAL'
            }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return {
            results,
            count: response?.count || results.length || 0
        };
    },

    createApprovalWorkflow: async (payload: any): Promise<any> => {
        return await apiClient.post<any>('/api/notification-workflow/', { ...payload, workflow_type: 'APPROVAL' });
    },

    getApprovalWorkflow: async (id: number | string): Promise<any> => {
        return await apiClient.get<any>('/api/notification-workflow/', { params: { id } });
    },

    updateApprovalWorkflow: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.put<any>('/api/notification-workflow/', { ...payload, id });
    },

    deleteApprovalWorkflow: async (id: number | string): Promise<any> => {
        return await apiClient.delete<any>('/api/notification-workflow/', { params: { id } });
    },

    createApprovalEvent: async (payload: any): Promise<any> => {
        return await apiClient.post<any>('/api/notification-event/', payload);
    },

    getApprovalEventsPaginated: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number
    ): Promise<{ results: ApiNotificationEvent[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-event/additional/', {
            params: {
                page,
                search: searchQuery || undefined,
                page_size: entriesPerPage
            }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return {
            results,
            count: response?.count || results.length || 0
        };
    },

    updateApprovalEvent: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.put<any>('/api/notification-event/', { ...payload, id });
    },

    deleteApprovalEvent: async (id: number | string): Promise<any> => {
        return await apiClient.delete<any>('/api/notification-event/', { params: { id } });
    },

    getApprovalApproversPaginated: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number
    ): Promise<{ results: ApiNotificationRecipient[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-recipient/additional/', {
            params: { page, search: searchQuery || undefined, page_size: entriesPerPage }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return { results, count: response?.count || results.length || 0 };
    },

    createApprovalApprover: async (payload: any): Promise<any> => {
        if (payload && payload.workflow && payload.user) {
            const userVal = typeof payload.user === 'object' && payload.user !== null ? payload.user.id : payload.user;
            const numUser = Number(userVal);
            const finalUser = !isNaN(numUser) && numUser > 0 ? numUser : userVal;
            return await apiClient.post<any>('/api/notification-recipient/', {
                workflow: Number(payload.workflow),
                user: finalUser,
                recipient_type: payload.recipient_type || 'TO',
                step_number: Number(payload.step_number || 1),
                is_active: payload.is_active !== false,
            });
        }
        return await apiClient.post<any>('/api/notification-recipient/', payload);
    },

    updateApprovalApprover: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.put<any>('/api/notification-recipient/', { ...payload, id });
    },

    patchApprovalApprover: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.patch<any>('/api/notification-recipient/', { ...payload, id }, { params: { id } });
    },

    deleteApprovalApprover: async (id: number | string): Promise<any> => {
        return await apiClient.delete<any>('/api/notification-recipient/', { params: { id } });
    },

    createApprovalCondition: async (payload: any): Promise<any> => {
        return await apiClient.post<any>('/api/notification-condition/', payload);
    },

    getApprovalConditionsPaginated: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number
    ): Promise<{ results: ApiNotificationCondition[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-condition/additional/', {
            params: { page, search: searchQuery || undefined, page_size: entriesPerPage }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return { results, count: response?.count || results.length || 0 };
    },

    updateApprovalCondition: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.put<any>('/api/notification-condition/', { ...payload, id });
    },

    patchApprovalCondition: async (id: number | string, payload: any): Promise<any> => {
        return await apiClient.patch<any>('/api/notification-condition/', { ...payload, id }, { params: { id } });
    },

    deleteApprovalCondition: async (id: number | string): Promise<any> => {
        return await apiClient.delete<any>('/api/notification-condition/', { params: { id } });
    },

    getApprovalLogsPaginated: async (
        page: number,
        searchQuery: string,
        entriesPerPage: number
    ): Promise<{ results: ApiNotificationLog[]; count: number }> => {
        const response = await apiClient.get<any>('/api/notification-log/additional/', {
            params: {
                page,
                search: searchQuery || undefined,
                page_size: entriesPerPage,
                workflow_type: 'APPROVAL'
            }
        });
        const results = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return { results, count: response?.count || results.length || 0 };
    },

    getApprovalEvents: async (): Promise<any[]> => {
        const response = await apiClient.get<any>('/api/notification-event/');
        return response?.data || response?.results || (Array.isArray(response) ? response : []);
    },

    getApprovalWorkflowFields: async (eventId: string | number): Promise<any[]> => {
        const response = await apiClient.get<any>(`/api/notification/workflow-fields/${eventId}/`);
        return response?.data || response?.results || (Array.isArray(response) ? response : []);
    },

    getApprovalTemplates: async (): Promise<any[]> => {
        const response = await apiClient.get<any>('/api/notification-template/');
        return response?.data || response?.results || (Array.isArray(response) ? response : []);
    },

    createApprovalTemplate: async (payload: any): Promise<any> => {
        return await apiClient.post<any>('/api/notification-template/', payload);
    }
};
