import { useState, useMemo, useEffect } from 'react';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Pencil, Trash2, Plus, Search, Download, RefreshCw, ClipboardList, Clock, CheckCircle2, RotateCcw, MoreVertical, Filter, Tag } from 'lucide-react';
import { NavLink, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { lookupService } from '@/services/lookupService';

export default function LookupManagementPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const groupParam = searchParams.get('group');

  const [searchQuery, setSearchQuery] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [activeGroup, setActiveGroup] = useState<string>('');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [currentGroupPage, setCurrentGroupPage] = useState(1);

  // Header Filters
  const [statusFilter, setStatusFilter] = useState('All');

  const [isNewGroupOpen, setIsNewGroupOpen] = useState(false);
  const [newGroupForm, setNewGroupForm] = useState({ name: '', desc: '', status: 'Active' });
  const [formErrors, setFormErrors] = useState<{ name?: string, desc?: string }>({});
  const [isEditGroupOpen, setIsEditGroupOpen] = useState(false);
  const [editGroupForm, setEditGroupForm] = useState<any>(null);

  const [isNewValueOpen, setIsNewValueOpen] = useState(false);
  const [newValueForm, setNewValueForm] = useState({ code: '', displayValue: '', extra: [] as { key: string, value: string }[], sortOrder: 1, status: 'Active', color: 'bg-blue-500' });
  const [isEditValueOpen, setIsEditValueOpen] = useState(false);
  const [editValueForm, setEditValueForm] = useState<any>(null);
  const [valueFormErrors, setValueFormErrors] = useState<{ code?: string, displayValue?: string, sortOrder?: string }>({});
  const [deleteValueId, setDeleteValueId] = useState<number | null>(null);
  const [deleteGroupId, setDeleteGroupId] = useState<string | number | null>(null);

  const { primaryColor } = useStore();

  const { data: groupsData, isLoading: isLoadingGroups } = useQuery({
    queryKey: ['lookupGroups', currentGroupPage, groupSearch, statusFilter],
    queryFn: async () => {
      const params: any = { page: currentGroupPage };
      if (groupSearch) params.search = groupSearch;
      if (statusFilter !== 'All') params.is_active = statusFilter === 'Active' ? 'True' : 'False';
      return await lookupService.getGroups(params);
    }
  });

  const groups = groupsData?.results || groupsData?.data?.results || groupsData?.data || [];
  const totalGroups = groupsData?.count || groupsData?.data?.count || 0;

  useEffect(() => {
    if (groups.length > 0) {
      if (groupParam) {
        const matched = groups.find((g: any) =>
          String(g.code || '').toLowerCase() === groupParam.toLowerCase() ||
          String(g.name || '').toLowerCase() === groupParam.toLowerCase() ||
          String(g.id || '') === groupParam
        );
        if (matched) {
          setActiveGroup(matched.id?.toString() || matched.name || '');
          return;
        }
      }
      if (!activeGroup) {
        setActiveGroup(groups[0].id?.toString() || groups[0].name || '');
      }
    }
  }, [groups, activeGroup, groupParam]);

  const { data: valuesData, isLoading: isLoadingValues } = useQuery({
    queryKey: ['lookupValues', activeGroup, currentPage, searchQuery],
    queryFn: async () => {
      if (!activeGroup) return null;
      const params: any = { group: activeGroup, page: currentPage };
      if (searchQuery) params.search = searchQuery;
      return await lookupService.getValues(params);
    },
    enabled: !!activeGroup
  });

  const values = valuesData?.results || valuesData?.data?.results || valuesData?.data || [];
  const totalValues = valuesData?.count || valuesData?.data?.count || 0;

  const createGroupMutation = useMutation({
    mutationFn: lookupService.createGroup,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lookupGroups'] });
      toast.success('Lookup group created successfully');
      setIsNewGroupOpen(false);
      setNewGroupForm({ name: '', desc: '', status: 'Active' });
      setFormErrors({});
    },
    onError: (err) => {
      console.error('Failed to create lookup group', err);
      toast.error('Failed to create lookup group');
    }
  });

  const handleCreateGroup = () => {
    const errors: { name?: string, desc?: string } = {};
    if (!newGroupForm.name.trim()) errors.name = 'Name is required';
    if (!newGroupForm.desc.trim()) errors.desc = 'Description is required';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    createGroupMutation.mutate({
      code: newGroupForm.name,
      name: newGroupForm.name,
      description: newGroupForm.desc,
      is_system: false,
      is_active: newGroupForm.status === 'Active'
    });
  };

  const handleEditGroupClick = (group: any) => {
    setEditGroupForm({
      id: group.id,
      code: group.code || group.name,
      name: group.name,
      desc: group.desc || group.description || '',
      status: group.is_active !== false ? 'Active' : 'Inactive'
    });
    setIsEditGroupOpen(true);
  };

  const updateGroupMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string | number, payload: any }) => lookupService.updateGroup(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lookupGroups'] });
      toast.success('Lookup group updated successfully');
      setIsEditGroupOpen(false);
      setFormErrors({});
    },
    onError: (err) => {
      console.error('Failed to update lookup group', err);
      toast.error('Failed to update lookup group');
    }
  });

  const handleUpdateGroup = () => {
    const errors: { name?: string, desc?: string } = {};
    if (!editGroupForm.name.trim()) errors.name = 'Name is required';
    if (!editGroupForm.desc.trim()) errors.desc = 'Description is required';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    updateGroupMutation.mutate({
      id: editGroupForm.id,
      payload: {
        code: editGroupForm.code,
        name: editGroupForm.name,
        description: editGroupForm.desc,
        is_system: false,
        is_active: editGroupForm.status === 'Active'
      }
    });
  };

  const createValueMutation = useMutation({
    mutationFn: lookupService.createValue,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lookupValues', activeGroup] });
      toast.success('Lookup value created successfully');
      setIsNewValueOpen(false);
      setNewValueForm({ code: '', displayValue: '', extra: [], sortOrder: 1, status: 'Active', color: 'bg-blue-500' });
      setValueFormErrors({});
    },
    onError: () => {
      toast.error('Failed to create lookup value');
    }
  });

  const handleCreateValue = () => {
    const errors: { code?: string, displayValue?: string, sortOrder?: string } = {};
    if (!newValueForm.code.trim()) errors.code = 'Code is required';
    if (!newValueForm.displayValue.trim()) errors.displayValue = 'Display Value is required';
    
    const sortOrderVal = Number(newValueForm.sortOrder) || 1;
    if (values.some(v => Number(v.sort_order) === sortOrderVal)) {
      errors.sortOrder = 'Sort order must be unique in this group';
    }

    if (Object.keys(errors).length > 0) {
      setValueFormErrors(errors);
      return;
    }

    createValueMutation.mutate({
      group: Number(activeGroup),
      code: newValueForm.code,
      value_display: newValueForm.displayValue,
      value_extra: newValueForm.extra.length > 0 ? JSON.stringify(newValueForm.extra) : '',
      sort_order: Number(newValueForm.sortOrder) || 1,
      is_active: newValueForm.status === 'Active'
    });
  };

  const handleEditClick = (val: any) => {
    let parsedExtra: { key: string; value: string }[] = [];
    if (val.value_extra) {
      if (typeof val.value_extra === 'object') {
        if (Array.isArray(val.value_extra)) {
          parsedExtra = val.value_extra.map((item: any) =>
            typeof item === 'object' && item !== null && 'key' in item
              ? { key: String(item.key), value: String(item.value ?? '') }
              : { key: 'item', value: typeof item === 'object' ? JSON.stringify(item) : String(item ?? '') }
          );
        } else {
          parsedExtra = Object.entries(val.value_extra).map(([k, v]) => ({
            key: k,
            value: typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')
          }));
        }
      } else if (typeof val.value_extra === 'string') {
        try {
          const parsed = JSON.parse(val.value_extra);
          if (Array.isArray(parsed)) {
            parsedExtra = parsed.map((item: any) =>
              typeof item === 'object' && item !== null && 'key' in item
                ? { key: String(item.key), value: String(item.value ?? '') }
                : { key: 'item', value: typeof item === 'object' ? JSON.stringify(item) : String(item ?? '') }
            );
          } else if (typeof parsed === 'object' && parsed !== null) {
            parsedExtra = Object.entries(parsed).map(([k, v]) => ({
              key: k,
              value: typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')
            }));
          }
        } catch {
          parsedExtra = [{ key: 'extra', value: val.value_extra }];
        }
      }
    }

    setEditValueForm({
      id: val.id,
      code: typeof val.code === 'object' ? JSON.stringify(val.code) : (val.code || ''),
      displayValue: typeof val.value_display === 'object' ? JSON.stringify(val.value_display) : (val.value_display || ''),
      sortOrder: val.sort_order || 1,
      status: val.is_active !== false ? 'Active' : 'Inactive',
      extra: Array.isArray(parsedExtra) ? parsedExtra : []
    });
    setIsEditValueOpen(true);
  };

  const updateValueMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string | number, payload: any }) => lookupService.updateValue(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lookupValues', activeGroup] });
      toast.success('Lookup value updated successfully');
      setIsEditValueOpen(false);
      setValueFormErrors({});
    },
    onError: () => {
      toast.error('Failed to update lookup value');
    }
  });

  const handleUpdateValue = () => {
    const errors: { code?: string, displayValue?: string, sortOrder?: string } = {};
    if (!editValueForm.code.trim()) errors.code = 'Code is required';
    if (!editValueForm.displayValue.trim()) errors.displayValue = 'Display Value is required';

    const sortOrderVal = Number(editValueForm.sortOrder) || 1;
    if (values.some(v => Number(v.sort_order) === sortOrderVal && v.id !== editValueForm.id)) {
      errors.sortOrder = 'Sort order must be unique in this group';
    }

    if (Object.keys(errors).length > 0) {
      setValueFormErrors(errors);
      return;
    }

    updateValueMutation.mutate({
      id: editValueForm.id,
      payload: {
        group: Number(activeGroup),
        code: editValueForm.code,
        value_display: editValueForm.displayValue,
        value_extra: editValueForm.extra?.length > 0 ? JSON.stringify(editValueForm.extra) : '',
        sort_order: Number(editValueForm.sortOrder) || 1,
        is_active: editValueForm.status === 'Active'
      }
    });
  };

  const deleteValueMutation = useMutation({
    mutationFn: lookupService.deleteValue,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lookupValues', activeGroup] });
      toast.success('Deleted lookup value');
      setDeleteValueId(null);
    },
    onError: () => {
      toast.error('Failed to delete lookup value');
    }
  });

  const handleDelete = () => {
    if (deleteValueId !== null) {
      deleteValueMutation.mutate(deleteValueId);
    }
  };

  const deleteGroupMutation = useMutation({
    mutationFn: lookupService.deleteGroup,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lookupGroups'] });
      toast.success('Deleted lookup group');
      setDeleteGroupId(null);
      if (activeGroup === deleteGroupId) {
        setActiveGroup('');
      }
    },
    onError: () => {
      toast.error('Failed to delete lookup group');
    }
  });

  const handleDeleteGroup = () => {
    if (deleteGroupId !== null) {
      deleteGroupMutation.mutate(deleteGroupId);
    }
  };

  const activeGroupDetails = groups.find(g => g.name === activeGroup || g.id?.toString() === activeGroup);

  const formatDisplayValue = (val: any): string => {
    if (val === null || val === undefined || val === '') return '-';
    if (typeof val === 'object') {
      try {
        return JSON.stringify(val);
      } catch {
        return String(val);
      }
    }
    return String(val);
  };

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'id',
      header: '#',
      className: "w-16 font-medium text-slate-500",
      render: (val: any, index: number) => (
        <div className="flex items-center gap-3">
          <MoreVertical className="h-4 w-4 text-slate-300 -ml-2" />
          <span className="text-xs">{index + 1 + (currentPage - 1) * entriesPerPage}</span>
        </div>
      )
    },
    {
      key: 'code',
      header: 'Code',
      className: "w-40",
      render: (val: any) => <span className="text-sm text-slate-700 dark:text-slate-200">{formatDisplayValue(val.code)}</span>
    },
    {
      key: 'displayValue',
      header: 'Display Value',
      className: "w-48",
      render: (val: any) => (
        <span className="text-sm text-slate-700 dark:text-slate-200">{formatDisplayValue(val.value_display)}</span>
      )
    },
    {
      key: 'extra',
      header: 'Extra Configs',
      className: "w-48",
      render: (val: any) => (
        <span className="text-sm text-slate-500 line-clamp-1" title={formatDisplayValue(val.value_extra)}>
          {formatDisplayValue(val.value_extra)}
        </span>
      )
    },
    {
      key: 'sortOrder',
      header: 'Sort Order',
      className: "w-24 text-center",
      render: (val: any) => <span className="text-sm text-slate-700 dark:text-slate-300">{val.sort_order}</span>
    },
    {
      key: 'status',
      header: 'Status',
      className: "w-28",
      render: (val: any) => (
        <Badge variant="outline" className={cn(
          "font-medium rounded",
          val.is_active ? "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300" : "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300"
        )}>
          {val.is_active ? 'Active' : 'Inactive'}
        </Badge>
      )
    }
  ], [currentPage, entriesPerPage]);

  const actions = (val: any) => (
    <div className="flex items-center gap-2">
      <Button disabled={!activeGroupDetails?.is_active} variant="outline" size="icon" className="h-8 w-8 text-slate-500 rounded border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50" onClick={() => handleEditClick(val)}>
        <Pencil className="h-3.5 w-3.5" />
      </Button>
      <Button disabled={!activeGroupDetails?.is_active} variant="outline" size="icon" className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50 rounded border-slate-200 dark:border-slate-700 disabled:opacity-50" onClick={() => setDeleteValueId(val.id)}>
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 space-y-3 text-left"
    >
      {/* Breadcrumbs */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Settings</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="font-semibold text-slate-900 dark:text-slate-300">Lookup Management</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header bar controls card */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Lookup Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Manage lookup groups and their values used across the system</p>
        </div>
        <Dialog open={isNewGroupOpen} onOpenChange={(open) => {
          setIsNewGroupOpen(open);
          if (!open) {
            setNewGroupForm({ name: '', desc: '', status: 'Active' });
            setFormErrors({});
          }
        }}>
          <DialogTrigger render={
            <Button className="h-9 shrink-0 flex items-center gap-2 font-medium shadow-sm" style={{ backgroundColor: primaryColor }}>
              <Plus className="h-4 w-4" />
              New Lookup Group
            </Button>
          } />
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Tag className="h-5 w-5 text-blue-500" />
                Create Lookup Group
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Group Name <span className="text-red-500">*</span></label>
                  <Input
                    placeholder="e.g., ORDER_STATUS"
                    value={newGroupForm.name}
                    onChange={(e) => { setNewGroupForm({ ...newGroupForm, name: e.target.value }); setFormErrors({ ...formErrors, name: '' }); }}
                    className={cn("h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white", formErrors.name && "border-red-500 focus-visible:ring-red-500")}
                  />
                  {formErrors.name && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{formErrors.name}</p>}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Status</label>
                  <div className="w-full">
                    <CustomSearchSelect
                      options={[
                        { label: 'Active', value: 'Active' },
                        { label: 'Inactive', value: 'Inactive' }
                      ]}
                      value={newGroupForm.status}
                      onChange={(val) => setNewGroupForm({ ...newGroupForm, status: val || '' })}
                      placeholder="Status"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Description <span className="text-red-500">*</span></label>
                <Textarea
                  placeholder="Provide a detailed description for this lookup group..."
                  value={newGroupForm.desc}
                  onChange={(e) => { setNewGroupForm({ ...newGroupForm, desc: e.target.value }); setFormErrors({ ...formErrors, desc: '' }); }}
                  className={cn("resize-none dark:bg-slate-800 dark:border-slate-700 dark:text-white", formErrors.desc && "border-red-500 focus-visible:ring-red-500")}
                  rows={4}
                />
                {formErrors.desc && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{formErrors.desc}</p>}
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setIsNewGroupOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateGroup} style={{ backgroundColor: primaryColor }}>
                Create Group
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Edit Group Dialog */}
      <Dialog open={isEditGroupOpen} onOpenChange={setIsEditGroupOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-blue-500" />
              Edit Lookup Group
            </DialogTitle>
          </DialogHeader>
          {editGroupForm && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Group Name <span className="text-red-500">*</span></label>
                  <Input
                    placeholder="e.g., ORDER_STATUS"
                    value={editGroupForm.name}
                    onChange={(e) => { setEditGroupForm({ ...editGroupForm, name: e.target.value }); setFormErrors({ ...formErrors, name: '' }); }}
                    className={cn("h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white", formErrors.name && "border-red-500 focus-visible:ring-red-500")}
                  />
                  {formErrors.name && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{formErrors.name}</p>}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Status</label>
                  <div className="w-full">
                    <CustomSearchSelect
                      options={[
                        { label: 'Active', value: 'Active' },
                        { label: 'Inactive', value: 'Inactive' }
                      ]}
                      value={editGroupForm.status}
                      onChange={(val) => setEditGroupForm({ ...editGroupForm, status: val || '' })}
                      placeholder="Status"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Description <span className="text-red-500">*</span></label>
                <Textarea
                  placeholder="Provide a detailed description for this lookup group..."
                  value={editGroupForm.desc}
                  onChange={(e) => { setEditGroupForm({ ...editGroupForm, desc: e.target.value }); setFormErrors({ ...formErrors, desc: '' }); }}
                  className={cn("resize-none dark:bg-slate-800 dark:border-slate-700 dark:text-white", formErrors.desc && "border-red-500 focus-visible:ring-red-500")}
                  rows={4}
                />
                {formErrors.desc && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{formErrors.desc}</p>}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsEditGroupOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdateGroup} style={{ backgroundColor: primaryColor }}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 py-1">
        <div className="relative flex-1 max-w-[300px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            className="pl-9 h-9 border-slate-200 bg-white dark:bg-slate-900 text-sm rounded-lg"
            placeholder="Search groups..."
            value={groupSearch}
            onChange={e => setGroupSearch(e.target.value)}
          />
        </div>

        <div className="w-[140px]">
          <CustomSearchSelect
            options={[
              { label: 'Status: All', value: 'All' },
              { label: 'Status: Active', value: 'Active' },
              { label: 'Status: Inactive', value: 'Inactive' }
            ]}
            value={statusFilter}
            onChange={(val) => setStatusFilter(val || '')}
            placeholder="Status"
          />
        </div>
      </div>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-2">

        {/* Left Column: Groups */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-2">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-bold text-slate-900 dark:text-slate-100">Lookup Groups <span className="text-slate-500 font-normal">({totalGroups})</span></h2>
            {/* <Button variant="outline" size="icon" className="h-7 w-7 bg-white text-slate-600 dark:bg-slate-900 rounded-md shadow-sm">
              <Plus className="h-4 w-4" />
            </Button> */}
          </div>

          <div className="space-y-2 max-h-[calc(100vh-220px)] overflow-y-auto pr-2 custom-scrollbar">
            {isLoadingGroups ? (
              <div className="flex items-center justify-center py-10">
                <RefreshCw className="h-5 w-5 animate-spin text-slate-400" />
              </div>
            ) : groups.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-sm">No lookup groups found.</div>
            ) : (
              groups.map(group => {
                const isActive = activeGroup === (group.id?.toString() || group.name);
                return (
                  <div
                    key={group.id || group.name}
                    onClick={() => {
                      setActiveGroup(group.id?.toString() || group.name || '');
                      setCurrentPage(1);
                    }}
                    className={cn(
                      "cursor-pointer p-3 rounded-xl border transition-all duration-200",
                      isActive
                        ? "bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800 shadow-sm"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 hover:shadow-sm"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "p-2.5 rounded-lg flex-shrink-0 mt-0.5",
                        isActive ? "bg-blue-500 text-white" : "bg-blue-100 text-blue-600 dark:bg-blue-800/50 dark:text-blue-400"
                      )}>
                        <ClipboardList className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1">
                          <h3 className={cn("font-bold text-[13px] truncate pr-2", isActive ? "text-slate-900 dark:text-white" : "text-slate-700 dark:text-slate-200")}>{group.name}</h3>
                          <div className="flex gap-1 items-start shrink-0">
                            <div className="flex flex-col gap-1.5 items-end">
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 bg-emerald-50 text-emerald-600 border-emerald-200 rounded font-medium">
                                {group.is_active ? 'Active' : 'Inactive'}
                              </Badge>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-slate-500 hover:text-blue-600 hover:bg-blue-50 ml-1 rounded dark:hover:bg-blue-900/30"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditGroupClick(group);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-rose-500 hover:text-rose-600 hover:bg-rose-50 ml-1 rounded dark:hover:bg-rose-900/30"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteGroupId(group.id);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">{formatDisplayValue(group.desc || group.description)}</p>
                        <p className="text-[12px] font-medium text-slate-600 dark:text-slate-300 mt-2">{group.count} Values</p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Values */}
        <div className="lg:col-span-7 xl:col-span-8">

          {/* Values Table Section */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Lookup Values <span className="text-slate-500 font-medium text-base">({totalValues})</span>
              </h3>

              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <div className="relative w-full sm:w-[250px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search values..."
                    className="pl-9 h-9 text-sm rounded-lg border-slate-200"
                    value={searchQuery}
                    onChange={e => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </div>
                {(() => {
                  const isAddValueDisabled = !activeGroup || !activeGroupDetails || activeGroupDetails.is_active === false || groups.length === 0;
                  return (
                    <Button
                      disabled={isAddValueDisabled}
                      size="sm"
                      className={cn(
                        "h-9 gap-2 shrink-0 font-medium shadow-sm rounded-lg bg-primary",
                        isAddValueDisabled && "opacity-50 cursor-not-allowed pointer-events-none"
                      )}
                      onClick={() => {
                        if (isAddValueDisabled) return;
                        setIsNewValueOpen(true);
                      }}
                      title={
                        groups.length === 0
                          ? "No lookup groups available. Create a lookup group first."
                          : !activeGroup || !activeGroupDetails
                          ? "Select a lookup group to add values."
                          : !activeGroupDetails.is_active
                          ? "Cannot add values to an inactive lookup group."
                          : undefined
                      }
                    >
                      <Plus className="h-4 w-4" /> Add Value
                    </Button>
                  );
                })()}
              </div>
            </div>

            <ReusableTable
              columns={columns}
              data={values}
              actions={actions}
              page={currentPage}
              pageSize={entriesPerPage}
              totalRecords={totalValues}
              loading={isLoadingValues}
              emptyMessage={
                groups.length === 0
                  ? "No lookup groups available. Please create a lookup group to get started."
                  : !activeGroup || !activeGroupDetails
                  ? "Select a lookup group to view its values."
                  : "No lookup values available for this group."
              }
              onChangePage={(p) => setCurrentPage(p)}
              onChangePageSize={(s) => {
                setEntriesPerPage(s);
                setCurrentPage(1);
              }}
              showRowsPerPage={false}
            />
          </div>
        </div>
      </div>

      {/* Add Value Dialog */}
      <Dialog open={isNewValueOpen} onOpenChange={setIsNewValueOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Add New Value</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Code <span className="text-red-500">*</span></label>
                <Input
                  placeholder="e.g., PENDING"
                  value={newValueForm.code}
                  onChange={(e) => { setNewValueForm({ ...newValueForm, code: e.target.value }); setValueFormErrors({ ...valueFormErrors, code: '' }); }}
                  className={cn("h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white", valueFormErrors.code && "border-red-500 focus-visible:ring-red-500")}
                />
                {valueFormErrors.code && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{valueFormErrors.code}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Display Value <span className="text-red-500">*</span></label>
                <Input
                  placeholder="e.g., Pending Status"
                  value={newValueForm.displayValue}
                  onChange={(e) => { setNewValueForm({ ...newValueForm, displayValue: e.target.value }); setValueFormErrors({ ...valueFormErrors, displayValue: '' }); }}
                  className={cn("h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white", valueFormErrors.displayValue && "border-red-500 focus-visible:ring-red-500")}
                />
                {valueFormErrors.displayValue && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{valueFormErrors.displayValue}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Sort Order</label>
                <Input
                  type="number"
                  value={newValueForm.sortOrder}
                  onChange={(e) => { setNewValueForm({ ...newValueForm, sortOrder: Number(e.target.value) }); setValueFormErrors({ ...valueFormErrors, sortOrder: '' }); }}
                  className={cn("h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white", valueFormErrors.sortOrder && "border-red-500 focus-visible:ring-red-500")}
                />
                {valueFormErrors.sortOrder && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{valueFormErrors.sortOrder}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Status</label>
                <CustomSearchSelect
                  options={[
                    { label: 'Active', value: 'Active' },
                    { label: 'Inactive', value: 'Inactive' }
                  ]}
                  value={newValueForm.status}
                  onChange={(val) => setNewValueForm({ ...newValueForm, status: val || '' })}
                  placeholder="Status"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Extra Configurations</label>
                <Button variant="ghost" size="sm" className="h-6 px-2 text-blue-600 hover:bg-blue-50" onClick={() => setNewValueForm({ ...newValueForm, extra: [...newValueForm.extra, { key: '', value: '' }] })}>
                  <Plus className="h-3 w-3 mr-1" /> Add Key
                </Button>
              </div>
              <div className="space-y-2 max-h-[120px] overflow-y-auto pr-1 custom-scrollbar">
                {newValueForm.extra.map((field: any, index: number) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input placeholder="Key" value={field.key} onChange={(e) => { const newExtra = [...newValueForm.extra]; newExtra[index].key = e.target.value; setNewValueForm({ ...newValueForm, extra: newExtra }); }} className="h-8 text-xs font-mono dark:bg-slate-800 dark:border-slate-700 dark:text-white" autoComplete="off" />
                    <Input placeholder="Value" value={field.value} onChange={(e) => { const newExtra = [...newValueForm.extra]; newExtra[index].value = e.target.value; setNewValueForm({ ...newValueForm, extra: newExtra }); }} className="h-8 text-xs font-mono dark:bg-slate-800 dark:border-slate-700 dark:text-white" autoComplete="off" />
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 shrink-0 hover:bg-rose-50" onClick={() => { const newExtra = [...newValueForm.extra]; newExtra.splice(index, 1); setNewValueForm({ ...newValueForm, extra: newExtra }); }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
                {newValueForm.extra.length === 0 && (
                  <div className="text-xs text-slate-400 text-center py-3 border border-dashed rounded-lg border-slate-200 bg-slate-50 dark:bg-slate-800/50 dark:border-slate-700">No extra configurations added.</div>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsNewValueOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateValue} style={{ backgroundColor: primaryColor }}>
              Save Value
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Value Dialog */}
      <Dialog open={isEditValueOpen} onOpenChange={setIsEditValueOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Value</DialogTitle>
          </DialogHeader>
          {editValueForm && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Code <span className="text-red-500">*</span></label>
                  <Input
                    placeholder="e.g., PENDING"
                    value={editValueForm.code}
                    onChange={(e) => { setEditValueForm({ ...editValueForm, code: e.target.value }); setValueFormErrors({ ...valueFormErrors, code: '' }); }}
                    className={cn("h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white", valueFormErrors.code && "border-red-500 focus-visible:ring-red-500")}
                  />
                  {valueFormErrors.code && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{valueFormErrors.code}</p>}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Display Value <span className="text-red-500">*</span></label>
                  <Input
                    placeholder="e.g., Pending Status"
                    value={editValueForm.displayValue}
                    onChange={(e) => { setEditValueForm({ ...editValueForm, displayValue: e.target.value }); setValueFormErrors({ ...valueFormErrors, displayValue: '' }); }}
                    className={cn("h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white", valueFormErrors.displayValue && "border-red-500 focus-visible:ring-red-500")}
                  />
                  {valueFormErrors.displayValue && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{valueFormErrors.displayValue}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Sort Order</label>
                  <Input
                    type="number"
                    value={editValueForm.sortOrder}
                    onChange={(e) => { setEditValueForm({ ...editValueForm, sortOrder: Number(e.target.value) }); setValueFormErrors({ ...valueFormErrors, sortOrder: '' }); }}
                    className={cn("h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white", valueFormErrors.sortOrder && "border-red-500 focus-visible:ring-red-500")}
                  />
                  {valueFormErrors.sortOrder && <p className="text-xs text-red-500 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3" />{valueFormErrors.sortOrder}</p>}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Status</label>
                  <CustomSearchSelect
                    options={[
                      { label: 'Active', value: 'Active' },
                      { label: 'Inactive', value: 'Inactive' }
                    ]}
                    value={editValueForm.status}
                    onChange={(val) => setEditValueForm({ ...editValueForm, status: val || '' })}
                    placeholder="Status"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Extra Configurations</label>
                  <Button variant="ghost" size="sm" className="h-6 px-2 text-blue-600 hover:bg-blue-50" onClick={() => setEditValueForm({ ...editValueForm, extra: [...(editValueForm.extra || []), { key: '', value: '' }] })}>
                    <Plus className="h-3 w-3 mr-1" /> Add Key
                  </Button>
                </div>
                <div className="space-y-2 max-h-[120px] overflow-y-auto pr-1 custom-scrollbar">
                  {(editValueForm.extra || []).map((field: any, index: number) => (
                    <div key={index} className="flex items-center gap-2">
                      <Input placeholder="Key" value={field.key} onChange={(e) => { const newExtra = [...editValueForm.extra]; newExtra[index].key = e.target.value; setEditValueForm({ ...editValueForm, extra: newExtra }); }} className="h-8 text-xs font-mono dark:bg-slate-800 dark:border-slate-700 dark:text-white" autoComplete="off" />
                      <Input placeholder="Value" value={field.value} onChange={(e) => { const newExtra = [...editValueForm.extra]; newExtra[index].value = e.target.value; setEditValueForm({ ...editValueForm, extra: newExtra }); }} className="h-8 text-xs font-mono dark:bg-slate-800 dark:border-slate-700 dark:text-white" autoComplete="off" />
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 shrink-0 hover:bg-rose-50" onClick={() => { const newExtra = [...editValueForm.extra]; newExtra.splice(index, 1); setEditValueForm({ ...editValueForm, extra: newExtra }); }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  {(!editValueForm.extra || editValueForm.extra.length === 0) && (
                    <div className="text-xs text-slate-400 text-center py-3 border border-dashed rounded-lg border-slate-200 bg-slate-50 dark:bg-slate-800/50 dark:border-slate-700">No extra configurations added.</div>
                  )}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsEditValueOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdateValue} style={{ backgroundColor: primaryColor }}>
              Update Value
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationDeleteBox
        isOpen={deleteValueId !== null}
        onClose={() => setDeleteValueId(null)}
        onConfirm={handleDelete}
      />

      <ConfirmationDeleteBox
        isOpen={deleteGroupId !== null}
        onClose={() => setDeleteGroupId(null)}
        onConfirm={handleDeleteGroup}
      />
    </motion.div>
  );
}
