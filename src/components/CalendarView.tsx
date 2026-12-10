import { useState, useMemo, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  Search, 
  Calendar as CalendarIcon, 
  User, 
  Trash2, 
  Edit3, 
  Info, 
  ArrowRight, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  FileText, 
  Anchor, 
  ListTodo, 
  Tag, 
  Filter, 
  Layers, 
  X,
  TrendingUp,
  MapPin,
  Package
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter 
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { calendarService } from '@/services/calendarService';
import { taskService } from '@/services/taskService';

const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  desc: string;
  type: 'task' | 'shipment' | 'schedule' | 'document';
  
  // Tasks
  assignee?: string;
  priority?: 'High' | 'Medium' | 'Low';
  taskStatus?: 'To Do' | 'In Progress' | 'Completed' | 'Cancelled';
  
  // Shipments
  vessel?: string;
  origin?: string;
  destination?: string;
  shipmentStatus?: 'Departed' | 'In Transit' | 'Delayed' | 'Arrived';
  
  // Schedules
  partner?: string;
  items?: string;
  qty?: string;
  scheduleStatus?: 'Approved' | 'Pending Supplier' | 'Shipped';
  
  // Documents
  docType?: 'Customs Declaration' | 'Letter of Credit' | 'Invoice' | 'Import License';
  docStatus?: 'Approved' | 'Pending Signature' | 'Pending Approval' | 'Expired';
}

interface CalendarViewProps {
  title: string;
}

function getInitialEvents(type: 'task' | 'shipment' | 'schedule' | 'document', year: number, month: number): CalendarEvent[] {
  const formatWithDay = (day: number) => {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  if (type === 'shipment') {
    return [
      {
        id: 'sh1',
        title: 'MSCU982181 (ETD)',
        date: formatWithDay(8),
        desc: 'Electronics consignment under LC-390. Main customs check cleared.',
        type: 'shipment',
        vessel: 'MSC Stella',
        origin: 'Shanghai',
        destination: 'Rotterdam',
        shipmentStatus: 'Departed'
      },
      {
        id: 'sh2',
        title: 'MAERSK-KENSINGTON (ETA)',
        date: formatWithDay(14),
        desc: 'Raw steel coils delivery for construction project.',
        type: 'shipment',
        vessel: 'Maersk Kensington',
        origin: 'Hamburg',
        destination: 'New York',
        shipmentStatus: 'In Transit'
      },
      {
        id: 'sh3',
        title: 'CMA-CGM-APAL (ETA)',
        date: formatWithDay(22),
        desc: 'Medical supply items delay at Port of Singapore due to congestion.',
        type: 'shipment',
        vessel: 'CMA CGM Opal',
        origin: 'Singapore',
        destination: 'Rotterdam',
        shipmentStatus: 'Delayed'
      },
      {
        id: 'sh4',
        title: 'COSCO-SHIPPING (ETA)',
        date: formatWithDay(28),
        desc: 'Consumer retail stock for stores. Ready for delivery check.',
        type: 'shipment',
        vessel: 'Cosco Shipping',
        origin: 'Shenzhen',
        destination: 'Long Beach',
        shipmentStatus: 'Arrived'
      }
    ];
  } else if (type === 'schedule') {
    return [
      {
        id: 's1',
        title: 'SCH-409 (iGrid Stores)',
        date: formatWithDay(10),
        desc: 'Scheduled delivery to Main warehouse. Driver contact: +1 (555) 0192.',
        type: 'schedule',
        partner: 'iGrid Stores',
        items: 'Steel Rods, Solar Panels',
        qty: '500 units',
        scheduleStatus: 'Approved'
      },
      {
        id: 's2',
        title: 'SCH-102 (Indra Supplies)',
        date: formatWithDay(15),
        desc: 'Awaiting supplier confirmation of raw microprocessors.',
        type: 'schedule',
        partner: 'Indra Supplies',
        items: 'Microprocessors',
        qty: '1200 units',
        scheduleStatus: 'Pending Supplier'
      },
      {
        id: 's3',
        title: 'SCH-890 (Muthu Agency)',
        date: formatWithDay(24),
        desc: 'Shipped via local freight carrier. Track ID: MUT-4091A.',
        type: 'schedule',
        partner: 'Muthu Agency',
        items: 'Copper Wiring',
        qty: '3000 meters',
        scheduleStatus: 'Shipped'
      }
    ];
  } else if (type === 'document') {
    return [
      {
        id: 'd1',
        title: 'Custom Dec - SH-882',
        date: formatWithDay(5),
        desc: 'Approved by port authorities. Standard customs clearance.',
        type: 'document',
        docType: 'Customs Declaration',
        docStatus: 'Approved'
      },
      {
        id: 'd2',
        title: 'LC-901 Expiry',
        date: formatWithDay(18),
        desc: 'Need financial director signature and compliance audit.',
        type: 'document',
        docType: 'Letter of Credit',
        docStatus: 'Pending Signature'
      },
      {
        id: 'd3',
        title: 'INV-2026-089 Due',
        date: formatWithDay(25),
        desc: 'Invoice payment due for agency logistics and transport.',
        type: 'document',
        docType: 'Invoice',
        docStatus: 'Pending Approval'
      }
    ];
  } else {
    return [
      {
        id: 't1',
        title: 'Setup Redis Cache',
        date: formatWithDay(12),
        desc: 'Configure cluster redis for session storage and caching.',
        type: 'task',
        assignee: 'Carlos Martinez',
        priority: 'High',
        taskStatus: 'Completed'
      },
      {
        id: 't2',
        title: 'Implement OAuth Login',
        date: formatWithDay(15),
        desc: 'Integrate Microsoft AD and Google OAuth2 login flow.',
        type: 'task',
        assignee: 'Carlos Martinez, Rani Javaji',
        priority: 'High',
        taskStatus: 'In Progress'
      },
      {
        id: 't3',
        title: 'Trading Module Audit Log',
        date: formatWithDay(20),
        desc: 'Add timeline activity audits for all trading workflow events.',
        type: 'task',
        assignee: 'Sarah Jenkins',
        priority: 'Medium',
        taskStatus: 'To Do'
      },
      {
        id: 't4',
        title: 'Upgrade Tailwind to v4',
        date: formatWithDay(28),
        desc: 'Upgrade @tailwindcss/vite plugin and core styling configuration.',
        type: 'task',
        assignee: 'Carlos Martinez',
        priority: 'Low',
        taskStatus: 'Completed'
      },
      {
        id: 't5',
        title: 'Optimize Store Inventory Speed',
        date: formatWithDay(22),
        desc: 'Implement paginated fetches and index optimizations on SQL.',
        type: 'task',
        assignee: 'Rani Javaji',
        priority: 'Medium',
        taskStatus: 'To Do'
      }
    ];
  }
}

export function CalendarView({ title }: CalendarViewProps) {
  const { primaryColor } = useStore();
  
  // Detect Calendar Type based on Title
  const calendarType = useMemo<'task' | 'shipment' | 'schedule' | 'document'>(() => {
    const t = title.toLowerCase();
    if (t.includes('shipment')) return 'shipment';
    if (t.includes('schedule')) return 'schedule';
    if (t.includes('document') || t.includes('doc')) return 'document';
    return 'task';
  }, [title]);

  // Date navigation states
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Load stateful events
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshEvents = async () => {
    setLoading(true);
    try {
      const fromDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
      const toDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(new Date(year, month + 1, 0).getDate()).padStart(2, '0')}`;
      
      let fetchedEvents: CalendarEvent[] = [];
      const params = { type: 0, fromDate, toDate };
      
      if (calendarType === 'schedule') {
        fetchedEvents = await calendarService.getShipmentSchedules(params);
      } else if (calendarType === 'shipment') {
        fetchedEvents = await calendarService.getShipments(params);
      } else if (calendarType === 'document') {
        fetchedEvents = await calendarService.getDocumentation(params);
      } else {
        fetchedEvents = await calendarService.getTasks(fromDate, toDate);
      }
      
      setEvents(fetchedEvents);
    } catch (err) {
      console.error('Error fetching calendar events:', err);
      // Fall back to mock data
      setEvents(getInitialEvents(calendarType, year, month));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshEvents();
  }, [calendarType, year, month]);

  // Calendar View Toggles
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day' | 'list'>('month');
  const [selectedDayString, setSelectedDayString] = useState<string>(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  
  // Type-specific filters
  const [taskPriorityFilter, setTaskPriorityFilter] = useState<string>('all');
  const [taskStatusFilter, setTaskStatusFilter] = useState<string>('all');
  const [shipmentStatusFilter, setShipmentStatusFilter] = useState<string>('all');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState<string>('all');
  const [docTypeFilter, setDocTypeFilter] = useState<string>('all');
  const [docStatusFilter, setDocStatusFilter] = useState<string>('all');

  // Mobile Sidebar / Filters Collapse State
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchQuery) count++;
    if (taskPriorityFilter !== 'all') count++;
    if (taskStatusFilter !== 'all') count++;
    if (shipmentStatusFilter !== 'all') count++;
    if (scheduleStatusFilter !== 'all') count++;
    if (docTypeFilter !== 'all') count++;
    if (docStatusFilter !== 'all') count++;
    return count;
  }, [searchQuery, taskPriorityFilter, taskStatusFilter, shipmentStatusFilter, scheduleStatusFilter, docTypeFilter, docStatusFilter]);

  const getEventDotColor = (event: CalendarEvent) => {
    if (calendarType === 'task') {
      return event.priority === 'High' ? '#f43f5e' : event.priority === 'Medium' ? '#f59e0b' : '#94a3b8';
    }
    if (calendarType === 'shipment') {
      return event.shipmentStatus === 'Arrived' ? '#10b981' : event.shipmentStatus === 'Delayed' ? '#f43f5e' : '#3b82f6';
    }
    if (calendarType === 'schedule') {
      return event.scheduleStatus === 'Approved' ? '#10b981' : event.scheduleStatus === 'Shipped' ? '#6366f1' : '#f59e0b';
    }
    return event.docStatus === 'Approved' ? '#10b981' : event.docStatus === 'Expired' ? '#f43f5e' : '#3b82f6';
  };

  // Form / Dialog States
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');

  // Form Fields State
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formDesc, setFormDesc] = useState('');
  // Task specific fields
  const [formAssignee, setFormAssignee] = useState('');
  const [formPriority, setFormPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [formTaskStatus, setFormTaskStatus] = useState<'To Do' | 'In Progress' | 'Completed' | 'Cancelled'>('To Do');
  // Shipment specific fields
  const [formVessel, setFormVessel] = useState('');
  const [formOrigin, setFormOrigin] = useState('');
  const [formDestination, setFormDestination] = useState('');
  const [formShipmentStatus, setFormShipmentStatus] = useState<'Departed' | 'In Transit' | 'Delayed' | 'Arrived'>('In Transit');
  // Schedule specific fields
  const [formPartner, setFormPartner] = useState('');
  const [formItems, setFormItems] = useState('');
  const [formQty, setFormQty] = useState('');
  const [formScheduleStatus, setFormScheduleStatus] = useState<'Approved' | 'Pending Supplier' | 'Shipped'>('Approved');
  // Document specific fields
  const [formDocType, setFormDocType] = useState<'Customs Declaration' | 'Letter of Credit' | 'Invoice' | 'Import License'>('Invoice');
  const [formDocStatus, setFormDocStatus] = useState<'Approved' | 'Pending Signature' | 'Pending Approval' | 'Expired'>('Pending Approval');

  // Date Logic Helpers
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    // getDay returns 0 for Sunday, 1 for Monday etc.
    // Adjust so Monday is 0
    const startDayIndex = (firstDayOfMonth.getDay() + 6) % 7;
    
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    
    interface CalendarCell {
      date: Date;
      isCurrentMonth: boolean;
      dateString: string;
      dayNumber: number;
    }
    const cells: CalendarCell[] = [];
    
    // Prev Month Padding
    for (let i = startDayIndex - 1; i >= 0; i--) {
      const prevDate = new Date(year, month - 1, daysInPrevMonth - i);
      const mStr = String(prevDate.getMonth() + 1).padStart(2, '0');
      const dStr = String(prevDate.getDate()).padStart(2, '0');
      cells.push({
        date: prevDate,
        isCurrentMonth: false,
        dateString: `${prevDate.getFullYear()}-${mStr}-${dStr}`,
        dayNumber: prevDate.getDate()
      });
    }
    
    // Current Month
    for (let i = 1; i <= daysInMonth; i++) {
      const currDate = new Date(year, month, i);
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(i).padStart(2, '0');
      cells.push({
        date: currDate,
        isCurrentMonth: true,
        dateString: `${year}-${mStr}-${dStr}`,
        dayNumber: i
      });
    }
    
    // Next Month Padding (exactly 42 cells)
    const remainingCells = 42 - cells.length;
    for (let i = 1; i <= remainingCells; i++) {
      const nextDate = new Date(year, month + 1, i);
      const mStr = String(nextDate.getMonth() + 1).padStart(2, '0');
      const dStr = String(i).padStart(2, '0');
      cells.push({
        date: nextDate,
        isCurrentMonth: false,
        dateString: `${nextDate.getFullYear()}-${mStr}-${dStr}`,
        dayNumber: i
      });
    }
    
    return cells;
  }, [year, month]);

  const monthNames = [
    'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];

  // Navigation handlers
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleGoToday = () => {
    const today = new Date();
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    setSelectedDayString(`${y}-${m}-${d}`);
  };

  // Filter logic
  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      // Basic Search filter
      const matchesSearch = 
        e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.desc.toLowerCase().includes(searchQuery.toLowerCase());
      
      if (!matchesSearch) return false;

      // Specialization filters
      if (calendarType === 'task') {
        const matchesPriority = taskPriorityFilter === 'all' || e.priority === taskPriorityFilter;
        const matchesStatus = taskStatusFilter === 'all' || e.taskStatus === taskStatusFilter;
        return matchesPriority && matchesStatus;
      }
      if (calendarType === 'shipment') {
        const matchesStatus = shipmentStatusFilter === 'all' || e.shipmentStatus === shipmentStatusFilter;
        return matchesStatus;
      }
      if (calendarType === 'schedule') {
        const matchesStatus = scheduleStatusFilter === 'all' || e.scheduleStatus === scheduleStatusFilter;
        return matchesStatus;
      }
      if (calendarType === 'document') {
        const matchesType = docTypeFilter === 'all' || e.docType === docTypeFilter;
        const matchesStatus = docStatusFilter === 'all' || e.docStatus === docStatusFilter;
        return matchesType && matchesStatus;
      }

      return true;
    });
  }, [events, calendarType, searchQuery, taskPriorityFilter, taskStatusFilter, shipmentStatusFilter, scheduleStatusFilter, docTypeFilter, docStatusFilter]);

  // Aggregate stats calculation
  const stats = useMemo(() => {
    const total = filteredEvents.length;
    if (calendarType === 'task') {
      const completed = filteredEvents.filter(e => e.taskStatus === 'Completed').length;
      const inProgress = filteredEvents.filter(e => e.taskStatus === 'In Progress').length;
      const todo = filteredEvents.filter(e => e.taskStatus === 'To Do').length;
      return { total, metric1: completed, label1: 'Completed', metric2: inProgress, label2: 'In Progress', metric3: todo, label3: 'To Do' };
    }
    if (calendarType === 'shipment') {
      const arrived = filteredEvents.filter(e => e.shipmentStatus === 'Arrived').length;
      const inTransit = filteredEvents.filter(e => e.shipmentStatus === 'In Transit').length;
      const delayed = filteredEvents.filter(e => e.shipmentStatus === 'Delayed').length;
      return { total, metric1: arrived, label1: 'Arrived', metric2: inTransit, label2: 'In Transit', metric3: delayed, label3: 'Delayed' };
    }
    if (calendarType === 'schedule') {
      const approved = filteredEvents.filter(e => e.scheduleStatus === 'Approved').length;
      const shipped = filteredEvents.filter(e => e.scheduleStatus === 'Shipped').length;
      const pending = filteredEvents.filter(e => e.scheduleStatus === 'Pending Supplier').length;
      return { total, metric1: approved, label1: 'Approved', metric2: shipped, label2: 'Shipped', metric3: pending, label3: 'Pending Supp.' };
    }
    // Document
    const approved = filteredEvents.filter(e => e.docStatus === 'Approved').length;
    const pendingSig = filteredEvents.filter(e => e.docStatus === 'Pending Signature').length;
    const expired = filteredEvents.filter(e => e.docStatus === 'Expired').length;
    return { total, metric1: approved, label1: 'Approved', metric2: pendingSig, label2: 'Pending Sig', metric3: expired, label3: 'Expired' };
  }, [filteredEvents, calendarType]);

  // Map events to date strings for quick grid lookup
  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    filteredEvents.forEach(e => {
      if (!map[e.date]) {
        map[e.date] = [];
      }
      map[e.date].push(e);
    });
    return map;
  }, [filteredEvents]);

  // Handle opening view details dialog
  const handleOpenDetails = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setIsDetailOpen(true);
  };

  // Reset form fields
  const resetForm = () => {
    setFormTitle('');
    setFormDate('');
    setFormDesc('');
    setFormAssignee('');
    setFormPriority('Medium');
    setFormTaskStatus('To Do');
    setFormVessel('');
    setFormOrigin('');
    setFormDestination('');
    setFormShipmentStatus('In Transit');
    setFormPartner('');
    setFormItems('');
    setFormQty('');
    setFormScheduleStatus('Approved');
    setFormDocType('Invoice');
    setFormDocStatus('Pending Approval');
  };

  // Open Create Dialog
  const handleOpenCreate = (dateStr?: string) => {
    resetForm();
    setFormMode('create');
    setFormDate(dateStr || `${year}-${String(month + 1).padStart(2, '0')}-01`);
    setIsFormOpen(true);
  };

  // Open Edit Dialog
  const handleOpenEdit = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setFormMode('edit');
    setFormTitle(event.title);
    setFormDate(event.date);
    setFormDesc(event.desc);
    
    if (calendarType === 'task') {
      setFormAssignee(event.assignee || '');
      setFormPriority(event.priority || 'Medium');
      setFormTaskStatus(event.taskStatus || 'To Do');
    } else if (calendarType === 'shipment') {
      setFormVessel(event.vessel || '');
      setFormOrigin(event.origin || '');
      setFormDestination(event.destination || '');
      setFormShipmentStatus(event.shipmentStatus || 'In Transit');
    } else if (calendarType === 'schedule') {
      setFormPartner(event.partner || '');
      setFormItems(event.items || '');
      setFormQty(event.qty || '');
      setFormScheduleStatus(event.scheduleStatus || 'Approved');
    } else if (calendarType === 'document') {
      setFormDocType(event.docType || 'Invoice');
      setFormDocStatus(event.docStatus || 'Pending Approval');
    }
    
    setIsDetailOpen(false);
    setIsFormOpen(true);
  };

  // Form Submit Handler (Create/Edit)
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error('Title is required');
      return;
    }
    if (!formDate) {
      toast.error('Date is required');
      return;
    }

    const toastId = toast.loading(formMode === 'create' ? 'Saving event...' : 'Updating event...');
    try {
      if (formMode === 'create') {
        if (calendarType === 'task') {
          await taskService.createTask({
            title: formTitle,
            type: 'Task',
            category: 'General',
            relatedTo: 'General Tasks',
            relatedToType: 'Project',
            assignedTo: formAssignee || 'Unassigned',
            priority: formPriority,
            status: formTaskStatus,
            tags: [],
            startDate: formDate,
            startTime: '09:00 AM',
            dueDate: formDate,
            dueTime: '06:00 PM',
            repeat: 'Does not repeat',
            reminderEnabled: false,
            description: formDesc,
            subtasks: [],
            comments: [],
            activities: []
          });
          toast.success('Task created successfully', { id: toastId });
          await refreshEvents();
        } else {
          const newEvent: CalendarEvent = {
            id: Date.now().toString(),
            title: formTitle,
            date: formDate,
            desc: formDesc,
            type: calendarType,
            ...(calendarType === 'shipment' && {
              vessel: formVessel,
              origin: formOrigin,
              destination: formDestination,
              shipmentStatus: formShipmentStatus
            }),
            ...(calendarType === 'schedule' && {
              partner: formPartner,
              items: formItems,
              qty: formQty,
              scheduleStatus: formScheduleStatus
            }),
            ...(calendarType === 'document' && {
              docType: formDocType,
              docStatus: formDocStatus
            })
          };
          setEvents(prev => [...prev, newEvent]);
          toast.success('Event added to calendar', { id: toastId });
        }
      } else {
        if (!selectedEvent) {
          toast.dismiss(toastId);
          return;
        }

        if (calendarType === 'task') {
          await taskService.updateTask(selectedEvent.id, {
            title: formTitle,
            assignedTo: formAssignee,
            priority: formPriority,
            status: formTaskStatus,
            description: formDesc,
            dueDate: formDate
          });
          toast.success('Task updated successfully', { id: toastId });
          await refreshEvents();
        } else {
          setEvents(prev => prev.map(evt => evt.id === selectedEvent.id ? {
            ...evt,
            title: formTitle,
            date: formDate,
            desc: formDesc,
            ...(calendarType === 'shipment' && {
              vessel: formVessel,
              origin: formOrigin,
              destination: formDestination,
              shipmentStatus: formShipmentStatus
            }),
            ...(calendarType === 'schedule' && {
              partner: formPartner,
              items: formItems,
              qty: formQty,
              scheduleStatus: formScheduleStatus
            }),
            ...(calendarType === 'document' && {
              docType: formDocType,
              docStatus: formDocStatus
            })
          } : evt));
          toast.success('Calendar event updated', { id: toastId });
        }
      }

      setIsFormOpen(false);
      resetForm();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save event', { id: toastId });
    }
  };

  // Delete event handler
  const handleDeleteEvent = async (id: string) => {
    const toastId = toast.loading('Removing event...');
    try {
      if (calendarType === 'task') {
        await taskService.deleteTask(id);
        toast.success('Task deleted successfully', { id: toastId });
        await refreshEvents();
      } else {
        setEvents(prev => prev.filter(e => e.id !== id));
        toast.success('Event removed from calendar', { id: toastId });
      }
      setIsDetailOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete event', { id: toastId });
    }
  };

  // Render styled tags inside calendar cells
  const getEventStyle = (event: CalendarEvent) => {
    if (calendarType === 'task') {
      switch (event.priority) {
        case 'High': return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200/50 dark:border-rose-800/50';
        case 'Medium': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200/50 dark:border-amber-800/50';
        case 'Low': return 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200/50 dark:border-slate-700/50';
        default: return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border-indigo-200/50 dark:border-indigo-800/50';
      }
    }
    if (calendarType === 'shipment') {
      switch (event.shipmentStatus) {
        case 'Arrived': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200/50 dark:border-emerald-800/50';
        case 'In Transit': return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border-indigo-200/50 dark:border-indigo-800/50';
        case 'Delayed': return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200/50 dark:border-rose-800/50';
        case 'Departed': return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200/50 dark:border-blue-800/50';
        default: return 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200/50 dark:border-slate-700/50';
      }
    }
    if (calendarType === 'schedule') {
      switch (event.scheduleStatus) {
        case 'Approved': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200/50 dark:border-emerald-800/50';
        case 'Shipped': return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border-indigo-200/50 dark:border-indigo-800/50';
        case 'Pending Supplier': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200/50 dark:border-amber-800/50';
        default: return 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200/50 dark:border-slate-700/50';
      }
    }
    // Document Type Colors
    switch (event.docStatus) {
      case 'Approved': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200/50 dark:border-emerald-800/50';
      case 'Pending Signature': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200/50 dark:border-amber-800/50';
      case 'Pending Approval': return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200/50 dark:border-blue-800/50';
      case 'Expired': return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200/50 dark:border-rose-800/50';
      default: return 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200/50 dark:border-slate-700/50';
    }
  };

  const getSystemTodayString = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const systemTodayStr = getSystemTodayString();

  // Reset all filters helper
  const handleClearFilters = () => {
    setSearchQuery('');
    setTaskPriorityFilter('all');
    setTaskStatusFilter('all');
    setShipmentStatusFilter('all');
    setScheduleStatusFilter('all');
    setDocTypeFilter('all');
    setDocStatusFilter('all');
    toast.success('Filters cleared');
  };

  return (
    <div className="max-w-[1600px] mx-auto space-y-4 sm:space-y-6 px-3 sm:px-6 py-4 sm:py-6 bg-slate-50 dark:bg-slate-950 min-h-screen text-left">
      
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-400">Calendars</BreadcrumbPage>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-200">{title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 items-start">
        {/* 1. Sidebar - Left Panel */}
        <div className="w-full lg:w-[320px] bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 sm:space-y-6 flex-shrink-0">
          
          {/* Module Title & Mobile Filter Toggle */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                {calendarType === 'task' && <ListTodo className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />}
                {calendarType === 'shipment' && <Anchor className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />}
                {calendarType === 'schedule' && <Clock className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />}
                {calendarType === 'document' && <FileText className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />}
                <span className="truncate">{title}</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 sm:mt-1 dark:text-slate-500 font-medium">
                Comprehensive planning & tracking dashboard
              </p>
            </div>

            {/* Mobile Toggle Button (Visible on < lg screens) */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
              className="lg:hidden h-8 px-2.5 sm:px-3 text-xs font-bold rounded-xl flex items-center gap-1.5 ml-auto cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{isMobileFiltersOpen ? 'Hide Filters' : 'Filters & Legend'}</span>
              {activeFilterCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </div>

          {/* Quick Summary Stats Widget */}
          <div className="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-950 p-3 sm:p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/40">
            <div className="text-center">
              <div className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-200">{stats.total}</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Total</div>
            </div>
            <div className="text-center border-x border-slate-200/60 dark:border-slate-800">
              <div className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">{stats.metric1}</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider truncate px-0.5">{stats.label1}</div>
            </div>
            <div className="text-center">
              <div className="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400">{stats.metric2}</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider truncate px-0.5">{stats.label2}</div>
            </div>
          </div>

          {/* Collapsible section on mobile, always visible on lg */}
          <div className={cn("space-y-4 sm:space-y-6 pt-1", !isMobileFiltersOpen && "hidden lg:block")}>
            {/* Search */}
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Search Events</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input 
                  placeholder="Search by title..." 
                  className="pl-9 h-9 text-xs bg-slate-50 dark:bg-slate-850 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 placeholder:text-slate-400 font-semibold"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Filters */}
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1">
                  <Filter className="h-3 w-3" /> Filter Options
                </span>
                {(searchQuery || taskPriorityFilter !== 'all' || taskStatusFilter !== 'all' || shipmentStatusFilter !== 'all' || scheduleStatusFilter !== 'all' || docTypeFilter !== 'all' || docStatusFilter !== 'all') && (
                  <button 
                    onClick={handleClearFilters}
                    className="text-[9px] font-bold uppercase text-rose-500 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Render Filters dynamically based on calendar Type */}
              {calendarType === 'task' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-semibold text-slate-500">Priority</Label>
                    <Select value={taskPriorityFilter} onValueChange={(val) => setTaskPriorityFilter(val ?? 'all')}>
                      <SelectTrigger className="h-8.5 text-xs bg-slate-50 dark:bg-slate-850 border-0 font-medium">
                        <SelectValue placeholder="All Priorities" />
                      </SelectTrigger>
                      <SelectContent className="text-xs font-semibold">
                        <SelectItem value="all">All Priorities</SelectItem>
                        <SelectItem value="High">High</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="Low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[10px] font-semibold text-slate-500">Status</Label>
                    <Select value={taskStatusFilter} onValueChange={(val) => setTaskStatusFilter(val ?? 'all')}>
                      <SelectTrigger className="h-8.5 text-xs bg-slate-50 dark:bg-slate-850 border-0 font-medium">
                        <SelectValue placeholder="All Statuses" />
                      </SelectTrigger>
                      <SelectContent className="text-xs font-semibold">
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="To Do">To Do</SelectItem>
                        <SelectItem value="In Progress">In Progress</SelectItem>
                        <SelectItem value="Completed">Completed</SelectItem>
                        <SelectItem value="Cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {calendarType === 'shipment' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-semibold text-slate-500">Milestone Status</Label>
                    <Select value={shipmentStatusFilter} onValueChange={(val) => setShipmentStatusFilter(val ?? 'all')}>
                      <SelectTrigger className="h-8.5 text-xs bg-slate-50 dark:bg-slate-850 border-0 font-medium">
                        <SelectValue placeholder="All Milestones" />
                      </SelectTrigger>
                      <SelectContent className="text-xs font-semibold">
                        <SelectItem value="all">All Milestones</SelectItem>
                        <SelectItem value="Departed">Departed</SelectItem>
                        <SelectItem value="In Transit">In Transit</SelectItem>
                        <SelectItem value="Delayed">Delayed</SelectItem>
                        <SelectItem value="Arrived">Arrived</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {calendarType === 'schedule' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-semibold text-slate-500">Delivery Status</Label>
                    <Select value={scheduleStatusFilter} onValueChange={(val) => setScheduleStatusFilter(val ?? 'all')}>
                      <SelectTrigger className="h-8.5 text-xs bg-slate-50 dark:bg-slate-850 border-0 font-medium">
                        <SelectValue placeholder="All Schedules" />
                      </SelectTrigger>
                      <SelectContent className="text-xs font-semibold">
                        <SelectItem value="all">All Schedules</SelectItem>
                        <SelectItem value="Approved">Approved</SelectItem>
                        <SelectItem value="Pending Supplier">Pending Supplier</SelectItem>
                        <SelectItem value="Shipped">Shipped</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {calendarType === 'document' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-semibold text-slate-500">Document Category</Label>
                    <Select value={docTypeFilter} onValueChange={(val) => setDocTypeFilter(val ?? 'all')}>
                      <SelectTrigger className="h-8.5 text-xs bg-slate-50 dark:bg-slate-850 border-0 font-medium">
                        <SelectValue placeholder="All Categories" />
                      </SelectTrigger>
                      <SelectContent className="text-xs font-semibold">
                        <SelectItem value="all">All Categories</SelectItem>
                        <SelectItem value="Customs Declaration">Customs Declaration</SelectItem>
                        <SelectItem value="Letter of Credit">Letter of Credit</SelectItem>
                        <SelectItem value="Invoice">Invoice</SelectItem>
                        <SelectItem value="Import License">Import License</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[10px] font-semibold text-slate-500">Approval Status</Label>
                    <Select value={docStatusFilter} onValueChange={(val) => setDocStatusFilter(val ?? 'all')}>
                      <SelectTrigger className="h-8.5 text-xs bg-slate-50 dark:bg-slate-850 border-0 font-medium">
                        <SelectValue placeholder="All Statuses" />
                      </SelectTrigger>
                      <SelectContent className="text-xs font-semibold">
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="Approved">Approved</SelectItem>
                        <SelectItem value="Pending Signature">Pending Signature</SelectItem>
                        <SelectItem value="Pending Approval">Pending Approval</SelectItem>
                        <SelectItem value="Expired">Expired</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>

            {/* Legend */}
            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1">
                <Layers className="h-3.5 w-3.5" /> Color Legend
              </Label>
              <div className="space-y-2 text-xs">
                {calendarType === 'task' && (
                  <>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500/25 shrink-0" />
                      <span>High Priority Tasks</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm shadow-amber-500/25 shrink-0" />
                      <span>Medium Priority Tasks</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shadow-sm shadow-slate-400/25 shrink-0" />
                      <span>Low Priority Tasks</span>
                    </div>
                  </>
                )}

                {calendarType === 'shipment' && (
                  <>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/25 shrink-0" />
                      <span>Arrived Consignment</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-sm shadow-indigo-500/25 shrink-0" />
                      <span>In Transit</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-sm shadow-blue-500/25 shrink-0" />
                      <span>Departed Port</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500/25 shrink-0" />
                      <span>Delayed Cargo</span>
                    </div>
                  </>
                )}

                {calendarType === 'schedule' && (
                  <>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/25 shrink-0" />
                      <span>Approved Delivery</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-sm shadow-indigo-500/25 shrink-0" />
                      <span>Shipped Order</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm shadow-amber-500/25 shrink-0" />
                      <span>Pending Supplier</span>
                    </div>
                  </>
                )}

                {calendarType === 'document' && (
                  <>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/25 shrink-0" />
                      <span>Approved Document</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm shadow-amber-500/25 shrink-0" />
                      <span>Pending Signature</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-sm shadow-blue-500/25 shrink-0" />
                      <span>Pending Approval</span>
                    </div>
                    <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500/25 shrink-0" />
                      <span>Expired Status</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Global Action Banner */}
            <div className="bg-slate-50 dark:bg-slate-950 p-3.5 sm:p-4 rounded-xl text-xs space-y-2 border border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 relative overflow-hidden group">
              <div 
                className="absolute left-0 top-0 bottom-0 w-1 transition-all group-hover:w-1.5" 
                style={{ backgroundColor: primaryColor }}
              />
              <p className="font-semibold text-slate-600 dark:text-slate-350 flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 shrink-0" style={{ color: primaryColor }} /> Dynamic Integrations
              </p>
              <p className="leading-relaxed">Click any day cell on the calendar to log new actions directly, or click a card to review details.</p>
            </div>
          </div>
        </div>

        {/* 2. Main Calendar Workspace - Right Panel */}
        <div className="flex-1 w-full space-y-4 sm:space-y-6 min-w-0">
          
          {/* Workspace Toolbar */}
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-xs gap-3 sm:gap-4">
            
            {/* Navigation Controls */}
            <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={handleGoToday}
                  className="h-8 sm:h-8.5 px-2.5 sm:px-3 font-bold uppercase tracking-wider text-[10px] rounded-lg sm:rounded-xl hover:text-slate-900 dark:hover:text-white"
                >
                  Today
                </Button>
                <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg sm:rounded-xl h-8 sm:h-8.5 overflow-hidden">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={handlePrevMonth}
                    className="h-full w-8 rounded-none hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={handleNextMonth}
                    className="h-full w-8 rounded-none hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </Button>
                </div>
              </div>
              
              {/* Displaying Month and Year */}
              <div className="flex items-center gap-2 pl-1">
                <h3 className="font-extrabold text-sm sm:text-base tracking-tight text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  {monthNames[month]} {year}
                </h3>
                {loading && (
                  <svg className="animate-spin h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
              </div>
            </div>

            {/* Quick Actions & Toggles */}
            <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 w-full sm:w-auto">
              
              {/* View Mode Buttons */}
              <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800 items-center overflow-x-auto no-scrollbar">
                {(['month', 'week', 'day', 'list'] as const).map(mode => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    className={cn(
                      "text-[9px] sm:text-[10px] font-bold uppercase tracking-wider px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap",
                      viewMode === mode 
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs" 
                        : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                    )}
                    style={viewMode === mode ? { borderBottom: `2px solid ${primaryColor}` } : {}}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              {/* Direct Create Event Button */}
              <Button
                className="gap-1.5 h-8 sm:h-8.5 px-3 sm:px-4 shrink-0 transition-transform active:scale-95 text-white text-[10px] font-bold rounded-xl uppercase tracking-wider flex items-center shadow-xs cursor-pointer"
                style={{ backgroundColor: primaryColor }}
                onClick={() => handleOpenCreate()}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden xs:inline">Add Log</span>
                <span className="xs:hidden">Add</span>
              </Button>
            </div>
          </div>

          {/* 3. Render Calendar Data depending on selected ViewMode */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs">
            
            {/* A. Month View */}
            {viewMode === 'month' && (
              <div>
                {/* Day Headers (Mon - Sun) */}
                <div className="grid grid-cols-7 border-b border-slate-150 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60">
                  {daysOfWeek.map(day => (
                    <div 
                      key={day} 
                      className="text-center font-bold text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 py-2 sm:py-3 uppercase tracking-wider"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                {/* Day Cells Grid */}
                <div className="grid grid-cols-7 bg-slate-150 dark:bg-slate-800 gap-[1px]">
                  {calendarDays.map((cell, idx) => {
                    const dayEvents = eventsByDate[cell.dateString] || [];
                    const isToday = cell.dateString === systemTodayStr;
                    const isSelected = cell.dateString === selectedDayString;

                    return (
                      <div 
                        key={idx} 
                        onClick={() => {
                          setSelectedDayString(cell.dateString);
                          // Double tap or click on current selected to create new event on that date
                          if (isSelected) {
                            handleOpenCreate(cell.dateString);
                          }
                        }}
                        className={cn(
                          "min-h-[58px] sm:min-h-[95px] md:min-h-[125px] p-1 sm:p-2 relative bg-white dark:bg-slate-900 flex flex-col group cursor-pointer select-none transition-all hover:bg-slate-50/60 dark:hover:bg-slate-850/30",
                          !cell.isCurrentMonth && "bg-slate-50/30 dark:bg-slate-900/20 text-slate-350 dark:text-slate-650"
                        )}
                        style={isSelected ? { outline: `2.5px solid ${primaryColor}`, outlineOffset: '-2.5px', zIndex: 10 } : {}}
                      >
                        {/* Date Indicator Header */}
                        <div className="flex justify-between items-center mb-0.5 sm:mb-1">
                          <span 
                            className={cn(
                              "text-[10px] sm:text-xs font-bold font-mono h-5 w-5 sm:h-6 sm:w-6 rounded-full flex items-center justify-center transition-colors",
                              isToday && "text-white shadow-xs shadow-indigo-500/20",
                              !cell.isCurrentMonth && "text-slate-300 dark:text-slate-700"
                            )}
                            style={isToday ? { backgroundColor: primaryColor } : {}}
                          >
                            {cell.dayNumber}
                          </span>
                          
                          {/* Quick Add Plus button appearing on hover (desktop only) */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenCreate(cell.dateString);
                            }}
                            className="hidden sm:block opacity-0 group-hover:opacity-100 hover:scale-110 active:scale-95 p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-750 transition-all text-slate-500 dark:text-slate-400 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        {/* Mobile Dot Indicators (Visible on < sm screens) */}
                        <div className="flex sm:hidden flex-wrap gap-0.5 mt-0.5 justify-center w-full">
                          {dayEvents.slice(0, 3).map((event, i) => (
                            <span 
                              key={event.id || i}
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: getEventDotColor(event) }}
                            />
                          ))}
                          {dayEvents.length > 3 && (
                            <span className="text-[8px] font-bold text-slate-400 leading-none">
                              +{dayEvents.length - 3}
                            </span>
                          )}
                        </div>

                        {/* Desktop Cell Events List (Hidden on mobile) */}
                        <div className="hidden sm:block flex-1 space-y-1.5 overflow-y-auto max-h-[90px] pr-0.5 scrollbar-thin">
                          {dayEvents.map(event => (
                            <div
                              key={event.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDetails(event);
                              }}
                              className={cn(
                                "text-[10px] font-bold p-1 px-1.5 rounded border leading-tight transition-transform hover:scale-102 flex items-center justify-between",
                                getEventStyle(event)
                              )}
                            >
                              <span className="truncate pr-1">{event.title}</span>
                              
                              {/* Priority / Status indicator dot inside cell pills */}
                              <span 
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: getEventDotColor(event) }} 
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Mobile Selected Day Schedule Section (Visible on < sm screens) */}
                <div className="block sm:hidden border-t border-slate-150 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-950/40">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div>
                      <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <CalendarIcon className="w-3.5 h-3.5" style={{ color: primaryColor }} />
                        {new Date(selectedDayString + 'T00:00:00').toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {(eventsByDate[selectedDayString] || []).length} logged items
                      </span>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleOpenCreate(selectedDayString)}
                      className="h-7 px-2.5 text-[10px] font-bold rounded-lg text-white cursor-pointer"
                      style={{ backgroundColor: primaryColor }}
                    >
                      <Plus className="w-3 h-3 mr-1" /> Add
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    {(eventsByDate[selectedDayString] || []).map(event => (
                      <div
                        key={event.id}
                        onClick={() => handleOpenDetails(event)}
                        className={cn(
                          "p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer text-xs font-semibold active:scale-[0.98] transition-transform",
                          getEventStyle(event)
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold truncate">{event.title}</div>
                          {event.desc && <div className="text-[11px] opacity-75 truncate font-normal">{event.desc}</div>}
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                      </div>
                    ))}
                    {(!eventsByDate[selectedDayString] || eventsByDate[selectedDayString].length === 0) && (
                      <p className="text-[11px] text-slate-400 italic py-2 text-center">
                        No logs for this date. Tap &apos;Add&apos; to schedule an item.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* B. Week View */}
            {viewMode === 'week' && (
              <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-6">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest border-b pb-3 mb-4">
                  <CalendarIcon className="h-4 w-4" style={{ color: primaryColor }} /> Displaying active weeks scheduler
                </div>
                <div className="grid grid-cols-1 md:grid-cols-7 gap-3 sm:gap-4">
                  {daysOfWeek.map((dayName, index) => {
                    const currentDayVal = currentDate.getDate();
                    const weekDayDateObj = new Date(year, month, currentDayVal + index);
                    const mStr = String(weekDayDateObj.getMonth() + 1).padStart(2, '0');
                    const dStr = String(weekDayDateObj.getDate()).padStart(2, '0');
                    const dateStr = `${weekDayDateObj.getFullYear()}-${mStr}-${dStr}`;
                    
                    const dayEvents = eventsByDate[dateStr] || [];
                    const isToday = dateStr === systemTodayStr;

                    return (
                      <div 
                        key={dayName} 
                        onClick={() => handleOpenCreate(dateStr)}
                        className={cn(
                          "bg-slate-50 dark:bg-slate-950 p-3 sm:p-4 rounded-xl sm:rounded-2xl border min-h-[160px] sm:min-h-[220px] transition-all hover:shadow-md cursor-pointer relative flex flex-col justify-between group",
                          isToday && "ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-900"
                        )}
                        style={isToday ? { boxShadow: `0 0 0 2px ${primaryColor}` } : {}}
                      >
                        <div>
                          <div className="flex justify-between items-center border-b pb-2 mb-3 border-slate-200/50 dark:border-slate-800">
                            <span className="font-extrabold text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">
                              {dayName}
                            </span>
                            <span className={cn(
                              "text-xs font-mono font-bold w-5 h-5 rounded-full flex items-center justify-center",
                              isToday && "text-white"
                            )}
                            style={isToday ? { backgroundColor: primaryColor } : {}}
                            >
                              {weekDayDateObj.getDate()}
                            </span>
                          </div>

                          <div className="space-y-2">
                            {dayEvents.map(event => (
                              <div 
                                key={event.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenDetails(event);
                                }}
                                className={cn(
                                  "text-[10px] font-bold p-2 rounded-xl border leading-snug cursor-pointer",
                                  getEventStyle(event)
                                )}
                              >
                                {event.title}
                              </div>
                            ))}
                            {dayEvents.length === 0 && (
                              <div className="text-[10px] text-slate-350 dark:text-slate-700 italic text-center py-4 font-medium opacity-80 group-hover:opacity-100 transition-opacity">
                                No entries. Click to add.
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="opacity-0 group-hover:opacity-100 mt-2 text-[9px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition-opacity" style={{ color: primaryColor }}>
                          <Plus className="h-3 w-3" /> Add item
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* C. Day View */}
            {viewMode === 'day' && (
              <div className="p-3.5 sm:p-6">
                {(() => {
                  const dayEvents = eventsByDate[selectedDayString] || [];
                  const parsedDate = new Date(selectedDayString + 'T00:00:00');
                  const isToday = selectedDayString === systemTodayStr;

                  return (
                    <div className="space-y-4 sm:space-y-6">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-3 sm:pb-4 border-slate-100 dark:border-slate-850">
                        <div>
                          <h4 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-200">
                            {parsedDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                          </h4>
                          <p className="text-xs text-slate-400 mt-0.5 sm:mt-1 flex items-center gap-2 flex-wrap">
                            <span>Selected Day scheduler</span>
                            {isToday && (
                              <Badge 
                                className="text-[9px] font-bold px-2 py-0.5 rounded-full text-white" 
                                style={{ backgroundColor: primaryColor }}
                              >
                                TODAY
                              </Badge>
                            )}
                          </p>
                        </div>

                        <Button
                          size="sm"
                          className="w-full sm:w-auto text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 text-white shadow-xs cursor-pointer rounded-xl"
                          style={{ backgroundColor: primaryColor }}
                          onClick={() => handleOpenCreate(selectedDayString)}
                        >
                          <Plus className="h-3.5 w-3.5" /> Log Event on Day
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
                        <div className="lg:col-span-2 space-y-3">
                          <h5 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Scheduled Items</h5>
                          
                          {dayEvents.map(event => (
                            <div 
                              key={event.id}
                              onClick={() => handleOpenDetails(event)}
                              className={cn(
                                "p-3 sm:p-4 rounded-xl sm:rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 cursor-pointer transition-shadow hover:shadow-xs",
                                getEventStyle(event)
                              )}
                            >
                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="font-bold text-sm truncate">{event.title}</div>
                                <div className="text-xs opacity-80 leading-relaxed font-medium max-w-xl">{event.desc}</div>
                              </div>
                              <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
                                {calendarType === 'task' && event.assignee && (
                                  <span className="text-[10px] font-bold opacity-75 flex items-center gap-1">
                                    <User className="h-3 w-3" /> {event.assignee}
                                  </span>
                                )}
                                {calendarType === 'shipment' && event.vessel && (
                                  <span className="text-[10px] font-bold opacity-75 flex items-center gap-1">
                                    <Anchor className="h-3 w-3" /> {event.vessel}
                                  </span>
                                )}
                                {calendarType === 'schedule' && event.partner && (
                                  <span className="text-[10px] font-bold opacity-75 flex items-center gap-1">
                                    <User className="h-3 w-3" /> {event.partner}
                                  </span>
                                )}
                                <ArrowRight className="h-4 w-4 opacity-55" />
                              </div>
                            </div>
                          ))}

                          {dayEvents.length === 0 && (
                            <div className="text-center py-12 sm:py-16 bg-slate-50 dark:bg-slate-950 rounded-xl sm:rounded-2xl border border-dashed text-slate-400 dark:text-slate-600 font-semibold space-y-1">
                              <CalendarIcon className="h-8 sm:h-10 w-8 sm:w-10 text-slate-200 dark:text-slate-800 mx-auto mb-2" />
                              <p className="text-xs sm:text-sm">No logged items for this date.</p>
                              <button 
                                onClick={() => handleOpenCreate(selectedDayString)}
                                className="text-xs hover:underline mt-2 inline-block font-bold cursor-pointer"
                                style={{ color: primaryColor }}
                              >
                                Log one now
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Day Stats Details Panel */}
                        <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl sm:rounded-2xl border border-slate-100 dark:border-slate-850 space-y-3 sm:space-y-4 h-fit">
                          <h5 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Day Overview</h5>
                          <div className="space-y-2.5 sm:space-y-3">
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-slate-500 font-semibold">Total Logs:</span>
                              <span className="font-bold text-slate-800 dark:text-slate-200">{dayEvents.length}</span>
                            </div>
                            
                            {calendarType === 'task' && (
                              <>
                                <div className="flex justify-between items-center text-xs">
                                  <span className="text-slate-500 font-semibold">High Priority:</span>
                                  <span className="font-bold text-rose-600">{dayEvents.filter(e => e.priority === 'High').length}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                  <span className="text-slate-500 font-semibold">Completed:</span>
                                  <span className="font-bold text-emerald-600">{dayEvents.filter(e => e.taskStatus === 'Completed').length}</span>
                                </div>
                              </>
                            )}

                            {calendarType === 'shipment' && (
                              <>
                                <div className="flex justify-between items-center text-xs">
                                  <span className="text-slate-500 font-semibold">In Transit:</span>
                                  <span className="font-bold text-indigo-500">{dayEvents.filter(e => e.shipmentStatus === 'In Transit').length}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                  <span className="text-slate-500 font-semibold">Delayed:</span>
                                  <span className="font-bold text-rose-600">{dayEvents.filter(e => e.shipmentStatus === 'Delayed').length}</span>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* D. List / Agenda View */}
            {viewMode === 'list' && (
              <div className="p-3.5 sm:p-6">
                <div className="flex items-center justify-between border-b pb-3 mb-4 sm:mb-6 border-slate-100 dark:border-slate-850">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4" style={{ color: primaryColor }} /> Chronological Log Entries
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{filteredEvents.length} items matched</span>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  {filteredEvents
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                    .map(event => {
                      const eventDate = new Date(event.date + 'T00:00:00');
                      return (
                        <div 
                          key={event.id}
                          onClick={() => handleOpenDetails(event)}
                          className={cn(
                            "p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 cursor-pointer hover:shadow-xs transition-all",
                            getEventStyle(event)
                          )}
                        >
                          <div className="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                            {/* Left Date Ribbon */}
                            <div className="bg-white/60 dark:bg-slate-900/60 p-2 sm:p-2.5 rounded-xl border border-slate-200/40 dark:border-slate-800 text-center min-w-[58px] sm:min-w-[70px] shadow-xs font-semibold shrink-0">
                              <div className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                                {eventDate.toLocaleDateString('en-US', { month: 'short' })}
                              </div>
                              <div className="text-lg sm:text-xl font-bold font-mono text-slate-800 dark:text-slate-200 leading-none mt-1">
                                {eventDate.getDate()}
                              </div>
                            </div>

                            {/* Event Text */}
                            <div className="space-y-1 min-w-0 flex-1 text-left">
                              <h4 className="font-extrabold text-slate-800 dark:text-slate-200 text-sm truncate">
                                {event.title}
                              </h4>
                              <p className="text-xs opacity-75 font-medium leading-relaxed max-w-xl line-clamp-2">{event.desc}</p>
                            </div>
                          </div>

                          {/* Right Detail Tags */}
                          <div className="flex flex-wrap items-center gap-2 sm:gap-3 pl-0 sm:pl-[74px] md:pl-0">
                            {calendarType === 'task' && (
                              <>
                                {event.assignee && (
                                  <Badge variant="outline" className="bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold px-2 py-0.5 rounded-lg text-slate-600 dark:text-slate-350 border-slate-200/50">
                                    <User className="h-3 w-3 mr-1" /> {event.assignee}
                                  </Badge>
                                )}
                                <Badge variant="outline" className="bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold px-2 py-0.5 rounded-lg text-slate-600 dark:text-slate-350 border-slate-200/50">
                                  Status: {event.taskStatus}
                                </Badge>
                              </>
                            )}

                            {calendarType === 'shipment' && (
                              <>
                                {event.vessel && (
                                  <Badge variant="outline" className="bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold px-2 py-0.5 rounded-lg text-slate-600 dark:text-slate-350 border-slate-200/50">
                                    <Anchor className="h-3 w-3 mr-1" /> {event.vessel}
                                  </Badge>
                                )}
                                <Badge variant="outline" className="bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold px-2 py-0.5 rounded-lg text-slate-600 dark:text-slate-350 border-slate-200/50">
                                  Route: {event.origin} &rarr; {event.destination}
                                </Badge>
                              </>
                            )}

                            {calendarType === 'schedule' && (
                              <>
                                {event.partner && (
                                  <Badge variant="outline" className="bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold px-2 py-0.5 rounded-lg text-slate-600 dark:text-slate-350 border-slate-200/50">
                                    Partner: {event.partner}
                                  </Badge>
                                )}
                                {event.qty && (
                                  <Badge variant="outline" className="bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold px-2 py-0.5 rounded-lg text-slate-600 dark:text-slate-350 border-slate-200/50">
                                    Qty: {event.qty}
                                  </Badge>
                                )}
                              </>
                            )}

                            {calendarType === 'document' && (
                              <>
                                <Badge variant="outline" className="bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold px-2 py-0.5 rounded-lg text-slate-600 dark:text-slate-350 border-slate-200/50">
                                  Type: {event.docType}
                                </Badge>
                                <Badge variant="outline" className="bg-white/80 dark:bg-slate-900/80 text-[10px] font-bold px-2 py-0.5 rounded-lg text-slate-600 dark:text-slate-350 border-slate-200/50">
                                  Status: {event.docStatus}
                                </Badge>
                              </>
                            )}

                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="text-[10px] font-bold uppercase tracking-wider hover:bg-white/30 ml-auto md:ml-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDetails(event);
                              }}
                            >
                              Details
                            </Button>
                          </div>
                        </div>
                      );
                    })}

                  {filteredEvents.length === 0 && (
                    <div className="text-center py-16 sm:py-20 bg-slate-50 dark:bg-slate-950 rounded-2xl sm:rounded-3xl border border-dashed text-slate-400 dark:text-slate-600 font-semibold space-y-1">
                      <Layers className="h-8 sm:h-10 w-8 sm:w-10 text-slate-200 dark:text-slate-800 mx-auto mb-2" />
                      <p className="text-xs sm:text-sm">No matching calendar events found.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. DIALOG MODAL A: Event details & Options */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="dark:bg-slate-900 dark:border-slate-800 text-left w-[calc(100vw-24px)] max-w-md max-h-[90vh] overflow-y-auto p-4 sm:p-6 rounded-2xl sm:rounded-3xl">
          {selectedEvent && (
            <>
              <DialogHeader>
                <DialogTitle className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b pb-3">
                  {calendarType === 'task' && <ListTodo className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />}
                  {calendarType === 'shipment' && <Anchor className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />}
                  {calendarType === 'schedule' && <Clock className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />}
                  {calendarType === 'document' && <FileText className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />}
                  <span className="truncate">Calendar Item Overview</span>
                </DialogTitle>
                <DialogDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pt-2">
                  System Record Log #{selectedEvent.id}
                </DialogDescription>
              </DialogHeader>

              <div className="py-3 sm:py-4 space-y-3 sm:space-y-4 text-xs font-semibold">
                <div className="space-y-1">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Log Title</h4>
                  <p className="text-slate-900 dark:text-white text-sm font-bold break-words">{selectedEvent.title}</p>
                </div>

                <div className="space-y-1">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Description</h4>
                  <p className="text-slate-600 dark:text-slate-350 leading-relaxed font-semibold break-words">
                    {selectedEvent.desc || 'No description logged.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 border-t pt-3">
                  <div className="space-y-1">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Target Date</h4>
                    <p className="text-slate-700 dark:text-slate-300 font-mono flex items-center gap-1.5">
                      <CalendarIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {selectedEvent.date}
                    </p>
                  </div>
                  
                  {/* Category Type Specific status tag display */}
                  <div className="space-y-1">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Current Status</h4>
                    <div>
                      <Badge variant="outline" className={cn("text-[9px] px-2.5 py-0.5 rounded-md uppercase tracking-wider font-bold", getEventStyle(selectedEvent))}>
                        {calendarType === 'task' && selectedEvent.taskStatus}
                        {calendarType === 'shipment' && selectedEvent.shipmentStatus}
                        {calendarType === 'schedule' && selectedEvent.scheduleStatus}
                        {calendarType === 'document' && selectedEvent.docStatus}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Unified Custom Fields display */}
                {calendarType === 'task' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 border-t pt-3">
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assignee</h4>
                      <p className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {selectedEvent.assignee || 'Unassigned'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Priority Level</h4>
                      <p className="text-slate-700 dark:text-slate-300 font-bold">
                        {selectedEvent.priority}
                      </p>
                    </div>
                  </div>
                )}

                {calendarType === 'shipment' && (
                  <div className="space-y-3 border-t pt-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <div className="space-y-1">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Vessel Name</h4>
                        <p className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <Anchor className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {selectedEvent.vessel || 'N/A'}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Route</h4>
                        <p className="text-slate-700 dark:text-slate-300 flex items-center gap-1 font-bold">
                          {selectedEvent.origin} &rarr; {selectedEvent.destination}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {calendarType === 'schedule' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 border-t pt-3">
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Partner</h4>
                      <p className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {selectedEvent.partner || 'N/A'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Volume (Qty)</h4>
                      <p className="text-slate-700 dark:text-slate-300 font-bold">
                        {selectedEvent.qty} of {selectedEvent.items || 'materials'}
                      </p>
                    </div>
                  </div>
                )}

                {calendarType === 'document' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 border-t pt-3">
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Document Type</h4>
                      <p className="text-slate-700 dark:text-slate-300 font-bold flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {selectedEvent.docType}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="border-t pt-3 flex flex-col-reverse sm:flex-row gap-2">
                <Button 
                  variant="ghost"
                  onClick={() => handleDeleteEvent(selectedEvent.id)}
                  className="w-full sm:w-auto px-4 h-9 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all sm:mr-auto cursor-pointer justify-center"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                </Button>
                
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Button 
                    variant="outline"
                    onClick={() => handleOpenEdit(selectedEvent)}
                    className="flex-1 sm:flex-initial px-4 h-9 font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all cursor-pointer justify-center"
                  >
                    <Edit3 className="h-3.5 w-3.5 mr-1" /> Edit
                  </Button>
                  
                  <Button 
                    onClick={() => setIsDetailOpen(false)}
                    className="flex-1 sm:flex-initial px-5 h-9 text-white font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all shadow-xs justify-center cursor-pointer"
                    style={{ backgroundColor: primaryColor }}
                  >
                    Close
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 5. DIALOG MODAL B: Form Dialog to Create or Edit Logs */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="dark:bg-slate-900 dark:border-slate-800 text-left w-[calc(100vw-24px)] max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6 rounded-2xl sm:rounded-3xl">
          <form onSubmit={handleFormSubmit}>
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b pb-3">
                {formMode === 'create' ? <Plus className="h-5 w-5 shrink-0" style={{ color: primaryColor }} /> : <Edit3 className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />}
                <span className="truncate">{formMode === 'create' ? 'Add New Calendar Log' : 'Edit Calendar Log'}</span>
              </DialogTitle>
              <DialogDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pt-2">
                Log records to calendar database
              </DialogDescription>
            </DialogHeader>

            <div className="py-3 sm:py-4 space-y-3 sm:space-y-4 text-xs font-semibold max-h-[60vh] overflow-y-auto pr-1">
              
              {/* Common Fields */}
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Log Title *</Label>
                <Input 
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Schedule audit, Cargo loading..."
                  className="h-9.5 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="space-y-1">
                  <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Target Date *</Label>
                  <Input 
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="h-9.5 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Details / Description</Label>
                <Textarea 
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Provide logs description details..."
                  rows={3}
                  className="border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                />
              </div>

              {/* Specialization Fields based on Calendar Type */}
              {calendarType === 'task' && (
                <>
                  <div className="space-y-1 border-t pt-3 border-slate-100 dark:border-slate-800">
                    <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Assignee Name</Label>
                    <Input 
                      value={formAssignee}
                      onChange={(e) => setFormAssignee(e.target.value)}
                      placeholder="e.g. Carlos Martinez"
                      className="h-9.5 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Priority Level</Label>
                      <Select 
                        value={formPriority} 
                        onValueChange={(val: 'High' | 'Medium' | 'Low') => setFormPriority(val)}
                      >
                        <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-xs font-semibold rounded-xl">
                          <SelectValue placeholder="Priority" />
                        </SelectTrigger>
                        <SelectContent className="font-semibold text-xs">
                          <SelectItem value="High">High Priority</SelectItem>
                          <SelectItem value="Medium">Medium Priority</SelectItem>
                          <SelectItem value="Low">Low Priority</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Task Status</Label>
                      <Select 
                        value={formTaskStatus} 
                        onValueChange={(val: 'To Do' | 'In Progress' | 'Completed' | 'Cancelled') => setFormTaskStatus(val)}
                      >
                        <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-xs font-semibold rounded-xl">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent className="font-semibold text-xs">
                          <SelectItem value="To Do">To Do</SelectItem>
                          <SelectItem value="In Progress">In Progress</SelectItem>
                          <SelectItem value="Completed">Completed</SelectItem>
                          <SelectItem value="Cancelled">Cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </>
              )}

              {calendarType === 'shipment' && (
                <>
                  <div className="space-y-1 border-t pt-3 border-slate-100 dark:border-slate-800">
                    <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Vessel Name</Label>
                    <Input 
                      value={formVessel}
                      onChange={(e) => setFormVessel(e.target.value)}
                      placeholder="e.g. MSC Stella"
                      className="h-9.5 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Origin Port</Label>
                      <Input 
                        value={formOrigin}
                        onChange={(e) => setFormOrigin(e.target.value)}
                        placeholder="e.g. Shanghai"
                        className="h-9.5 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Destination Port</Label>
                      <Input 
                        value={formDestination}
                        onChange={(e) => setFormDestination(e.target.value)}
                        placeholder="e.g. Rotterdam"
                        className="h-9.5 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Shipment Status</Label>
                    <Select 
                      value={formShipmentStatus} 
                      onValueChange={(val: 'Departed' | 'In Transit' | 'Delayed' | 'Arrived') => setFormShipmentStatus(val)}
                    >
                      <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-xs font-semibold rounded-xl">
                        <SelectValue placeholder="Shipment Status" />
                      </SelectTrigger>
                      <SelectContent className="font-semibold text-xs">
                        <SelectItem value="Departed">Departed</SelectItem>
                        <SelectItem value="In Transit">In Transit</SelectItem>
                        <SelectItem value="Delayed">Delayed</SelectItem>
                        <SelectItem value="Arrived">Arrived</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {calendarType === 'schedule' && (
                <>
                  <div className="space-y-1 border-t pt-3 border-slate-100 dark:border-slate-800">
                    <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Partner Name</Label>
                    <Input 
                      value={formPartner}
                      onChange={(e) => setFormPartner(e.target.value)}
                      placeholder="e.g. iGrid Stores"
                      className="h-9.5 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Items Name</Label>
                      <Input 
                        value={formItems}
                        onChange={(e) => setFormItems(e.target.value)}
                        placeholder="e.g. Steel Rods"
                        className="h-9.5 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Volume (Qty)</Label>
                      <Input 
                        value={formQty}
                        onChange={(e) => setFormQty(e.target.value)}
                        placeholder="e.g. 500 units"
                        className="h-9.5 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold text-xs rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Schedule Status</Label>
                    <Select 
                      value={formScheduleStatus} 
                      onValueChange={(val: 'Approved' | 'Pending Supplier' | 'Shipped') => setFormScheduleStatus(val)}
                    >
                      <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-xs font-semibold rounded-xl">
                        <SelectValue placeholder="Schedule Status" />
                      </SelectTrigger>
                      <SelectContent className="font-semibold text-xs">
                        <SelectItem value="Approved">Approved</SelectItem>
                        <SelectItem value="Pending Supplier">Pending Supplier</SelectItem>
                        <SelectItem value="Shipped">Shipped</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {calendarType === 'document' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 border-t pt-3 border-slate-100 dark:border-slate-800">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Document Category</Label>
                      <Select 
                        value={formDocType} 
                        onValueChange={(val: 'Customs Declaration' | 'Letter of Credit' | 'Invoice' | 'Import License') => setFormDocType(val)}
                      >
                        <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-xs font-semibold rounded-xl">
                          <SelectValue placeholder="Doc Type" />
                        </SelectTrigger>
                        <SelectContent className="font-semibold text-xs">
                          <SelectItem value="Customs Declaration">Customs Declaration</SelectItem>
                          <SelectItem value="Letter of Credit">Letter of Credit</SelectItem>
                          <SelectItem value="Invoice">Invoice</SelectItem>
                          <SelectItem value="Import License">Import License</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Approval Status</Label>
                      <Select 
                        value={formDocStatus} 
                        onValueChange={(val: 'Approved' | 'Pending Signature' | 'Pending Approval' | 'Expired') => setFormDocStatus(val)}
                      >
                        <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-xs font-semibold rounded-xl">
                          <SelectValue placeholder="Approval Status" />
                        </SelectTrigger>
                        <SelectContent className="font-semibold text-xs">
                          <SelectItem value="Approved">Approved</SelectItem>
                          <SelectItem value="Pending Signature">Pending Signature</SelectItem>
                          <SelectItem value="Pending Approval">Pending Approval</SelectItem>
                          <SelectItem value="Expired">Expired</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </>
              )}
            </div>

            <DialogFooter className="border-t pt-3 flex flex-col-reverse sm:flex-row gap-2">
              <Button 
                type="button" 
                variant="ghost" 
                onClick={() => setIsFormOpen(false)}
                className="w-full sm:w-auto px-5 h-9.5 text-slate-400 hover:text-rose-500 font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all cursor-pointer justify-center"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="w-full sm:w-auto px-6 h-9.5 text-white font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all shadow-xs justify-center cursor-pointer"
                style={{ backgroundColor: primaryColor }}
              >
                {formMode === 'create' ? 'Save Record' : 'Apply Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}
