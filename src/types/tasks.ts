export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  assignedTo?: string;
  dueDate?: string;
}

export interface TaskComment {
  id: string;
  user: string;
  avatarUrl?: string;
  content: string;
  createdAt: string;
}

export interface TaskActivity {
  id: string;
  type: string;
  details: string;
  date: string;
  user: string;
}

export interface Task {
  id: string;
  taskNumber?: string;
  assignmentId?: string | number;
  title: string;
  type: 'Call' | 'Email' | 'Meeting' | 'Task';
  category: string;
  relatedTo: string;
  relatedToType: 'Company' | 'Lead' | 'Contact' | 'Deal' | 'Project';
  assignedTo: string;
  assignedToId?: number;
  assignedBy?: string;
  assignedById?: number;
  assignedDate?: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  status: 'TO_DO' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'To Do' | 'In Progress' | 'Completed' | 'Cancelled' | 'Pending' | 'PENDING' | 'Accepted' | 'ACCEPTED' | 'Rejected' | 'REJECTED';
  tags: string[];
  remarks?: string;
  
  // Schedule
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:MM
  repeat: string;

  // Reminders
  reminderEnabled: boolean;
  reminderDate?: string;
  reminderTime?: string;
  reminderRepeat?: string;

  description: string;
  subtasks: Subtask[];
  comments: TaskComment[];
  activities: TaskActivity[];

  relatedItems?: {
    company?: string;
    deal?: string;
    contact?: string;
    project?: string;
  };
  
  estimatedHours?: string;
  overdueByDays?: number;
  project?: string;
  assignedPhoto?: string;
  
  createdAt: string;
  updatedAt: string;
}
