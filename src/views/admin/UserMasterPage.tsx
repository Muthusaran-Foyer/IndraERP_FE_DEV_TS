import { useState, useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Pencil, Eye, Trash2, Plus, Search, Download, MoreVertical, Mail } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useUserMasterQuery } from '@/hooks/useUserMasterQuery';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export default function UserMasterPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [userToDelete, setUserToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [userToInvite, setUserToInvite] = useState<any>(null);
  const { primaryColor } = useStore();
  const navigate = useNavigate();

  const { data: response, isLoading: loading } = useUserMasterQuery(
    currentPage,
    searchQuery,
    statusFilter,
    entriesPerPage
  );

  const queryClient = useQueryClient();

  const rawUsers = response?.results || [];
  const users = rawUsers;

  const handleDeleteClick = (id: string | number) => {
    setUserToDelete(String(id));
  };

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/api/auth/user/`, { params: { id } }),
    onSuccess: (_, id) => {
      toast.success(`Successfully deleted user ${id}`);
      queryClient.invalidateQueries({ queryKey: ["userMaster"] });
    },
    onError: (error, id) => {
      console.error(error);
      toast.error(`Failed to delete user ${id}`);
    },
    onSettled: () => {
      setIsDeleting(false);
      setUserToDelete(null);
    }
  });

  const executeDelete = () => {
    if (!userToDelete) return;
    setIsDeleting(true);
    const id = parseInt(userToDelete, 10);
    deleteMutation.mutate(id);
  };

  const handleExport = () => {
    const headers = ['User Code', 'Display Name', 'User Name', 'Email', 'Phone', 'Role'];
    const csvContent = [
      headers.join(','),
      ...users.map(user => [
        `"${user.user_code || user.code || user.id || ''}"`,
        `"${user.display_name || user.username || ''}"`,
        `"${user.username || ''}"`,
        `"${user.email || ''}"`,
        `"${user.user_phone || ''}"`,
        `"${user.designation || ''}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('User list exported successfully');
  };


  const isClientSide = searchQuery !== '' || statusFilter !== 'All' || entriesPerPage !== 10;

  // Filter logic
  const filteredUsers = isClientSide
    ? users.filter(user => {
      const matchesSearch =
        (user.user_code || user.code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.id?.toString() || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.display_name || user.username || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.username || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.designation || '').toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'All' ||
        (statusFilter === 'Active' ? user.is_active !== false : user.is_active === false);

      return matchesSearch && matchesStatus;
    })
    : users;

  // Pagination calculations
  const totalRecords = isClientSide ? filteredUsers.length : (response?.count || 0);
  const paginatedUsers = isClientSide
    ? filteredUsers.slice((currentPage - 1) * entriesPerPage, currentPage * entriesPerPage)
    : users;


  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'user_code',
      header: 'User Code',
      className: "w-28 text-xs font-mono",
      render: (user: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/admin/user-master/overview/${user.id || user.user_code}`)}
        >
          {user.user_code || user.code || user.id || '-'}
        </span>
      )
    },
    {
      key: 'display_name',
      header: 'Display Name',
      render: (user: any) => <span className="text-sm text-slate-900 dark:text-white font-bold uppercase tracking-tight">{user.display_name || user.username}</span>
    },
    {
      key: 'username',
      header: 'User Name',
      render: (user: any) => <span className="text-sm text-slate-700 dark:text-slate-300 font-medium">{user.username}</span>
    },
    {
      key: 'designation',
      header: 'Role',
      className: "w-32",
      render: (user: any) => <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-semibold text-xs text-slate-600 dark:text-slate-300">{user.designation}</span>
    },
    {
      key: 'email',
      header: 'Email',
      render: (user: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{user.email}</span>
    },
    {
      key: 'user_phone',
      header: 'Phone / Mobile',
      render: (user: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{user.user_phone || "-"}</span>
    }
  ], []);

  const actions = (user: any) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40 border-slate-200 dark:border-slate-700 shadow-sm rounded-xl">
          <DropdownMenuItem asChild className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
            <Link to={`/admin/user-master/edit/${user.id}`} className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-green-500" />
              Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => { setUserToInvite(user); setIsInviteModalOpen(true); }}
            className="cursor-pointer font-medium text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/20 focus:text-blue-700 focus:bg-blue-50 dark:focus:bg-blue-950/20"
          >
            <Mail className="h-4 w-4 mr-2" />
            Invite User
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleDeleteClick(user.id)}
            className="cursor-pointer font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 focus:text-rose-700 focus:bg-rose-50 dark:focus:bg-rose-950/20"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 pb-20 space-y-3 text-left min-h-screen"
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/admin/user-master">Admin</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">User Master Details</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header bar controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">User Master Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} USERS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid Container */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Status Filter */}
            <Select value={statusFilter} onValueChange={(val) => {
              setStatusFilter(val ?? "");
              setCurrentPage(1);
            }}>
              <SelectTrigger className="w-full sm:w-[140px] h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs font-medium">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Statuses</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>

            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by code, name, email..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Create Action Button */}
            <Link
              to="/admin/user-master/create"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Add User
            </Link>
          </div>
        </div>
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={paginatedUsers}
            actions={actions}
            page={currentPage}
            pageSize={entriesPerPage}
            totalRecords={totalRecords}
            loading={loading}
            onChangePage={(p) => setCurrentPage(p)}
            onChangePageSize={(s) => {
              setEntriesPerPage(s);
              setCurrentPage(1);
            }}
            showRowsPerPage={false}
          />
        </div>
      </div>

      <ConfirmationDeleteBox
        isOpen={!!userToDelete}
        onClose={() => setUserToDelete(null)}
        onConfirm={executeDelete}
        isDeleting={isDeleting}
      />

      <Dialog open={isInviteModalOpen} onOpenChange={setIsInviteModalOpen}>
        <DialogContent className="sm:max-w-[425px] dark:bg-slate-950 dark:border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-slate-800 dark:text-slate-200">Invite User</DialogTitle>
          </DialogHeader>
          {userToInvite && (
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">User Name</label>
                <Input
                  value={userToInvite.username || ''}
                  disabled
                  className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800"
                />
              </div>
              <div className="grid gap-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Email</label>
                <Input
                  value={userToInvite.email || ''}
                  disabled
                  className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800"
                />
              </div>
              <div className="grid gap-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Role</label>
                <Input
                  value={userToInvite.designation || ''}
                  disabled
                  className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsInviteModalOpen(false)} className="dark:border-slate-700 dark:text-slate-300">
              Cancel
            </Button>
            <Button className="bg-primary text-white hover:bg-primary-700" onClick={() => {
              toast.success(`Invite sent to ${userToInvite?.email}`);
              setIsInviteModalOpen(false);
            }}>
              Send Invite
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
