import { create } from 'zustand';
import { Task } from '@/types/tasks';
import { taskService } from '@/services/taskService';

interface TaskState {
  tasks: Task[];
  isLoading: boolean;
  error: string | null;
  fetchTasks: (
    params?: {
      status?: string;
      priority?: string;
      assignee?: number;
      search?: string;
      ordering?: string;
      page?: number;
    },
    mode?: 'assigned' | 'assign'
  ) => Promise<void>;
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  updateTask: (id: string, updatedTask: Partial<Task>) => Promise<void>;
  addComment: (taskId: string, comment: string) => Promise<void>;
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  isLoading: false,
  error: null,

  fetchTasks: async (params, mode) => {
    set({ isLoading: true, error: null });
    try {
      const response = await taskService.getTasks(params, mode);
      set({ tasks: response.results, isLoading: false });
    } catch (err: any) {
      set({ error: err.message || 'Failed to fetch tasks', isLoading: false });
    }
  },

  addTask: async (taskData) => {
    set({ isLoading: true, error: null });
    try {
      const newTask = await taskService.createTask(taskData);
      set((state) => ({
        tasks: [newTask, ...state.tasks],
        isLoading: false,
      }));
    } catch (err: any) {
      set({ error: err.message || 'Failed to add task', isLoading: false });
      throw err;
    }
  },

  deleteTask: async (id) => {
    set({ isLoading: true, error: null });
    try {
      await taskService.deleteTask(id);
      set((state) => ({
        tasks: state.tasks.filter((t) => t.id !== id),
        isLoading: false,
      }));
    } catch (err: any) {
      set({ error: err.message || 'Failed to delete task', isLoading: false });
      throw err;
    }
  },

  updateTask: async (id, updatedTask) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await taskService.updateTask(id, updatedTask);
      set((state) => ({
        tasks: state.tasks.map((t) => (t.id === id ? updated : t)),
        isLoading: false,
      }));
    } catch (err: any) {
      set({ error: err.message || 'Failed to update task', isLoading: false });
      throw err;
    }
  },

  addComment: async (taskId, commentContent) => {
    try {
      const newComment = await taskService.addComment(taskId, commentContent);
      set((state) => ({
        tasks: state.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                comments: [...(t.comments || []), newComment],
              }
            : t
        ),
      }));
    } catch (err: any) {
      set({ error: err.message || 'Failed to add comment' });
      throw err;
    }
  },
}));
