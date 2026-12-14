import { Menu, Bell, Sun, Moon, Monitor, Sparkles, Camera, Briefcase, ShieldCheck, Phone, MapPin, Globe, RotateCw, Loader2, Search, Mail, CheckCircle2, XCircle, AlertCircle, ClipboardCheck, Pencil, X, Volume2, Check } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useApprovalStore } from '@/store/useApprovalStore';
import { userService } from '@/services/admin/userService';
import { NOTIFICATION_TONES, playNotificationTone } from '@/lib/notificationSound';
import { getDesktopNotificationPermission, requestDesktopNotificationPermission, testDesktopNotification, DesktopNotificationPermissionStatus } from '@/lib/desktopNotification';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Navigation } from './Navigation';
import { MailConfigModal } from './MailConfigModal';
import { ScrollArea } from '@/components/ui/scroll-area';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

export function Header() {
  const { toggleSidebar, primaryColor, mode, setMode, setPrimaryColor, user, updateUserProfile } = useStore();
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  const notifications = useNotificationStore((state) => state.notifications);
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const markAllAsRead = useNotificationStore((state) => state.markAllAsRead);
  const fetchNotifications = useNotificationStore((state) => state.fetchNotifications);
  const isNotificationsLoading = useNotificationStore((state) => state.isLoading);
  const activePendingApprovals = useApprovalStore((state) => state.pendingCount);

  const authUser = useAuthStore((state) => state.user);

  useEffect(() => {
    if (authUser) {
      const name = authUser.username ||
        (authUser.first_name || authUser.last_name
          ? `${authUser.first_name || ''} ${authUser.last_name || ''}`.trim()
          : '');

      if (!user || user.name !== name || user.email !== (authUser.email || '')) {
        const authLocation = [authUser.user_city, authUser.user_state].filter(Boolean).join(', ') || authUser.user_street || '';
        updateUserProfile({
          name: name,
          email: authUser.email || '',
          role: authUser.role_detail?.name || authUser.designation || '',
          jobTitle: authUser.designation || '',
          phone: authUser.user_phone || authUser.user_mobile || '',
          location: authLocation,
          workspace: authUser.user_module || authUser.machine_name || '',
          workspaceRole: authUser.role_detail?.name || authUser.designation || '',
          bio: authUser.user_remarks || '',
        });
      }

      if (authUser.user_appmode && authUser.user_appmode !== mode) {
        setMode(authUser.user_appmode as any);
      }
      if (authUser.user_theme && authUser.user_theme !== primaryColor) {
        setPrimaryColor(authUser.user_theme);
      }
      if (authUser.user_notification_tone) {
        setNotificationTone(authUser.user_notification_tone);
      }
    }
  }, [authUser?.id, authUser?.username]);

  const [notificationTone, setNotificationTone] = useState<string>(
    authUser?.user_notification_tone || 'chime'
  );

  const [desktopPermission, setDesktopPermission] = useState<DesktopNotificationPermissionStatus>('default');

  useEffect(() => {
    setDesktopPermission(getDesktopNotificationPermission());
  }, []);

  const updateThemeMode = async (newMode: 'light' | 'dark' | 'system') => {
    setMode(newMode);
    useAuthStore.getState().updateUser({ user_appmode: newMode });
    const userId = authUser?.id || authUser?.user_id;
    if (userId) {
      try {
        await apiClient.patch('/api/auth/user/', { id: userId, user_appmode: newMode });
      } catch (e) {
        console.error('Failed to sync user_appmode:', e);
      }
    }
  };

  const updatePrimaryColor = async (newColor: string) => {
    setPrimaryColor(newColor);
    useAuthStore.getState().updateUser({ user_theme: newColor });
    const userId = authUser?.id || authUser?.user_id;
    if (userId) {
      try {
        await apiClient.patch('/api/auth/user/', { id: userId, user_theme: newColor });
      } catch (e) {
        console.error('Failed to sync user_theme:', e);
      }
    }
  };

  const updateNotificationTone = async (newTone: string) => {
    setNotificationTone(newTone);
    setFormNotificationTone(newTone);
    useAuthStore.getState().updateUser({ user_notification_tone: newTone });
    playNotificationTone(newTone);
    const userId = authUser?.id || authUser?.user_id;
    if (userId) {
      try {
        await apiClient.patch('/api/auth/user/', { id: userId, user_notification_tone: newTone });
        const toneName = NOTIFICATION_TONES.find(t => t.id === newTone)?.name || newTone;
        toast.success(`Notification sound set to ${toneName}`);
      } catch (e) {
        console.error('Failed to sync user_notification_tone:', e);
      }
    }
  };

  const formatDateTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return dateStr;
    }
  };
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isMailConfigOpen, setIsMailConfigOpen] = useState(false);

  // Local state for profile inline editing
  const [isEditing, setIsEditing] = useState(false);
  const [formName, setFormName] = useState(user.name);
  const [formEmail, setFormEmail] = useState(user.email);
  const [formJobTitle, setFormJobTitle] = useState(user.jobTitle);
  const [formRole, setFormRole] = useState(user.role);
  const [formPhone, setFormPhone] = useState(user.phone);
  const [formLocation, setFormLocation] = useState(user.location);
  const [formBio, setFormBio] = useState(user.bio);
  const [formAvatarUrl, setFormAvatarUrl] = useState(user.avatarUrl);
  const [formNotificationTone, setFormNotificationTone] = useState(authUser?.user_notification_tone || 'chime');
  const [isCustomAvatarOpen, setIsCustomAvatarOpen] = useState(false);
  const [customAvatarInput, setCustomAvatarInput] = useState('');

  // Dynamically load user profile from backend API whenever dialog opens
  const handleOpenProfileDialog = async (open: boolean) => {
    setIsProfileOpen(open);
    if (open) {
      setIsEditing(false);
      setIsCustomAvatarOpen(false);

      const userId = authUser?.id || authUser?.user_id || (typeof window !== 'undefined' ? localStorage.getItem('userId') : null);
      if (userId) {
        try {
          const apiUserData = await userService.getUserById(userId);
          if (apiUserData) {
            const dynamicName = apiUserData.username ||
              (apiUserData.first_name || apiUserData.last_name
                ? `${apiUserData.first_name || ''} ${apiUserData.last_name || ''}`.trim()
                : '');

            if (apiUserData.user_appmode) {
              setMode(apiUserData.user_appmode as any);
            }
            if (apiUserData.user_theme) {
              setPrimaryColor(apiUserData.user_theme);
            }
            if (apiUserData.user_notification_tone) {
              setNotificationTone(apiUserData.user_notification_tone);
              setFormNotificationTone(apiUserData.user_notification_tone);
              useAuthStore.getState().updateUser({ user_notification_tone: apiUserData.user_notification_tone });
            }

            const dynamicLocation = [apiUserData.user_city, apiUserData.user_state].filter(Boolean).join(', ') || apiUserData.user_street || '';
            const dynamicRole = apiUserData.role_detail?.name || apiUserData.designation || '';
            const dynamicJobTitle = apiUserData.designation || '';
            const dynamicPhone = apiUserData.user_phone || apiUserData.user_mobile || '';
            const dynamicWorkspace = apiUserData.user_module || apiUserData.machine_name || '';
            const dynamicBio = apiUserData.user_remarks || '';

            updateUserProfile({
              name: dynamicName,
              email: apiUserData.email || '',
              role: dynamicRole,
              jobTitle: dynamicJobTitle,
              phone: dynamicPhone,
              location: dynamicLocation,
              workspace: dynamicWorkspace,
              workspaceRole: dynamicRole,
              bio: dynamicBio,
            });

            setFormName(dynamicName);
            setFormEmail(apiUserData.email || '');
            setFormJobTitle(dynamicJobTitle);
            setFormRole(dynamicRole);
            setFormPhone(dynamicPhone);
            setFormLocation(dynamicLocation);
            setFormBio(dynamicBio);
            setFormAvatarUrl(user.avatarUrl);
          }
        } catch (e) {
          // Fallback to store values if backend query fails
        }
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error("Please select an image smaller than 2MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setFormAvatarUrl(reader.result);
          toast.success("Image selected successfully!");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error("Username cannot be empty");
      return;
    }
    if (!formEmail.trim()) {
      toast.error("Email cannot be empty");
      return;
    }

    const toastId = toast.loading("Saving profile changes...");
    try {
      const parts = formName.trim().split(' ');
      const firstName = parts[0] || '';
      const lastName = parts.slice(1).join(' ') || '';

      const locationParts = formLocation.split(',').map((p: string) => p.trim()).filter(Boolean);
      const patchPayload: Record<string, any> = {
        username: formName.trim(),
        first_name: firstName,
        last_name: lastName,
        email: formEmail.trim(),
        designation: formJobTitle.trim(),
        user_phone: formPhone.trim(),
        user_city: locationParts[0] || '',
        user_state: locationParts.slice(1).join(', ') || '',
        user_remarks: formBio.trim(),
        user_appmode: mode,
        user_theme: primaryColor,
        user_notification_tone: formNotificationTone,
      };

      const userId = authUser?.id || authUser?.user_id || (typeof window !== 'undefined' ? localStorage.getItem('userId') : null);
      if (userId) {
        patchPayload.id = userId;
      }

      await apiClient.patch('/api/auth/user/', patchPayload);

      setNotificationTone(formNotificationTone);
      useAuthStore.getState().updateUser({ user_notification_tone: formNotificationTone });

      updateUserProfile({
        name: formName.trim(),
        email: formEmail.trim(),
        jobTitle: formJobTitle.trim(),
        role: formRole.trim(),
        phone: formPhone.trim(),
        location: formLocation.trim(),
        bio: formBio.trim(),
        avatarUrl: formAvatarUrl,
      });

      toast.success("Profile updated successfully!", { id: toastId });
      setIsEditing(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile", { id: toastId });
    }
  };

  const currentTheme = mode === 'system'
    ? (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : mode;

  const toggleThemeMode = () => {
    updateThemeMode(currentTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <header className="fixed top-0 z-40 w-full border-b border-slate-200/60 dark:border-slate-800/60 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl shadow-[0_2px_12px_-3px_rgba(0,0,0,0.06)] dark:shadow-[0_2px_12px_-3px_rgba(0,0,0,0.35)] transition-all duration-300">
      {/* Top subtle primary accent line */}
      <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--primary)] to-transparent opacity-85 pointer-events-none" />

      <div className="flex h-14 sm:h-16 items-center justify-between px-2.5 sm:px-4 md:px-8 max-w-[1920px] mx-auto">
        {/* Left side: Hamburger button & Logo */}
        <div className="flex items-center gap-1.5 sm:gap-3 md:gap-4">
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetTrigger render={
              <Button
                variant="outline"
                size="icon"
                className="md:hidden h-8 w-8 sm:h-9 sm:w-9 rounded-full border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/80 shadow-2xs hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
                title="Open Navigation Menu"
              />
            }>
              <Menu className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-slate-600 dark:text-slate-300" />
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px] sm:w-[320px] max-w-[85vw] h-full max-h-[100dvh] p-0 flex flex-col gap-0 bg-white dark:bg-slate-950 border-r border-slate-200/80 dark:border-slate-850 overflow-hidden">
              <SheetHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/50 shrink-0">
                <SheetTitle className="flex items-center gap-2.5 text-left">
                  <img
                    src="/textiles.png"
                    alt="Indra Logo"
                    className="h-9 sm:h-10 w-auto rounded-md drop-shadow-xs object-contain cursor-pointer"
                    onClick={() => {
                      setIsSheetOpen(false);
                      navigate('/dashboard');
                    }}
                  />

                </SheetTitle>
                <SheetDescription className="sr-only">Mobile Navigation Menu</SheetDescription>
              </SheetHeader>
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 overscroll-contain custom-scrollbar">
                <Navigation onNavigate={() => setIsSheetOpen(false)} />
              </div>
              {/* Profile summary at bottom of mobile drawer */}
              <div className="p-3 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-2 shrink-0 mt-auto">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar className="h-8 w-8 ring-1 ring-slate-200 dark:ring-slate-700">
                    <AvatarImage src={user.avatarUrl} alt={user.name} />
                    <AvatarFallback className="bg-pink-100 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 font-bold text-xs">
                      {user.name ? user.name.split(' ').map(n => n[0]).join('').toUpperCase() : 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{user.name}</span>
                    <span className="text-[10px] text-slate-400 truncate">{user.jobTitle || 'Team Member'}</span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    setIsSheetOpen(false);
                    await logout();
                    navigate('/login');
                  }}
                  className="h-7 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-bold rounded-lg cursor-pointer"
                >
                  Logout
                </Button>
              </div>
            </SheetContent>
          </Sheet>

          <Button
            variant="outline"
            size="icon"
            onClick={toggleSidebar}
            className="hidden md:flex h-10 w-10 rounded-full border border-slate-200/60 dark:border-slate-800/60 bg-white/60 dark:bg-slate-900/60 shadow-xs hover:shadow-md hover:bg-white dark:hover:bg-slate-800 active:scale-95 transition-all duration-200 cursor-pointer"
            title="Toggle Sidebar"
          >
            <Menu className="h-5 w-5 text-slate-600 dark:text-slate-300" />
          </Button>

          <div className="flex items-center gap-2 ml-0.5 sm:ml-2">
            <img
              src="/textiles.png"
              alt="Indra Logo"
              className="h-9 sm:h-11 md:h-13 w-auto rounded-sm drop-shadow-sm hover:drop-shadow-md hover:scale-102 transition-all duration-300 cursor-pointer object-contain"
              onClick={() => navigate('/dashboard')}
              title="Indra ERP Home"
            />
          </div>
        </div>

        {/* Right side: Notifications, Approvals, Settings & User profile */}
        <div className="flex items-center gap-1 sm:gap-2 md:gap-3">
          {/* Mail Config Icon Button */}
          <Button
            variant="outline"
            size="icon"
            onClick={() => setIsMailConfigOpen(true)}
            className="relative h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 rounded-full border border-slate-200/60 dark:border-slate-800/60 bg-white/60 dark:bg-slate-900/60 shadow-2xs hover:shadow-xs hover:bg-white dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer active:scale-95 transition-all duration-200"
            title="Mail Config"
          >
            <Mail className="h-4 w-4 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5 text-slate-600 dark:text-slate-400" />
          </Button>

          {/* Approvals Icon Button */}
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate('/approvals')}
            className="relative h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 rounded-full border border-slate-200/60 dark:border-slate-800/60 bg-white/60 dark:bg-slate-900/60 shadow-2xs hover:shadow-xs hover:bg-white dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer active:scale-95 transition-all duration-200"
            title="Approvals"
          >
            <ClipboardCheck className="h-4 w-4 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5 text-slate-600 dark:text-slate-400" />
            {activePendingApprovals > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[17px] sm:min-w-[19px] h-4 sm:h-4.5 px-1 rounded-full bg-amber-500 text-[9px] sm:text-[10px] font-bold text-white flex items-center justify-center shadow-xs animate-pulse">
                {activePendingApprovals > 99 ? '99+' : activePendingApprovals}
              </span>
            )}
          </Button>

          {/* Notifications Dropdown */}
          <DropdownMenu onOpenChange={(open) => {
            if (open) {
              fetchNotifications();
              markAllAsRead();
            }
          }}>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  className="relative h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 rounded-full border border-slate-200/60 dark:border-slate-800/60 bg-white/60 dark:bg-slate-900/60 shadow-2xs hover:shadow-xs hover:bg-white dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer active:scale-95 transition-all duration-200"
                  title="Notifications"
                >
                  <Bell className="h-4 w-4 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5 text-slate-600 dark:text-slate-400" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] sm:min-w-[19px] h-4 sm:h-4.5 px-1 rounded-full bg-rose-500 text-[9px] sm:text-[10px] font-bold text-white flex items-center justify-center shadow-xs animate-pulse">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Button>
              }
            />
            <DropdownMenuContent className="w-[calc(100vw-24px)] sm:w-96 max-w-[420px] p-0 overflow-hidden flex flex-col bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl" align="end">
              <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4" style={{ color: primaryColor }} />
                  <span className="font-bold text-sm text-slate-900 dark:text-white">Notifications</span>
                  {unreadCount > 0 && (
                    <Badge variant="secondary" className="text-[10px] h-4 px-1.5 font-bold">
                      {unreadCount} new
                    </Badge>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    fetchNotifications();
                  }}
                  disabled={isNotificationsLoading}
                  className="h-7 w-7 rounded-full text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  title="Refresh notifications"
                >
                  <RotateCw className={cn("h-3.5 w-3.5", isNotificationsLoading && "animate-spin")} />
                </Button>
              </div>

              {/* Native Desktop / System Notification Status Banner */}
              {desktopPermission === 'granted' ? (
                <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    System Notifications: <strong className="text-emerald-600 dark:text-emerald-400">Active</strong>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      testDesktopNotification();
                    }}
                    className="text-[9px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Test Toast
                  </button>
                </div>
              ) : desktopPermission === 'insecure' ? (
                <div className="mx-2.5 my-2 p-2.5 rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-gradient-to-r from-amber-50/90 to-orange-50/70 dark:from-amber-950/40 dark:to-orange-950/30 flex items-center justify-between gap-2 shadow-2xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                        Desktop Alerts (Requires HTTPS)
                      </p>
                      <p className="text-[9px] text-slate-500 dark:text-slate-400 leading-tight">
                        In-app alerts & sound are active. OS popups require HTTPS.
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      const host = typeof window !== 'undefined' ? window.location.host : 'this site';
                      toast.info(
                        `Web browsers require a secure HTTPS connection for native OS desktop notifications. When accessing via HTTP (${host}), all in-app sounds, badges, and notification popups will continue to work normally.`,
                        { duration: 8000 }
                      );
                    }}
                    className="h-6 text-[10px] font-bold px-2 rounded-lg border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 shrink-0 cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-900/50"
                  >
                    Info
                  </Button>
                </div>
              ) : (
                <div className="mx-2.5 my-2 p-2.5 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-gradient-to-r from-blue-50/90 to-indigo-50/70 dark:from-blue-950/40 dark:to-indigo-950/30 flex items-center justify-between gap-2 shadow-2xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Monitor className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                        Desktop System Alerts
                      </p>
                      <p className="text-[9px] text-slate-500 dark:text-slate-400 leading-tight">
                        Receive alerts even outside this application
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={async (e) => {
                      e.stopPropagation();
                      const status = await requestDesktopNotificationPermission();
                      setDesktopPermission(status);
                      const host = typeof window !== 'undefined' ? window.location.host : 'this site';
                      if (status === 'granted') {
                        toast.success('Desktop Notifications enabled! You will now receive system alerts outside the browser.');
                        testDesktopNotification();
                      } else if (status === 'insecure') {
                        toast.warning('Desktop notifications require a secure connection (HTTPS). In-app alerts and sounds are active.');
                      } else if (status === 'denied') {
                        toast.error(`Desktop notifications are blocked in your browser settings. Please allow notifications for ${host}.`);
                      }
                    }}
                    className="h-6 text-[10px] font-bold px-2.5 rounded-lg text-white shrink-0 cursor-pointer shadow-xs"
                    style={{ backgroundColor: primaryColor }}
                  >
                    Enable
                  </Button>
                </div>
              )}

              {isNotificationsLoading && notifications.length === 0 ? (
                <div className="py-8 px-4 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin" style={{ color: primaryColor }} />
                  <span>Loading notifications...</span>
                </div>
              ) : notifications.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-slate-400 dark:text-slate-500">
                  No notifications found
                </div>
              ) : (
                <ScrollArea className="max-h-[340px] overflow-y-auto p-1">
                  {notifications.map((n) => {
                    const cleanMsg = (n.message || '')
                      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
                      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
                      .replace(/<[^>]+>/g, ' ')
                      .replace(/body\s*\{[^}]*\}/gi, '')
                      .replace(/\s+/g, ' ')
                      .split("payload: {")[0]
                      .trim();
                    const notifKey = n.id || n.notification_id || Math.random();

                    return (
                      <DropdownMenuItem
                        key={notifKey}
                        className={cn(
                          "cursor-pointer gap-1 flex flex-col items-start p-3 border-b border-slate-100 dark:border-slate-850 last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors rounded-lg",
                          !n.is_read && "bg-slate-50/60 dark:bg-slate-900/40"
                        )}
                      >
                        <div className="w-full flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
                            {n.title}
                          </p>
                          {!n.is_read && (
                            <span className="h-2 w-2 rounded-full shrink-0 mt-1" style={{ backgroundColor: primaryColor }} />
                          )}
                        </div>
                        {cleanMsg && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                            {cleanMsg}
                          </p>
                        )}
                        <p className="text-[9px] text-slate-400 dark:text-slate-500 font-medium self-end mt-1">
                          {formatDateTime(n.created_at)}
                        </p>
                      </DropdownMenuItem>
                    );
                  })}
                </ScrollArea>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Dark / Light Toggle Button */}
          <Button
            variant="outline"
            size="icon"
            onClick={toggleThemeMode}
            className="h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 rounded-full border border-slate-200/60 dark:border-slate-800/60 bg-white/60 dark:bg-slate-900/60 shadow-2xs hover:shadow-xs hover:bg-white dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer active:scale-95 transition-all duration-200"
            title={currentTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {currentTheme === 'dark' ? (
              <Sun className="h-4 w-4 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5 text-slate-600 dark:text-slate-400" />
            ) : (
              <Moon className="h-4 w-4 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5 text-slate-600 dark:text-slate-400" />
            )}
          </Button>

          {/* Vertical Divider */}
          <div className="h-4 sm:h-5 md:h-6 w-px bg-slate-200/70 dark:bg-slate-800/70 mx-0.5 sm:mx-1" />

          {/* Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  className="relative h-9 sm:h-10 md:h-11 py-1 px-1 sm:px-2 md:px-3 flex items-center gap-1.5 sm:gap-2.5 hover:bg-white/60 dark:hover:bg-slate-800/60 rounded-full border border-transparent hover:border-slate-200/50 dark:hover:border-slate-700/50 hover:shadow-2xs active:scale-95 transition-all duration-200 cursor-pointer"
                >
                  <div className="flex flex-col items-end text-right hidden md:flex">
                    <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight truncate max-w-[140px]">{user.name}</span>
                    <span className="text-[9px] sm:text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate max-w-[140px]">{user.jobTitle}</span>
                  </div>
                  <Avatar size="lg" className="h-7 w-7 sm:h-8 sm:w-8 md:h-9 md:w-9 ring-2 ring-white dark:ring-slate-950 shadow-xs">
                    <AvatarImage src={user.avatarUrl} alt={user.name} />
                    <AvatarFallback className="bg-pink-100 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 font-bold text-xs sm:text-sm">
                      {user.name ? user.name.split(' ').map(n => n[0]).join('').toUpperCase() : 'RJ'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              }
            />
            <DropdownMenuContent className="w-56" align="end">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user.name}</p>
                    <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setIsProfileOpen(true)}>Profile</DropdownMenuItem>

                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="gap-2 cursor-pointer flex items-center">
                    <Sparkles className="h-4 w-4 text-slate-500" />
                    <span>Theme Options</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-56 p-2 space-y-3 dark:bg-slate-900 border dark:border-slate-800 shadow-md">

                    {/* Mode Selector */}
                    <div className="space-y-1.5 px-2">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Color Mode</span>
                      <div className="grid grid-cols-3 gap-1 pt-1">
                        {[
                          { id: 'light', icon: Sun, label: 'Light' },
                          { id: 'dark', icon: Moon, label: 'Dark' },
                          { id: 'system', icon: Monitor, label: 'Sys' }
                        ].map((m) => {
                          const IconComp = m.icon;
                          const isSel = mode === m.id;
                          return (
                            <button
                              type="button"
                              key={m.id}
                              onClick={() => updateThemeMode(m.id as any)}
                              className={`py-1.5 flex flex-col items-center justify-center rounded-lg border text-[10px] font-semibold gap-1 transition-all ${isSel
                                ? 'bg-blue-50 border-blue-200 text-blue-600 dark:bg-blue-950/20'
                                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
                                }`}
                            >
                              <IconComp className="h-3.5 w-3.5" />
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <DropdownMenuSeparator />

                    {/* Primary Color Selector */}
                    <div className="space-y-1.5 px-2 pb-1">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Primary Color</span>
                      <div className="grid grid-cols-4 gap-2 pt-1.5">
                        {[
                          { name: 'Sky Blue', value: '#26B1F3' },
                          { name: 'Blue', value: '#3b82f6' },
                          { name: 'Indigo', value: '#6366f1' },
                          { name: 'Violet', value: '#8b5cf6' },
                          { name: 'Emerald', value: '#10b981' },
                          { name: 'Orange', value: '#f97316' },
                          { name: 'Rose', value: '#f43f5e' },
                          { name: 'Deep Red', value: '#880808' },
                          { name: 'Zinc', value: '#71717a' },
                        ].map((color) => (
                          <button
                            type="button"
                            key={color.value}
                            onClick={() => updatePrimaryColor(color.value)}
                            className={`h-6 w-6 rounded-full border transition-all hover:scale-110 flex items-center justify-center shrink-0 ${primaryColor === color.value
                              ? 'border-slate-800 dark:border-white ring-1 ring-slate-800 dark:ring-white'
                              : 'border-transparent'
                              }`}
                            style={{ backgroundColor: color.value }}
                            title={color.name}
                          >
                            {primaryColor === color.value && (
                              <span className="text-[8px] text-white">✓</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                  </DropdownMenuSubContent>
                </DropdownMenuSub>

                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="gap-2 cursor-pointer flex items-center">
                    <Volume2 className="h-4 w-4 text-slate-500" />
                    <span>Notification Sound</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-60 p-2 space-y-1 dark:bg-slate-900 border dark:border-slate-800 shadow-md">
                    <div className="px-2 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center justify-between">
                      <span>Sound Preset</span>
                      <span className="text-[8px] font-normal lowercase text-slate-400">click to play & set</span>
                    </div>
                    {NOTIFICATION_TONES.map((tone) => {
                      const isSel = (authUser?.user_notification_tone || notificationTone) === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => updateNotificationTone(tone.id)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-all text-left ${isSel
                            ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 font-bold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium'
                            }`}
                        >
                          <div className="flex flex-col">
                            <span className="leading-tight">{tone.name}</span>
                            <span className="text-[10px] text-slate-400 font-normal leading-tight">{tone.description}</span>
                          </div>
                          {isSel && <Check className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 ml-1.5" />}
                        </button>
                      );
                    })}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>

                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={async () => { await logout(); navigate('/login'); }} className="text-red-600">Log out</DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Dialog open={isProfileOpen} onOpenChange={handleOpenProfileDialog}>
            <DialogContent className="w-[calc(100vw-24px)] sm:w-full sm:max-w-[480px] max-h-[90vh] sm:max-h-[85vh] p-0 flex flex-col overflow-hidden border dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xl dark:bg-slate-900 transition-all duration-300">
              <DialogTitle className="sr-only">User Profile</DialogTitle>
              <DialogDescription className="sr-only">View and manage your personal profile settings and notification preferences</DialogDescription>

              {/* Profile Background Banner + Overlapping Avatar */}
              <div className="relative shrink-0">
                <div
                  className="h-24 sm:h-32 w-full relative transition-all duration-300"
                  style={{
                    background: `linear-gradient(135deg, ${primaryColor}dd, ${primaryColor})`
                  }}
                >
                  {/* Decorative particles */}
                  <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
                </div>

                {/* Profile Picture Overlap */}
                <div className="absolute -bottom-10 sm:-bottom-12 left-4 sm:left-6 z-10">
                  <div className="relative group">
                    <Avatar className="!h-20 !w-20 sm:!h-24 sm:!w-24 rounded-full border-3 sm:border-4 border-white dark:border-slate-900 shadow-md bg-white">
                      <AvatarImage src={isEditing ? formAvatarUrl : user.avatarUrl} alt={formName} />
                      <AvatarFallback className="bg-pink-100 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 font-bold text-xl sm:text-2xl">
                        {(isEditing ? formName : user.name).split(' ').map(n => n[0]).join('').toUpperCase() || 'US'}
                      </AvatarFallback>
                    </Avatar>

                    {isEditing && (
                      <label
                        className="absolute bottom-0 right-0 p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-2 border-white dark:border-slate-900 shadow-sm transition-colors cursor-pointer flex items-center justify-center"
                        title="Upload Custom Picture"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleFileUpload}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Profile Content Container (Scrollable on mobile) */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-4 sm:pb-6 relative text-left overscroll-contain">

                {/* Identity header */}
                <div className="pt-12 sm:pt-14">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                        {isEditing ? formName || 'New User' : user.name}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-400 font-semibold mt-0.5 truncate">
                        {isEditing ? formEmail || 'email@example.com' : user.email}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30 rounded-md font-bold uppercase text-[9px] tracking-wider py-0.5 px-2">
                        Active
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (isEditing) {
                            setIsEditing(false);
                          } else {
                            setFormName(user.name);
                            setFormEmail(user.email);
                            setFormJobTitle(user.jobTitle);
                            setFormRole(user.role);
                            setFormPhone(user.phone);
                            setFormLocation(user.location);
                            setFormBio(user.bio);
                            setFormAvatarUrl(user.avatarUrl);
                            setIsEditing(true);
                          }
                        }}
                        className="h-7 sm:h-8 px-2 sm:px-2.5 gap-1 font-bold text-[11px] sm:text-xs rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title={isEditing ? "Cancel Editing" : "Edit Profile"}
                      >
                        {isEditing ? (
                          <>
                            <X className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-500" />
                            <span>Cancel</span>
                          </>
                        ) : (
                          <>
                            <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" style={{ color: primaryColor }} />
                            <span>Edit</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Main Content Area */}
                {isEditing ? (
                  <form onSubmit={handleSaveProfile} className="mt-4 sm:mt-5 space-y-3.5 sm:space-y-4">
                    {/* Preset Avatars block */}
                    <div className="space-y-1.5 bg-slate-50/50 dark:bg-slate-950/20 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border dark:border-slate-850">
                      <span className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider block">Avatar Presets</span>
                      <div className="flex items-center gap-1.5 sm:gap-2 pt-1 flex-wrap">
                        {[
                          'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
                          'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80',
                          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
                          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
                          'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
                        ].map((url, idx) => (
                          <button
                            type="button"
                            key={idx}
                            onClick={() => setFormAvatarUrl(url)}
                            className="h-7 w-7 sm:h-8 sm:w-8 rounded-full overflow-hidden border-2 transition-all hover:scale-110 cursor-pointer shrink-0"
                            style={{
                              borderColor: formAvatarUrl === url ? primaryColor : 'transparent',
                              boxShadow: formAvatarUrl === url ? `0 0 0 2px ${primaryColor}40` : 'none'
                            }}
                          >
                            <img src={url} className="h-full w-full object-cover" alt={`Preset ${idx + 1}`} />
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => setIsCustomAvatarOpen(!isCustomAvatarOpen)}
                          className="h-7 w-7 sm:h-8 sm:w-8 rounded-full border border-dashed flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 text-xs transition-all cursor-pointer shrink-0"
                          style={{ borderColor: isCustomAvatarOpen ? primaryColor : 'transparent' }}
                          title="Enter Custom Image URL"
                        >
                          <Globe className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {isCustomAvatarOpen && (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 mt-2.5">
                          <input
                            type="text"
                            placeholder="Paste image URL..."
                            value={customAvatarInput}
                            onChange={(e) => setCustomAvatarInput(e.target.value)}
                            className="flex-1 text-xs h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-850 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-350 dark:focus:ring-slate-750"
                          />
                          <Button
                            type="button"
                            className="h-8 px-3 rounded-lg text-xs font-bold text-white cursor-pointer shrink-0"
                            style={{ backgroundColor: primaryColor }}
                            onClick={() => {
                              if (customAvatarInput.trim()) {
                                setFormAvatarUrl(customAvatarInput.trim());
                                setIsCustomAvatarOpen(false);
                                toast.success("Custom avatar URL applied");
                              }
                            }}
                          >
                            Apply
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Form Fields Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5 pr-0.5">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider block">Username</label>
                        <input
                          type="text"
                          value={formName}
                          onChange={(e) => setFormName(e.target.value)}
                          required
                          className="w-full text-xs h-8.5 sm:h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-850 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider block">Email Address</label>
                        <input
                          type="email"
                          value={formEmail}
                          onChange={(e) => setFormEmail(e.target.value)}
                          required
                          className="w-full text-xs h-8.5 sm:h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-850 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider block">Job Title</label>
                        <input
                          type="text"
                          value={formJobTitle}
                          onChange={(e) => setFormJobTitle(e.target.value)}
                          required
                          className="w-full text-xs h-8.5 sm:h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-850 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider block">Department Role</label>
                        <input
                          type="text"
                          value={formRole}
                          onChange={(e) => setFormRole(e.target.value)}
                          required
                          className="w-full text-xs h-8.5 sm:h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-850 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider block">Contact Phone</label>
                        <input
                          type="text"
                          value={formPhone}
                          onChange={(e) => setFormPhone(e.target.value)}
                          className="w-full text-xs h-8.5 sm:h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider block">Location Office</label>
                        <input
                          type="text"
                          value={formLocation}
                          onChange={(e) => setFormLocation(e.target.value)}
                          className="w-full text-xs h-8.5 sm:h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-850 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider block">Biography</label>
                        <textarea
                          value={formBio}
                          onChange={(e) => setFormBio(e.target.value)}
                          rows={2}
                          placeholder="Tell us about yourself..."
                          className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700 resize-none"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2 pt-1 border-t dark:border-slate-800/80">
                        <label className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <Volume2 className="h-3 w-3 text-slate-400" />
                            WebSocket Notification Tone
                          </span>
                          <span className="text-[9px] text-slate-400 font-normal">Plays on incoming alerts</span>
                        </label>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <select
                            value={formNotificationTone}
                            onChange={(e) => {
                              setFormNotificationTone(e.target.value);
                              playNotificationTone(e.target.value);
                            }}
                            className="flex-1 text-xs h-8.5 sm:h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-700 font-medium"
                          >
                            {NOTIFICATION_TONES.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.description})
                              </option>
                            ))}
                          </select>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => playNotificationTone(formNotificationTone)}
                            className="h-8.5 sm:h-9 px-3 gap-1.5 text-xs font-semibold rounded-xl border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                            title="Play sound preview"
                          >
                            <Volume2 className="h-3.5 w-3.5" style={{ color: primaryColor }} />
                            <span>Preview</span>
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-2 sm:col-span-2 pt-2 border-t dark:border-slate-800/80">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-0">
                          <label className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <Monitor className="h-3 w-3 text-slate-400" />
                            System / Desktop Notifications
                          </label>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[9px] font-mono font-bold px-2 py-0.5 self-start sm:self-auto",
                              desktopPermission === 'granted'
                                ? "text-emerald-600 border-emerald-300 dark:text-emerald-400 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20"
                                : desktopPermission === 'insecure'
                                  ? "text-amber-600 border-amber-300 dark:text-amber-400 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20"
                                  : desktopPermission === 'denied'
                                    ? "text-rose-600 border-rose-300 dark:text-rose-400 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20"
                                    : "text-blue-600 border-blue-300 dark:text-blue-400 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20"
                            )}
                          >
                            {desktopPermission === 'granted'
                              ? 'Active / Granted'
                              : desktopPermission === 'insecure'
                                ? 'Requires HTTPS (Insecure Origin)'
                                : desktopPermission === 'denied'
                                  ? 'Blocked in Browser'
                                  : 'Disabled (Click Enable)'}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          Receive native Windows/OS desktop notifications even when you are working in another tab, minimized, or using other desktop applications.
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {desktopPermission === 'granted' ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                testDesktopNotification();
                                toast.info('Sample system desktop notification sent!');
                              }}
                              className="h-8 px-3 text-xs font-semibold rounded-xl border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1.5"
                            >
                              <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                              Send Test System Notification
                            </Button>
                          ) : desktopPermission === 'insecure' ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium bg-amber-50 dark:bg-amber-950/30 px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-900/60">
                                Native desktop popups require HTTPS. In-app notifications & audio are active.
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const host = typeof window !== 'undefined' ? window.location.host : 'this site';
                                  toast.info(
                                    `Web browsers require a secure HTTPS connection for native OS desktop notifications. When accessing via HTTP (${host}), all in-app sounds, badges, and notification popups will continue to work normally.`,
                                    { duration: 8000 }
                                  );
                                }}
                                className="h-7 px-2.5 text-xs font-semibold rounded-lg border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 cursor-pointer"
                              >
                                Learn More
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              onClick={async () => {
                                const status = await requestDesktopNotificationPermission();
                                setDesktopPermission(status);
                                const host = typeof window !== 'undefined' ? window.location.host : 'this site';
                                if (status === 'granted') {
                                  toast.success('Desktop Notifications enabled successfully!');
                                  testDesktopNotification();
                                } else if (status === 'insecure') {
                                  toast.warning(`Desktop notifications require a secure connection (HTTPS). In-app alerts and sounds are active.`);
                                } else if (status === 'denied') {
                                  toast.error(`Notifications are blocked by your browser settings. Please allow notifications for ${host}.`);
                                }
                              }}
                              className="h-8 px-3 text-xs font-semibold rounded-xl text-white shadow-xs cursor-pointer"
                              style={{ backgroundColor: primaryColor }}
                            >
                              <Monitor className="h-3.5 w-3.5 mr-1.5" />
                              Enable Desktop Notifications
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-5 sm:mt-6 flex items-center justify-end gap-2 border-t pt-3 sm:pt-4 dark:border-slate-850">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsEditing(false)}
                        className="h-8.5 sm:h-9 px-4 font-bold border-slate-200 hover:bg-slate-50 dark:border-slate-850 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs rounded-xl cursor-pointer"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        style={{ backgroundColor: primaryColor }}
                        className="h-8.5 sm:h-9 px-5 font-bold text-white text-xs rounded-xl shadow-xs cursor-pointer"
                      >
                        Save Changes
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-4 sm:mt-5 space-y-3.5 sm:space-y-4 text-xs">

                    {/* Bio Statement */}
                    {user.bio && (
                      <div className="px-3 sm:px-3.5 py-2 sm:py-2.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 italic bg-slate-50/40 dark:bg-slate-950/15 rounded-xl sm:rounded-2xl border border-slate-100 dark:border-slate-850 break-words">
                        "{user.bio}"
                      </div>
                    )}

                    {/* General details grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5 bg-slate-50/50 dark:bg-slate-950/20 p-3 sm:p-4 rounded-xl sm:rounded-2xl border dark:border-slate-850">

                      <div className="flex items-start gap-2.5 min-w-0">
                        <Briefcase className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Job Title</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300 break-words">{user.jobTitle || 'N/A'}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 min-w-0">
                        <ShieldCheck className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Department Role</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300 break-words">{user.role || 'N/A'}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 min-w-0">
                        <Phone className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Contact Phone</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300 break-words">{user.phone || 'N/A'}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 min-w-0">
                        <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Location Office</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300 break-words">{user.location || 'N/A'}</span>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between col-span-1 sm:col-span-2 p-2.5 sm:p-3 rounded-xl bg-slate-100/60 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 gap-2 sm:gap-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Volume2 className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Notification Sound</span>
                            <span className="font-bold text-slate-700 dark:text-slate-300 truncate block">
                              {NOTIFICATION_TONES.find(t => t.id === (authUser?.user_notification_tone || notificationTone))?.name || 'Harmonic Chime'}
                            </span>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => playNotificationTone(authUser?.user_notification_tone || notificationTone)}
                          className="h-7 px-2.5 gap-1.5 text-[11px] font-bold rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer self-end sm:self-auto shrink-0"
                          title="Play preview"
                        >
                          <Volume2 className="h-3 w-3" style={{ color: primaryColor }} />
                          Play Tone
                        </Button>
                      </div>

                    </div>

                    {/* Assigned Workspaces details */}
                    <div className="space-y-1.5 px-0.5 text-[11px] leading-relaxed">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Assigned Workspaces</span>
                      <div className="p-2.5 sm:p-3 border dark:border-slate-800 rounded-xl flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <div className="h-5 w-5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-extrabold flex items-center justify-center text-[9px] font-mono shrink-0">
                            {(user.workspace || user.name || 'US').slice(0, 2).toUpperCase()}
                          </div>
                          <span className="font-bold text-slate-700 dark:text-slate-350 truncate">{user.workspace || 'N/A'}</span>
                        </div>
                        {user.workspaceRole && (
                          <Badge className="bg-slate-100 text-slate-650 dark:bg-slate-800 dark:text-slate-400 text-[8px] font-bold uppercase rounded shrink-0">
                            {user.workspaceRole}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Footer Action buttons */}
                    <div className="mt-5 sm:mt-6 flex items-center justify-end gap-2 border-t pt-3 sm:pt-4 dark:border-slate-800">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsProfileOpen(false)}
                        className="w-full sm:w-auto h-8.5 sm:h-9 px-4 font-bold border-slate-200 hover:bg-slate-50 dark:border-slate-850 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs rounded-xl cursor-pointer"
                      >
                        Close
                      </Button>
                    </div>

                  </div>
                )}

              </div>

            </DialogContent>
          </Dialog>

          <MailConfigModal
            open={isMailConfigOpen}
            onOpenChange={setIsMailConfigOpen}
          />
        </div>
      </div>
    </header>
  );
}
