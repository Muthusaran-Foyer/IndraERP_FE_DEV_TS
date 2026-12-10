import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Search, 
  Download, 
  MoreHorizontal, 
  Edit, 
  Trash2, 
  Eye,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  User,
  Check,
  X,
  FileCheck
} from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

interface Task {
  id: number;
  title: string;
  desc: string;
  priority: string;
  status: string;
  expected: string;
  actual: string;
  members: string;
}

const initialTasks: Task[] = [
  { id: 1, title: 'Implement OAuth Login', desc: 'Integrate Microsoft AD and Google OAuth2 login flow.', priority: 'High', status: 'In Progress', expected: '2026-06-15', actual: '', members: 'Carlos Martinez, Rani Javaji' },
  { id: 2, title: 'Fix SMTP Handshake Timeout', desc: 'Resolve SMTP handshake issues in Mail Client under dark mode.', priority: 'High', status: 'Completed', expected: '2026-06-04', actual: '2026-06-04', members: 'John Walker' },
  { id: 3, title: 'Trading Module Audit Log', desc: 'Add timeline activity audits for all trading workflow events.', priority: 'Medium', status: 'Pending', expected: '2026-06-10', actual: '', members: 'Sarah Jenkins' },
  { id: 4, title: 'Upgrade Tailwind to v4', desc: 'Upgrade @tailwindcss/vite plugin and core styling configuration.', priority: 'Low', status: 'Completed', expected: '2026-05-28', actual: '2026-05-28', members: 'Carlos Martinez' },
  { id: 5, title: 'Optimize Store Inventory Speed', desc: 'Implement paginated fetches and index optimizations on SQL.', priority: 'Medium', status: 'Pending', expected: '2026-06-20', actual: '', members: 'Rani Javaji' },
  { id: 6, title: 'Client Feedback Survey', desc: 'Setup automated post-delivery surveys for Trading transactions.', priority: 'Low', status: 'Pending', expected: '2026-07-01', actual: '', members: 'Sarah Jenkins' },
  { id: 7, title: 'Refactor Auth Middleware', desc: 'Clean up token decryption and route validation hooks.', priority: 'High', status: 'Pending', expected: '2026-06-08', actual: '', members: 'Carlos Martinez' },
  { id: 8, title: 'Mobile View Responsiveness', desc: 'Standardize dashboard charts sizing for smaller smartphone screens.', priority: 'Medium', status: 'In Progress', expected: '2026-06-12', actual: '', members: 'Rani Javaji' }
];

export default function TaskStatusPage() {
  const { primaryColor } = useStore();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  
  // Filtering States
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Dialog states
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Form states for Create Task
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState('Medium');
  const [newExpected, setNewExpected] = useState('');
  const [newMembers, setNewMembers] = useState('');

  // Form states for Edit Task
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPriority, setEditPriority] = useState('Medium');
  const [editStatus, setEditStatus] = useState('Pending');
  const [editExpected, setEditExpected] = useState('');
  const [editActual, setEditActual] = useState('');
  const [editMembers, setEditMembers] = useState('');

  // Reset filter inputs
  const handleResetFilters = () => {
    setSearchTerm('');
    setStartDate('');
    setEndDate('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setCurrentPage(1);
    toast.success('Filters reset successfully');
  };

  // Delete handler
  const handleDeleteTask = (id: number) => {
    setTasks(prev => prev.filter(t => t.id !== id));
    toast.success('Task deleted successfully');
  };

  // Edit open handler
  const handleOpenEdit = (task: Task) => {
    setSelectedTask(task);
    setEditTitle(task.title);
    setEditDesc(task.desc);
    setEditPriority(task.priority);
    setEditStatus(task.status);
    setEditExpected(task.expected);
    setEditActual(task.actual || '');
    setEditMembers(task.members);
    setIsEditOpen(true);
  };

  // Edit Submit handler
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      toast.error('Task title is required');
      return;
    }
    setTasks(prev => prev.map(t => t.id === selectedTask?.id ? {
      ...t,
      title: editTitle,
      desc: editDesc,
      priority: editPriority,
      status: editStatus,
      expected: editExpected,
      actual: editActual,
      members: editMembers
    } : t));
    setIsEditOpen(false);
    toast.success('Task details updated');
  };

  // Create Submit handler
  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      toast.error('Task title is required');
      return;
    }
    const newTask: Task = {
      id: Date.now(),
      title: newTitle,
      desc: newDesc,
      priority: newPriority,
      status: 'Pending',
      expected: newExpected || format(new Date(), 'yyyy-MM-dd'),
      actual: '',
      members: newMembers
    };
    setTasks([newTask, ...tasks]);
    setIsCreateOpen(false);
    // Reset fields
    setNewTitle('');
    setNewDesc('');
    setNewPriority('Medium');
    setNewExpected('');
    setNewMembers('');
    toast.success('New task added successfully');
  };

  // CSV Export logic
  const handleExport = () => {
    const headers = ['S.No', 'Task Title', 'Description', 'Priority', 'Current Status', 'Expected Date', 'Actual Date', 'Assigned Members'];
    const data = filteredTasks.map((task, idx) => [
      idx + 1,
      task.title,
      task.desc,
      task.priority,
      task.status,
      task.expected,
      task.actual || 'N/A',
      task.members || 'Unassigned'
    ]);
    const csvContent = [
      headers.join(','),
      ...data.map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `task_status_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Task status list exported successfully');
  };

  // Filter computation
  const filteredTasks = tasks.filter(task => {
    const matchesSearch = 
      task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.desc.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.members.toLowerCase().includes(searchTerm.toLowerCase());
      
    const matchesStatus = 
      statusFilter === 'all' || 
      task.status.toLowerCase() === statusFilter.toLowerCase();
      
    const matchesPriority = 
      priorityFilter === 'all' || 
      task.priority.toLowerCase() === priorityFilter.toLowerCase();

    const matchesStartDate = !startDate || new Date(task.expected) >= new Date(startDate);
    const matchesEndDate = !endDate || new Date(task.expected) <= new Date(endDate);

    return matchesSearch && matchesStatus && matchesPriority && matchesStartDate && matchesEndDate;
  });

  // Pagination computation
  const totalRecords = filteredTasks.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const paginatedTasks = filteredTasks.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, 5, '...', totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
      }
    }
    return pages;
  };

  const getPriorityBadgeColor = (prio: string) => {
    switch (prio?.toLowerCase()) {
      case 'high': return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200/50 dark:border-rose-800/50';
      case 'medium': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200/50 dark:border-amber-800/50';
      case 'low': return 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200/50 dark:border-slate-700/50';
      default: return 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200/50 dark:border-slate-700/50';
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'completed': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200/50 dark:border-emerald-800/50';
      case 'in progress': return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200/50 dark:border-blue-800/50';
      case 'pending': return 'bg-yellow-50 text-yellow-700 dark:bg-yellow-950/40 dark:text-yellow-300 border-yellow-200/50 dark:border-yellow-800/50';
      default: return 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200/50 dark:border-slate-700/50';
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6"
    >
      {/* Breadcrumbs */}
      <div className="text-left">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/assignment">Assignment</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Task Status</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 shadow-sm mb-6 text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileCheck className="h-6 w-6" style={{ color: primaryColor }} /> Task Status Board
            </h1>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} TASKS FOUND
            </div>
            <div className="flex items-center gap-4">
              <button 
                onClick={handleExport}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-650 dark:hover:text-slate-200 transition-colors uppercase tracking-wider mt-3 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export status list
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3">
            {/* Quick Search */}
            <div className="relative w-full sm:w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by title, description or members..."
                className="pl-10 h-11 bg-slate-50 dark:bg-slate-800 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Create Task Action */}
            <Button 
              className="w-full sm:w-auto gap-1.5 h-11 px-6 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center" 
              style={{ backgroundColor: primaryColor }}
              onClick={() => setIsCreateOpen(true)}
            >
              <Plus className="h-4 w-4" /> Add Task
            </Button>
          </div>
        </div>
      </div>

      {/* Advanced Filters Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-6 shadow-sm text-left">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
          <div className="space-y-1.5">
            <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Start Date</Label>
            <div className="relative">
              <Input 
                type="date" 
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
                className="h-11 bg-slate-50 dark:bg-slate-800 border-0 text-xs font-semibold text-slate-700 dark:text-slate-200 pl-3" 
              />
            </div>
          </div>
          
          <div className="space-y-1.5">
            <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">End Date</Label>
            <div className="relative">
              <Input 
                type="date" 
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                className="h-11 bg-slate-50 dark:bg-slate-800 border-0 text-xs font-semibold text-slate-700 dark:text-slate-200 pl-3" 
              />
            </div>
          </div>

          <div className="space-y-1.5 text-left">
            <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Priority</Label>
            <Select 
              value={priorityFilter} 
              onValueChange={(val) => { setPriorityFilter(val); setCurrentPage(1); }}
            >
              <SelectTrigger className="h-11 bg-slate-50 dark:bg-slate-800 border-0 text-xs font-semibold"><SelectValue placeholder="All Priorities" /></SelectTrigger>
              <SelectContent className="font-semibold text-xs">
                <SelectItem value="all">All Priorities</SelectItem>
                <SelectItem value="High">High</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="Low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 text-left">
            <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Status Type</Label>
            <Select 
              value={statusFilter} 
              onValueChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}
            >
              <SelectTrigger className="h-11 bg-slate-50 dark:bg-slate-800 border-0 text-xs font-semibold"><SelectValue placeholder="All Statuses" /></SelectTrigger>
              <SelectContent className="font-semibold text-xs">
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="In Progress">In Progress</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button 
            variant="outline"
            onClick={handleResetFilters}
            className="h-11 w-full border border-dashed text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            Clear Filters
          </Button>
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200/60 dark:border-slate-800 p-4 shadow-sm dark:bg-slate-900/50">
        <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 dark:bg-slate-800 dark:hover:bg-slate-800/80 border-b">
                <TableHead className="w-16 px-4 py-4 text-xs font-bold text-slate-500 dark:text-slate-400">Sl.</TableHead>
                <TableHead className="px-4 py-4 text-xs font-bold text-slate-500 dark:text-slate-400">Task Title</TableHead>
                <TableHead className="px-4 py-4 text-xs font-bold text-slate-500 dark:text-slate-400">Description</TableHead>
                <TableHead className="px-4 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 text-center">Priority</TableHead>
                <TableHead className="px-4 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 text-center">Current Status</TableHead>
                <TableHead className="px-4 py-4 text-xs font-bold text-slate-500 dark:text-slate-400">Expected Date</TableHead>
                <TableHead className="px-4 py-4 text-xs font-bold text-slate-500 dark:text-slate-400">Actual Date</TableHead>
                <TableHead className="px-4 py-4 text-xs font-bold text-slate-500 dark:text-slate-400">Assigned Members</TableHead>
                <TableHead className="text-right px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <AnimatePresence mode="popLayout">
                {paginatedTasks.map((task, idx) => (
                  <motion.tr 
                    key={task.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 border-b last:border-0"
                  >
                    <TableCell className="px-4 py-4 text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono">
                      {(currentPage - 1) * pageSize + idx + 1}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-xs font-bold text-slate-900 dark:text-white">
                      {task.title}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 font-semibold max-w-[280px] truncate" title={task.desc}>
                      {task.desc}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-center">
                      <Badge variant="outline" className={cn("text-[9px] px-2.5 py-0.5 rounded-md uppercase tracking-wider font-bold", getPriorityBadgeColor(task.priority))}>
                        {task.priority}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-4 text-center">
                      <Badge variant="outline" className={cn("text-[9px] px-2.5 py-0.5 rounded-md uppercase tracking-wider font-bold", getStatusBadgeColor(task.status))}>
                        {task.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-4 text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono">
                      {task.expected}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono">
                      {task.actual || <span className="text-slate-300 dark:text-slate-600">—</span>}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 font-bold">
                      {task.members || <span className="text-slate-300 dark:text-slate-600 italic font-semibold">Unassigned</span>}
                    </TableCell>
                    <TableCell className="text-right px-6 py-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger render={
                          <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer">
                            <MoreHorizontal className="h-4.5 w-4.5 text-slate-400" />
                          </Button>
                        } />
                        <DropdownMenuContent className="w-40 font-semibold" align="end">
                          <DropdownMenuLabel className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Options</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => { setSelectedTask(task); setIsViewOpen(true); }} className="cursor-pointer text-xs">
                            <Eye className="h-3.5 w-3.5 mr-2 text-slate-400" /> View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleOpenEdit(task)} className="cursor-pointer text-xs">
                            <Edit className="h-3.5 w-3.5 mr-2 text-slate-400" /> Edit Task
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleDeleteTask(task.id)} className="cursor-pointer text-xs text-rose-600 hover:text-rose-700 dark:hover:text-rose-450 focus:text-rose-600">
                            <Trash2 className="h-3.5 w-3.5 mr-2 text-rose-500" /> Delete Task
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </motion.tr>
                ))}
              </AnimatePresence>
              {filteredTasks.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="py-16 text-center text-xs text-slate-400 font-semibold space-y-1">
                    <FileCheck className="h-10 w-10 text-slate-200 dark:text-slate-800 mx-auto mb-2" />
                    <p>No tasks matched the filter criteria</p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Panel */}
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between px-2">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, totalRecords)} of {totalRecords} tasks
            </div>
            <Pagination className="w-auto mx-0">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious 
                    href="#" 
                    onClick={(e) => {
                      e.preventDefault();
                      if (currentPage > 1) setCurrentPage(currentPage - 1);
                    }}
                    className={cn("text-xs font-bold uppercase cursor-pointer", currentPage === 1 && "pointer-events-none opacity-50")}
                  />
                </PaginationItem>
                
                {getPageNumbers().map((pageNum, idx) => (
                  <PaginationItem key={idx}>
                    {pageNum === '...' ? (
                      <PaginationEllipsis />
                    ) : (
                      <PaginationLink 
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          setCurrentPage(pageNum as number);
                        }}
                        isActive={currentPage === pageNum}
                        className="text-xs font-bold rounded-lg cursor-pointer"
                        style={currentPage === pageNum ? { backgroundColor: primaryColor, color: '#fff', border: '0' } : {}}
                      >
                        {pageNum}
                      </PaginationLink>
                    )}
                  </PaginationItem>
                ))}

                <PaginationItem>
                  <PaginationNext 
                    href="#" 
                    onClick={(e) => {
                      e.preventDefault();
                      if (currentPage < totalPages) setCurrentPage(currentPage + 1);
                    }}
                    className={cn("text-xs font-bold uppercase cursor-pointer", currentPage === totalPages && "pointer-events-none opacity-50")}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </div>

      {/* 1. View Details Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="dark:bg-slate-900 dark:border-slate-800 text-left max-w-md rounded-2xl">
          {selectedTask && (
            <>
              <DialogHeader>
                <DialogTitle className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b pb-3">
                  <CheckCircle2 className="h-5 w-5 text-indigo-500" /> Task Overview
                </DialogTitle>
                <DialogDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pt-2">
                  System Record #{selectedTask.id}
                </DialogDescription>
              </DialogHeader>

              <div className="py-4 space-y-4 text-xs font-semibold">
                <div className="space-y-1">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Task Title</h4>
                  <p className="text-slate-900 dark:text-white text-sm font-bold">{selectedTask.title}</p>
                </div>

                <div className="space-y-1">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Description</h4>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed font-semibold">{selectedTask.desc || 'No description provided.'}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Priority</h4>
                    <div>
                      <Badge variant="outline" className={cn("text-[9px] px-2.5 py-0.5 rounded-md uppercase tracking-wider font-bold", getPriorityBadgeColor(selectedTask.priority))}>
                        {selectedTask.priority}
                      </Badge>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Current Status</h4>
                    <div>
                      <Badge variant="outline" className={cn("text-[9px] px-2.5 py-0.5 rounded-md uppercase tracking-wider font-bold", getStatusBadgeColor(selectedTask.status))}>
                        {selectedTask.status}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t pt-3">
                  <div className="space-y-1">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Expected Completion</h4>
                    <p className="text-slate-700 dark:text-slate-300 font-mono flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" /> {selectedTask.expected}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Actual Completion</h4>
                    <p className="text-slate-700 dark:text-slate-300 font-mono flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" /> {selectedTask.actual || <span className="text-slate-400 italic">Not completed</span>}
                    </p>
                  </div>
                </div>

                <div className="space-y-1 border-t pt-3">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Members</h4>
                  <p className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" /> {selectedTask.members || 'Unassigned'}
                  </p>
                </div>
              </div>

              <DialogFooter className="border-t pt-3">
                <Button 
                  onClick={() => setIsViewOpen(false)}
                  className="px-6 h-10 text-white font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all"
                  style={{ backgroundColor: primaryColor }}
                >
                  Close Overview
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 2. Edit Task Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="dark:bg-slate-900 dark:border-slate-800 text-left max-w-md rounded-2xl">
          <form onSubmit={handleSaveEdit}>
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b pb-3">
                <Edit className="h-5 w-5 text-indigo-500" /> Edit Task Details
              </DialogTitle>
              <DialogDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pt-2">
                Modify System Record properties
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Task Title *</Label>
                <Input 
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="h-10 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Description</Label>
                <Textarea 
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={3}
                  className="border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Priority</Label>
                  <Select value={editPriority} onValueChange={setEditPriority}>
                    <SelectTrigger className="h-10 bg-slate-50 dark:bg-slate-800 border-0 text-xs font-semibold"><SelectValue placeholder="Priority" /></SelectTrigger>
                    <SelectContent className="font-semibold text-xs">
                      <SelectItem value="High">High</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="Low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Current Status</Label>
                  <Select value={editStatus} onValueChange={setEditStatus}>
                    <SelectTrigger className="h-10 bg-slate-50 dark:bg-slate-800 border-0 text-xs font-semibold"><SelectValue placeholder="Status" /></SelectTrigger>
                    <SelectContent className="font-semibold text-xs">
                      <SelectItem value="Pending">Pending</SelectItem>
                      <SelectItem value="In Progress">In Progress</SelectItem>
                      <SelectItem value="Completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t pt-3">
                <div className="space-y-1">
                  <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Expected Completion</Label>
                  <Input 
                    type="date"
                    value={editExpected}
                    onChange={(e) => setEditExpected(e.target.value)}
                    className="h-10 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Actual Completion</Label>
                  <Input 
                    type="date"
                    value={editActual}
                    onChange={(e) => setEditActual(e.target.value)}
                    className="h-10 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1 border-t pt-3">
                <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Assigned Members (Comma separated)</Label>
                <Input 
                  value={editMembers}
                  onChange={(e) => setEditMembers(e.target.value)}
                  placeholder="e.g. Carlos Martinez, Rani Javaji"
                  className="h-10 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold"
                />
              </div>
            </div>

            <DialogFooter className="border-t pt-3">
              <Button 
                type="button"
                variant="ghost" 
                onClick={() => setIsEditOpen(false)}
                className="px-6 h-10 text-slate-400 hover:text-rose-500 font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all"
              >
                Discard
              </Button>
              <Button 
                type="submit"
                className="px-6 h-10 text-white font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all shadow-md"
                style={{ backgroundColor: primaryColor }}
              >
                Save Details
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 3. Add Task Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="dark:bg-slate-900 dark:border-slate-800 text-left max-w-md rounded-2xl">
          <form onSubmit={handleCreateTask}>
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b pb-3">
                <Plus className="h-5 w-5 text-indigo-500" style={{ color: primaryColor }} /> Create New Task
              </DialogTitle>
              <DialogDescription className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pt-2">
                Register a new assignment in status board
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Task Title *</Label>
                <Input 
                  placeholder="e.g. Implement oauth login flow"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="h-10 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Description</Label>
                <Textarea 
                  placeholder="Brief summary of requirements..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  rows={3}
                  className="border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1 text-left">
                  <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Priority</Label>
                  <Select value={newPriority} onValueChange={setNewPriority}>
                    <SelectTrigger className="h-10 bg-slate-50 dark:bg-slate-800 border-0 text-xs font-semibold"><SelectValue placeholder="Priority" /></SelectTrigger>
                    <SelectContent className="font-semibold text-xs">
                      <SelectItem value="High">High</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="Low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Expected Completion</Label>
                  <Input 
                    type="date"
                    value={newExpected}
                    onChange={(e) => setNewExpected(e.target.value)}
                    className="h-10 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1 border-t pt-3">
                <Label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Assigned Members</Label>
                <Input 
                  placeholder="e.g. Carlos Martinez, John Walker"
                  value={newMembers}
                  onChange={(e) => setNewMembers(e.target.value)}
                  className="h-10 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 font-semibold"
                />
              </div>
            </div>

            <DialogFooter className="border-t pt-3">
              <Button 
                type="button"
                variant="ghost" 
                onClick={() => setIsCreateOpen(false)}
                className="px-6 h-10 text-slate-400 hover:text-rose-500 font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all"
              >
                Cancel
              </Button>
              <Button 
                type="submit"
                className="px-6 h-10 text-white font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all shadow-md"
                style={{ backgroundColor: primaryColor }}
              >
                Add Assignment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
