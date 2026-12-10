import { apiClient } from '@/lib/api-client';
import { Task, TaskComment } from '@/types/tasks';

export interface BackendUser {
  id: number;
  username: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  display_name: string | null;
}

export interface BackendAssignment {
  id: number;
  task: number;
  assigned_by: number;
  assigned_by_detail?: BackendUser;
  assigned_to: number;
  assigned_to_detail?: BackendUser;
  assigned_date: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'COMPLETED';
}

export interface BackendComment {
  id: number;
  task: number;
  user: number;
  user_detail?: BackendUser;
  comment: string;
  created_at: string;
  updated_at: string;
}

export interface BackendTask {
  id: number;
  task_number: string;
  title: string;
  description: string | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'TO_DO' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  start_date: string | null;
  due_date: string | null;
  completion_date: string | null;
  estimated_hours: string | number | null;
  remarks: string | null;
  is_active: boolean;
  assigned_to?: number | null;
  assigned_to_detail?: BackendUser;
  assigned_by?: number | null;
  assigned_by_detail?: BackendUser;
  assigned_date?: string | null;
  created_at: string;
  updated_at: string;
  created_by: number | null;
  created_by_detail?: BackendUser;
  updated_by: number | null;
  updated_by_detail?: BackendUser;
  assignments?: BackendAssignment[];
  comments?: BackendComment[];
}

export interface PaginatedBackendTasks {
  count: number;
  next: string | null;
  previous: string | null;
  results: BackendTask[];
}

// Helper: map backend priority to frontend
const mapPriorityToFrontend = (priority?: string | null): Task['priority'] => {
  switch (priority?.toUpperCase()) {
    case 'CRITICAL':
      return 'Critical';
    case 'LOW':
      return 'Low';
    case 'MEDIUM':
      return 'Medium';
    case 'HIGH':
    default:
      return 'High';
  }
};

// Helper: map frontend priority to backend
const mapPriorityToBackend = (priority?: Task['priority'] | string): BackendTask['priority'] => {
  switch (priority) {
    case 'Critical':
      return 'CRITICAL';
    case 'Low':
      return 'LOW';
    case 'Medium':
      return 'MEDIUM';
    case 'High':
    default:
      return 'HIGH';
  }
};

// Helper: map backend status to frontend
const mapStatusToFrontend = (status?: string | null): Task['status'] => {
  const normalized = (status || '').toUpperCase().replace('-', '_');
  if (normalized === 'TO_DO' || normalized === 'TO DO' || normalized === 'PENDING') return 'To Do';
  if (normalized === 'IN_PROGRESS' || normalized === 'IN PROGRESS' || normalized === 'ACCEPTED') return 'In Progress';
  if (normalized === 'COMPLETED') return 'Completed';
  if (normalized === 'CANCELLED' || normalized === 'REJECTED') return 'Cancelled';
  return 'To Do';
};

// Helper: map frontend status to backend
const mapStatusToBackend = (status?: Task['status'] | string): string => {
  const normalized = (status || '').toUpperCase().replace('-', '_');
  if (normalized === 'TO_DO' || normalized === 'TO DO' || normalized === 'PENDING') return 'TO_DO';
  if (normalized === 'IN_PROGRESS' || normalized === 'IN PROGRESS' || normalized === 'ACCEPTED') return 'IN_PROGRESS';
  if (normalized === 'COMPLETED') return 'COMPLETED';
  if (normalized === 'CANCELLED' || normalized === 'REJECTED') return 'CANCELLED';
  return 'TO_DO';
};

// Helper: Map backend Task object to frontend Task object
export const mapBackendTaskToFrontend = (bTask: BackendTask): Task => {
  let type: Task['type'] = 'Task';
  let category = '';
  let relatedTo = '';
  let relatedToType: Task['relatedToType'] = 'Project';

  if (bTask.remarks) {
    try {
      const parsed = JSON.parse(bTask.remarks);
      if (parsed && typeof parsed === 'object') {
        type = parsed.type || 'Task';
        category = parsed.category || '';
        relatedTo = parsed.relatedTo || '';
        relatedToType = parsed.relatedToType || 'Project';
      }
    } catch (e) {
      // Not valid JSON
    }
  }

  const primaryAssignment = bTask.assignments?.[0];
  const assignedToUser = bTask.assigned_to_detail || primaryAssignment?.assigned_to_detail;
  const assignedToName = assignedToUser
    ? (assignedToUser.display_name ||
      `${assignedToUser.first_name || ''} ${assignedToUser.last_name || ''}`.trim() ||
      assignedToUser.username)
    : (bTask.created_by_detail ? (bTask.created_by_detail.display_name || bTask.created_by_detail.username) : 'Unassigned');

  const assignedToId = bTask.assigned_to ?? primaryAssignment?.assigned_to;

  const assignedByUser = bTask.assigned_by_detail || primaryAssignment?.assigned_by_detail;
  const assignedByName = assignedByUser
    ? (assignedByUser.display_name ||
      `${assignedByUser.first_name || ''} ${assignedByUser.last_name || ''}`.trim() ||
      assignedByUser.username)
    : '';
  const assignedById = bTask.assigned_by ?? primaryAssignment?.assigned_by;
  const assignedDate = bTask.assigned_date || primaryAssignment?.assigned_date || '';

  const comments: TaskComment[] = (bTask.comments || []).map((c) => ({
    id: String(c.id),
    user: c.user_detail
      ? (c.user_detail.display_name || `${c.user_detail.first_name || ''} ${c.user_detail.last_name || ''}`.trim() || c.user_detail.username)
      : `User ${c.user}`,
    content: c.comment,
    createdAt: c.created_at,
  }));

  return {
    id: String(bTask.id),
    taskNumber: bTask.task_number || `TASK-${bTask.id}`,
    assignmentId: primaryAssignment?.id ? String(primaryAssignment.id) : undefined,
    title: bTask.title || '',
    type,
    category,
    relatedTo,
    relatedToType,
    assignedTo: assignedToName,
    assignedToId,
    assignedBy: assignedByName,
    assignedById,
    assignedDate,
    priority: mapPriorityToFrontend(bTask.priority),
    status: mapStatusToFrontend(bTask.status || primaryAssignment?.status),
    tags: category ? [category] : [],
    startDate: bTask.start_date || '',
    startTime: '',
    dueDate: bTask.due_date || '',
    dueTime: '',
    repeat: '',
    reminderEnabled: false,
    description: bTask.description || '',
    estimatedHours: bTask.estimated_hours ? String(bTask.estimated_hours) : undefined,
    remarks: bTask.remarks || '',
    subtasks: [],
    comments,
    activities: [],
    createdAt: bTask.created_at || '',
    updatedAt: bTask.updated_at || '',
  };
};

export const taskService = {
  getTasks: async (
    params?: {
      status?: string;
      priority?: string;
      assignee?: number;
      assigned_to?: number;
      assigned_by?: number;
      search?: string;
      ordering?: string;
      page?: number;
      page_size?: number;
    },
    mode: 'all' | 'assigned' | 'assign' = 'all'
  ): Promise<{ results: Task[]; count: number }> => {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (params.priority && params.priority !== 'All') {
        queryParams.priority = mapPriorityToBackend(params.priority as Task['priority']);
      }
      if (params.status && params.status !== 'All') {
        queryParams.status = mapStatusToBackend(params.status as Task['status']);
      }
      if (params.assigned_to) {
        queryParams.assigned_to = params.assigned_to;
      } else if (params.assignee) {
        queryParams.assigned_to = params.assignee;
      }
      if (params.assigned_by) {
        queryParams.assigned_by = params.assigned_by;
      }
      if (params.search) {
        queryParams.search = params.search;
      }
      if (params.ordering) {
        queryParams.ordering = params.ordering;
      }
      if (params.page) {
        queryParams.page = params.page;
      }
      if (params.page_size) {
        queryParams.page_size = params.page_size;
      }
    }

    let endpoint = '/api/work-management/tasks/';
    if (mode === 'assigned') {
      endpoint = '/api/work-management/tasks/my-tasks/';
    } else if (mode === 'assign') {
      endpoint = '/api/work-management/tasks/assigned-tasks/';
    }

    const response = await apiClient.get<any>(endpoint, {
      params: queryParams,
    });

    const dataPayload = response?.data || response;
    const results = dataPayload?.results || (Array.isArray(dataPayload) ? dataPayload : []);
    const count = dataPayload?.count !== undefined ? dataPayload.count : results.length;

    const mappedResults = results.map(mapBackendTaskToFrontend);
    return {
      results: mappedResults,
      count: count,
    };
  },

  exportTasks: async (
    params?: {
      status?: string;
      priority?: string;
      assignee?: number;
      assigned_to?: number;
      assigned_by?: number;
      search?: string;
      ordering?: string;
    },
    mode: 'all' | 'assigned' | 'assign' = 'all'
  ): Promise<Blob> => {
    // Map params for backend endpoint
    const queryParams: Record<string, any> = {};
    if (params?.search) queryParams.search = params.search.trim();
    if (params?.status && params.status !== 'All') {
      queryParams.status = mapStatusToBackend(params.status);
    }
    if (params?.priority && params.priority !== 'All') {
      queryParams.priority = mapPriorityToBackend(params.priority);
    }
    if (params?.assignee) queryParams.assigned_to = params.assignee;
    if (params?.assigned_to) queryParams.assigned_to = params.assigned_to;
    if (params?.assigned_by) queryParams.assigned_by = params.assigned_by;

    let scope = 'all';
    if (mode === 'assigned') scope = 'assigned_to_me';
    else if (mode === 'assign') scope = 'assigned_by_me';
    queryParams.scope = scope;

    try {
      const response = await apiClient.get<Blob>('/api/work-management/tasks/export/', {
        params: queryParams,
        responseType: 'blob',
        skipCache: true,
      });
      return response;
    } catch (backendError) {
      console.warn('Backend tasks export failed, falling back to client CSV generation:', backendError);

      const { results } = await taskService.getTasks(
        { ...params, page: 1, page_size: 10000 },
        mode
      );

      const escapeVal = (val: any) => {
        if (val === null || val === undefined) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      };

      const headers = [
        'Task ID',
        'Task Title',
        'Priority',
        'Status',
        'Type',
        'Category',
        'Assigned To',
        'Assigned By',
        'Start Date',
        'Due Date',
        'Completion Date',
        'Estimated Hours',
        'Related To',
        'Related To Type',
        'Description',
      ];

      const rows = results.map(t => [
        t.taskNumber || (t.id ? `TASK-${String(t.id).padStart(4, '0')}` : ''),
        t.title || '',
        t.priority || '',
        t.status || '',
        t.type || 'Task',
        t.category || '',
        typeof t.assignedTo === 'string' ? t.assignedTo : ((t.assignedTo as any)?.name || ''),
        typeof t.assignedBy === 'string' ? t.assignedBy : ((t.assignedBy as any)?.name || ''),
        t.startDate || '',
        t.dueDate || '',
        (t as any).completionDate || '',
        (t as any).estimatedHours || '',
        t.relatedTo || '',
        t.relatedToType || '',
        t.description || '',
      ]);

      const csvString = '\uFEFF' + [
        headers.map(escapeVal).join(','),
        ...rows.map(row => row.map(escapeVal).join(','))
      ].join('\r\n');

      return new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    }
  },

  getTaskById: async (id: string | number): Promise<Task> => {
    const response = await apiClient.get<any>(`/api/work-management/tasks/${id}/`);
    const dataPayload = response?.data || response;
    return mapBackendTaskToFrontend(dataPayload);
  },

  createTask: async (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'> & { assignedToId?: number }): Promise<Task> => {
    const serializedRemarks = JSON.stringify({
      type: task.type,
      category: task.category,
      relatedTo: task.relatedTo,
      relatedToType: task.relatedToType,
      userRemarks: '',
    });

    const payload: Record<string, any> = {
      title: task.title,
      description: task.description,
      priority: mapPriorityToBackend(task.priority),
      status: mapStatusToBackend(task.status),
      start_date: task.startDate || null,
      due_date: task.dueDate || null,
      estimated_hours: task.estimatedHours ? Number(task.estimatedHours) : null,
      remarks: serializedRemarks,
    };

    if (task.assignedToId) {
      payload.assigned_to = task.assignedToId;
      payload.assignees = [task.assignedToId];
    }

    const response = await apiClient.post<any>('/api/work-management/tasks/', payload);
    const dataPayload = response?.data || response;
    return mapBackendTaskToFrontend(dataPayload);
  },

  updateTask: async (id: string | number, task: Partial<Task> & { assignedToId?: number; assignmentId?: string | number }): Promise<Task> => {
    const queryParams: Record<string, any> = {};

    if (task.title !== undefined) queryParams.title = task.title;
    if (task.description !== undefined) queryParams.description = task.description;
    if (task.priority !== undefined) queryParams.priority = mapPriorityToBackend(task.priority);
    if (task.status !== undefined) queryParams.status = mapStatusToBackend(task.status);
    if (task.startDate !== undefined) queryParams.start_date = task.startDate;
    if (task.dueDate !== undefined) queryParams.due_date = task.dueDate;
    if (task.estimatedHours !== undefined) queryParams.estimated_hours = task.estimatedHours ? Number(task.estimatedHours) : null;

    // Check if we need to serialize frontend tags
    if (task.type || task.category || task.relatedTo || task.relatedToType) {
      queryParams.remarks = JSON.stringify({
        type: task.type || 'Task',
        category: task.category || 'Development',
        relatedTo: task.relatedTo || '',
        relatedToType: task.relatedToType || 'Project',
        userRemarks: '',
      });
    }

    if (task.assignedToId !== undefined) {
      queryParams.assigned_to = task.assignedToId || null;
      queryParams.assignees = task.assignedToId ? [task.assignedToId] : [];
    }

    const response = await apiClient.patch<any>(`/api/work-management/tasks/${id}/`, queryParams);
    const dataPayload = response?.data || response;
    return mapBackendTaskToFrontend(dataPayload);
  },

  deleteTask: async (id: string | number): Promise<void> => {
    await apiClient.delete(`/api/work-management/tasks/${id}/`);
  },

  addComment: async (taskId: string | number, comment: string): Promise<TaskComment> => {
    const response = await apiClient.post<any>('/api/work-management/comments/', {
      task: Number(taskId),
      comment,
    });
    const dataPayload = response?.data || response;
    return {
      id: String(dataPayload.id),
      user: dataPayload.user_detail?.display_name || dataPayload.user_detail?.username || `User ${dataPayload.user}`,
      content: dataPayload.comment,
      createdAt: dataPayload.created_at,
    };
  },

  getAssignments: async (params: { assigned_to?: number; status?: string; page: number; page_size?: number }): Promise<{ results: Task[]; count: number }> => {
    const queryParams: Record<string, any> = {
      page: params.page,
      page_size: params.page_size || 4,
    };
    if (params.assigned_to !== undefined && params.assigned_to !== null) {
      queryParams.assigned_to = params.assigned_to;
    }
    if (params.status) {
      queryParams.status = params.status;
    }

    const response = await apiClient.get<any>('/api/work-management/assignments/', {
      params: queryParams,
    });

    const dataPayload = response?.data || response;
    const results = dataPayload?.results || (Array.isArray(dataPayload) ? dataPayload : []);
    const count = dataPayload?.count !== undefined ? dataPayload.count : results.length;

    const mappedResults = await Promise.all(
      results.map(async (item: any) => {
        let bTask = item.task_detail || (typeof item.task === 'object' ? item.task : null);
        const taskIdNum = typeof item.task === 'number' || typeof item.task === 'string' ? item.task : null;

        if (!bTask && taskIdNum) {
          try {
            const taskResp = await apiClient.get<any>(`/api/work-management/tasks/${taskIdNum}/`);
            bTask = taskResp?.data || taskResp;
          } catch (e) {
            // Fallback if individual fetch fails
          }
        }

        if (bTask) {
          const mapped = mapBackendTaskToFrontend(bTask);
          mapped.assignmentId = String(item.id);
          mapped.status = mapStatusToFrontend(item.status);
          return mapped;
        }

        return {
          id: String(item.task || item.id),
          assignmentId: String(item.id),
          title: item.task_title || item.task_name || item.title || `Task #${item.task || item.id}`,
          type: 'Task',
          category: '',
          relatedTo: '',
          relatedToType: 'Project',
          assignedTo: item.assigned_to_detail
            ? (item.assigned_to_detail.display_name || `${item.assigned_to_detail.first_name || ''} ${item.assigned_to_detail.last_name || ''}`.trim() || item.assigned_to_detail.username)
            : '',
          assignedToId: item.assigned_to,
          priority: mapPriorityToFrontend(item.task_priority || (item.task && item.task.priority) || 'MEDIUM'),
          status: mapStatusToFrontend(item.status || (item.task && item.task.status)),
          tags: [],
          startDate: item.task_start_date || (item.task && item.task.start_date) || '',
          startTime: '',
          dueDate: item.task_due_date || (item.task && item.task.due_date) || '',
          dueTime: '',
          repeat: '',
          reminderEnabled: false,
          description: item.task_description || (item.task && item.task.description) || '',
          subtasks: [],
          comments: [],
          activities: [],
          createdAt: item.assigned_date || '',
          updatedAt: '',
        } as Task;
      })
    );

    return {
      results: mappedResults,
      count: count,
    };
  },

  updateAssignment: async (id: string | number, status: string): Promise<any> => {
    const taskStatus = mapStatusToBackend(status);
    try {
      const res = await apiClient.patch<any>(`/api/work-management/tasks/${id}/`, { status: taskStatus });
      return res?.data || res;
    } catch {
      const backendStatus = status === 'Pending' || status === 'PENDING' || status === 'To Do' || status === 'TO_DO' ? 'PENDING' :
                            status === 'Accepted' || status === 'ACCEPTED' || status === 'In Progress' || status === 'IN_PROGRESS' ? 'ACCEPTED' :
                            status === 'Rejected' || status === 'REJECTED' || status === 'Cancelled' || status === 'CANCELLED' ? 'REJECTED' :
                            status === 'Completed' || status === 'COMPLETED' ? 'COMPLETED' :
                            status;

      const response = await apiClient.patch<any>(`/api/work-management/assignments/${id}/`, {
        status: backendStatus,
      });
      return response?.data || response;
    }
  },
};
