import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import {
  Mail,
  Server,
  Shield,
  Loader2,
  Send,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Eye,
  EyeOff,
  ArrowLeft,
  Lock,
  User,
  Radio,
  KeyRound,
  Check,
  Globe
} from 'lucide-react';
import { toast } from 'sonner';
import { mailService } from '@/services/mailService';
import { userService } from '@/services/admin/userService';
import { EmailConfiguration } from '@/types/mail';
import { useStore } from '@/store/useStore';

interface MailConfigModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MailConfigModal({ open, onOpenChange }: MailConfigModalProps) {
  const { primaryColor } = useStore();
  const [configId, setConfigId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [testResult, setTestResult] = useState<{
    imap?: { status: string; message: string };
    smtp?: { status: string; message: string };
  } | null>(null);

  const [formData, setFormData] = useState({
    email_address: '',
    display_name: '',
    incoming_server: '',
    incoming_port: 993,
    outgoing_server: '',
    outgoing_port: 465,
    username: '',
    password: '',
    use_ssl: true,
    use_tls: true,
    is_active: true,
  });

  useEffect(() => {
    if (open) {
      setTestResult(null);
      setShowPassword(false);
      fetchConfiguration();
    }
  }, [open]);

  const fetchConfiguration = async () => {
    setLoading(true);
    try {
      let userDetails: any = null;
      const storedUserId = localStorage.getItem('userId') || localStorage.getItem('user_id');
      if (storedUserId) {
        try {
          userDetails = await userService.getUserById(storedUserId);
        } catch (err) {
          console.warn('Failed to fetch user by ID for mail config:', err);
        }
      }

      if (!userDetails) {
        try {
          const userStr = localStorage.getItem('user');
          if (userStr) userDetails = JSON.parse(userStr);
        } catch (e) {}
      }

      const defaultUsername = userDetails?.username || '';
      const defaultEmail = userDetails?.email || userDetails?.email_address || userDetails?.user_email || '';
      const defaultDisplayName = userDetails?.display_name || userDetails?.name || (userDetails?.first_name ? `${userDetails.first_name} ${userDetails.last_name || ''}`.trim() : '') || defaultUsername;

      const configs = await mailService.getConfigurations();
      if (configs && configs.length > 0) {
        const activeConfig = configs.find(c => c.is_active) || configs[0];
        setConfigId(activeConfig.id);
        setFormData({
          email_address: activeConfig.email_address || defaultEmail,
          display_name: activeConfig.display_name || defaultDisplayName,
          incoming_server: activeConfig.incoming_server || '',
          incoming_port: activeConfig.incoming_port || 993,
          outgoing_server: activeConfig.outgoing_server || '',
          outgoing_port: activeConfig.outgoing_port || 465,
          username: activeConfig.username || defaultUsername,
          password: activeConfig.password || '',
          use_ssl: activeConfig.use_ssl ?? true,
          use_tls: activeConfig.use_tls ?? true,
          is_active: activeConfig.is_active ?? true,
        });
        setIsEditing(false); // Default to overview mode when configuration exists
      } else {
        setConfigId(null);
        setFormData({
          email_address: defaultEmail,
          display_name: defaultDisplayName,
          incoming_server: '',
          incoming_port: 993,
          outgoing_server: '',
          outgoing_port: 465,
          username: defaultUsername,
          password: '',
          use_ssl: true,
          use_tls: true,
          is_active: true,
        });
        setIsEditing(true); // Open directly in edit mode if no configuration exists yet
      }
    } catch (error) {
      console.error('Failed to load mail configuration:', error);
      toast.error('Failed to load existing mail configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleTestConnection = async () => {
    if (!formData.incoming_server || !formData.outgoing_server || !formData.username) {
      toast.error('Please enter server and username details before testing connection');
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const payload: any = {
        config_id: configId,
        incoming_server: formData.incoming_server.trim(),
        incoming_port: Number(formData.incoming_port),
        outgoing_server: formData.outgoing_server.trim(),
        outgoing_port: Number(formData.outgoing_port),
        username: formData.username.trim(),
        password: formData.password || undefined,
        use_ssl: formData.use_ssl,
        use_tls: formData.use_tls,
      };

      const result: any = await mailService.testConnection(payload);
      setTestResult(result);

      const imapSuccess = result?.imap?.status === 'success';
      const smtpSuccess = result?.smtp?.status === 'success';

      if (imapSuccess && smtpSuccess) {
        toast.success('Connection Successful! Both IMAP and SMTP connected successfully.');
      } else if (imapSuccess || smtpSuccess) {
        toast.warning(`Partial Connection: IMAP (${result?.imap?.status}), SMTP (${result?.smtp?.status})`);
      } else {
        toast.error(`Connection Failed: IMAP: ${result?.imap?.message || 'Failed'}, SMTP: ${result?.smtp?.message || 'Failed'}`);
      }
    } catch (error: any) {
      console.error('Test connection failed:', error);
      const errMsg = error?.data?.message || error?.message || 'Mail connection test failed';
      toast.error(errMsg);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email_address || !formData.username) {
      toast.error('Email address and Username are required');
      return;
    }
    if (!configId && !formData.password) {
      toast.error('Password is required for new mail configurations');
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        email_address: formData.email_address.trim(),
        display_name: formData.display_name.trim(),
        incoming_server: formData.incoming_server.trim(),
        incoming_port: Number(formData.incoming_port),
        outgoing_server: formData.outgoing_server.trim(),
        outgoing_port: Number(formData.outgoing_port),
        username: formData.username.trim(),
        use_ssl: formData.use_ssl,
        use_tls: formData.use_tls,
        is_active: formData.is_active,
      };

      if (formData.password) {
        payload.password = formData.password;
      }

      let saved: any;
      if (configId) {
        saved = await mailService.updateConfiguration(configId, payload);
        toast.success('Mail configuration updated successfully!');
      } else {
        saved = await mailService.saveConfiguration(payload);
        if (saved?.id) setConfigId(saved.id);
        toast.success('Mail configuration saved successfully!');
      }
      setIsEditing(false); // Return to clean overview mode after saving
    } catch (error: any) {
      console.error('Failed to save mail configuration:', error);
      toast.error(error?.message || 'Failed to save mail configuration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-24px)] sm:w-full sm:max-w-[660px] max-h-[92vh] sm:max-h-[88vh] p-0 flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xl bg-white dark:bg-slate-950 transition-all duration-300">
        {/* Header */}
        <DialogHeader className="p-4 sm:p-6 pb-3 sm:pb-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 shrink-0 pr-10 sm:pr-14">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2 sm:gap-2.5 leading-snug">
              <Mail className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" style={{ color: primaryColor }} />
              <span className="truncate">{isEditing ? 'Edit Mail Configuration' : 'Mail Server Configuration'}</span>
            </DialogTitle>
            <DialogDescription className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1 line-clamp-2">
              {isEditing
                ? 'Update incoming (IMAP) and outgoing (SMTP) server settings and credentials'
                : 'Account credentials, server endpoints, and connection overview'}
            </DialogDescription>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            {!loading && configId && !isEditing && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="gap-1.5 h-7 sm:h-8 px-2.5 sm:px-3 text-xs font-bold border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-2xs cursor-pointer rounded-xl"
              >
                <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" style={{ color: primaryColor }} />
                <span>Edit</span>
              </Button>
            )}

            {!loading && isEditing && configId && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(false)}
                className="gap-1.5 h-7 sm:h-8 px-2 sm:px-2.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer rounded-xl"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Overview</span>
              </Button>
            )}
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 sm:py-20 gap-3 text-slate-500 flex-1">
            <Loader2 className="h-7 w-7 sm:h-8 sm:w-8 animate-spin" style={{ color: primaryColor }} />
            <p className="text-xs font-semibold">Loading configuration...</p>
          </div>
        ) : !isEditing ? (
          /* ============================================================ */
          /*                       OVERVIEW VIEW                          */
          /* ============================================================ */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 text-left overscroll-contain">
            {/* Account & Credentials Card */}
            <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 bg-slate-50/40 dark:bg-slate-900/20 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-2.5 gap-2">
                <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 sm:gap-2 truncate">
                  <User className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" style={{ color: primaryColor }} />
                  Account & Credentials
                </h4>
                <Badge
                  className={formData.is_active
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800 text-[9px] sm:text-[10px] font-bold shrink-0'
                    : 'bg-slate-100 text-slate-650 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 text-[9px] sm:text-[10px] font-bold shrink-0'}
                >
                  {formData.is_active ? 'Active Account' : 'Inactive'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5 pt-1 text-xs">
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 block mb-0.5">Email Address</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 break-all">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {formData.email_address || 'Not specified'}
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 block mb-0.5">Display Name</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 break-words">
                    {formData.display_name || 'N/A'}
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 block mb-0.5">Username</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 break-all">
                    {formData.username || 'Not specified'}
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 block mb-0.5">Password</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tracking-wider">
                      {showPassword ? (formData.password || '(Not set)') : '••••••••••••'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                    <span className="text-[9px] sm:text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded-md border border-emerald-100 dark:border-emerald-900/60 ml-auto shrink-0">
                      Saved
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Server Endpoints Card */}
            <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 bg-slate-50/40 dark:bg-slate-900/20 space-y-3">
              <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 sm:gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
                <Server className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" style={{ color: primaryColor }} />
                Server Endpoints
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5 pt-1 text-xs">
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 block mb-0.5">Incoming Server (IMAP)</span>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-200 break-all">
                      {formData.incoming_server || 'Not configured'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[9px] sm:text-[10px] font-bold shrink-0">
                      Port {formData.incoming_port}
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 block mb-0.5">Outgoing Server (SMTP)</span>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-200 break-all">
                      {formData.outgoing_server || 'Not configured'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[9px] sm:text-[10px] font-bold shrink-0">
                      Port {formData.outgoing_port}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Protocol & Security Badges */}
            <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 bg-slate-50/40 dark:bg-slate-900/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 shrink-0">
                  <Shield className="h-3.5 w-3.5" style={{ color: primaryColor }} /> Security:
                </span>
                <Badge
                  variant="outline"
                  className={formData.use_ssl
                    ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20 text-[9px] sm:text-[10px] font-bold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-400 text-[9px] sm:text-[10px]'}
                >
                  <Lock className="h-2.5 w-2.5 mr-1" />
                  {formData.use_ssl ? 'SSL Enabled' : 'SSL Disabled'}
                </Badge>
                <Badge
                  variant="outline"
                  className={formData.use_tls
                    ? 'border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20 text-[9px] sm:text-[10px] font-bold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-400 text-[9px] sm:text-[10px]'}
                >
                  <Check className="h-2.5 w-2.5 mr-1" />
                  {formData.use_tls ? 'TLS Enabled' : 'TLS Disabled'}
                </Badge>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestConnection}
                disabled={testing}
                className="w-full sm:w-auto gap-2 text-xs font-bold border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-900 shadow-2xs cursor-pointer rounded-xl h-8.5 sm:h-9"
              >
                {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Test Connection
              </Button>
            </div>

            {/* Test Results Display */}
            {testResult && (
              <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-2">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Last Connection Test Result
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className={`p-2.5 rounded-xl border flex items-start gap-2 ${
                    testResult.imap?.status === 'success'
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-300'
                  }`}>
                    {testResult.imap?.status === 'success' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <strong className="block text-[11px]">IMAP Server: {testResult.imap?.status?.toUpperCase()}</strong>
                      <span className="text-[10px] opacity-85 leading-tight break-words">{testResult.imap?.message}</span>
                    </div>
                  </div>

                  <div className={`p-2.5 rounded-xl border flex items-start gap-2 ${
                    testResult.smtp?.status === 'success'
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-300'
                  }`}>
                    {testResult.smtp?.status === 'success' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <strong className="block text-[11px]">SMTP Server: {testResult.smtp?.status?.toUpperCase()}</strong>
                      <span className="text-[10px] opacity-85 leading-tight break-words">{testResult.smtp?.message}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Overview Footer */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-3 sm:pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="w-full sm:w-auto h-8.5 sm:h-9 px-5 text-xs font-bold border-slate-200 dark:border-slate-800 rounded-xl"
              >
                Close
              </Button>
              <Button
                type="button"
                onClick={() => setIsEditing(true)}
                style={{ backgroundColor: primaryColor }}
                className="w-full sm:w-auto h-8.5 sm:h-9 px-5 text-xs font-bold text-white shadow-xs hover:opacity-90 gap-1.5 cursor-pointer rounded-xl"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Configuration
              </Button>
            </div>
          </div>
        ) : (
          /* ============================================================ */
          /*                         EDIT VIEW                            */
          /* ============================================================ */
          <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 text-left overscroll-contain">
            <div className="space-y-3 sm:space-y-4">
              <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ color: primaryColor }} /> Account & Credentials
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="email"
                    placeholder="user@example.com"
                    value={formData.email_address}
                    onChange={e => setFormData({ ...formData, email_address: e.target.value })}
                    required
                    className="h-8.5 sm:h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Display Name
                  </label>
                  <Input
                    type="text"
                    placeholder="John Doe"
                    value={formData.display_name}
                    onChange={e => setFormData({ ...formData, display_name: e.target.value })}
                    className="h-8.5 sm:h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Username <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="text"
                    placeholder="user@example.com"
                    value={formData.username}
                    onChange={e => setFormData({ ...formData, username: e.target.value })}
                    required
                    className="h-8.5 sm:h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Password {!configId && <span className="text-rose-500">*</span>}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      {showPassword ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter mail server password"
                      value={formData.password}
                      onChange={e => setFormData({ ...formData, password: e.target.value })}
                      required={!configId}
                      className="h-8.5 sm:h-9 text-xs pr-8"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3 sm:space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ color: primaryColor }} /> Server Endpoints
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Incoming Server (IMAP)
                  </label>
                  <Input
                    type="text"
                    placeholder="imap.example.com"
                    value={formData.incoming_server}
                    onChange={e => setFormData({ ...formData, incoming_server: e.target.value })}
                    className="h-8.5 sm:h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Incoming Port
                  </label>
                  <Input
                    type="number"
                    placeholder="993"
                    value={formData.incoming_port}
                    onChange={e => setFormData({ ...formData, incoming_port: Number(e.target.value) })}
                    className="h-8.5 sm:h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Outgoing Server (SMTP)
                  </label>
                  <Input
                    type="text"
                    placeholder="smtp.example.com"
                    value={formData.outgoing_server}
                    onChange={e => setFormData({ ...formData, outgoing_server: e.target.value })}
                    className="h-8.5 sm:h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Outgoing Port
                  </label>
                  <Input
                    type="number"
                    placeholder="465"
                    value={formData.outgoing_port}
                    onChange={e => setFormData({ ...formData, outgoing_port: Number(e.target.value) })}
                    className="h-8.5 sm:h-9 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="use_ssl"
                    checked={formData.use_ssl}
                    onCheckedChange={c => setFormData({ ...formData, use_ssl: !!c })}
                  />
                  <label htmlFor="use_ssl" className="text-xs font-medium cursor-pointer dark:text-slate-300">
                    Use SSL
                  </label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="use_tls"
                    checked={formData.use_tls}
                    onCheckedChange={c => setFormData({ ...formData, use_tls: !!c })}
                  />
                  <label htmlFor="use_tls" className="text-xs font-medium cursor-pointer dark:text-slate-300">
                    Use TLS
                  </label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="is_active"
                    checked={formData.is_active}
                    onCheckedChange={c => setFormData({ ...formData, is_active: !!c })}
                  />
                  <label htmlFor="is_active" className="text-xs font-medium cursor-pointer dark:text-slate-300">
                    Active Account
                  </label>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestConnection}
                disabled={testing || saving}
                className="w-full sm:w-auto gap-2 text-xs font-bold border-slate-200 dark:border-slate-800 cursor-pointer rounded-xl h-8.5 sm:h-9"
              >
                {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Test Connection
              </Button>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-3 sm:pt-4 border-t border-slate-100 dark:border-slate-800">
              {configId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditing(false)}
                  className="w-full sm:w-auto h-8.5 sm:h-9 px-4 text-xs font-bold border-slate-200 dark:border-slate-800 cursor-pointer rounded-xl"
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                disabled={saving}
                style={{ backgroundColor: primaryColor }}
                className="w-full sm:w-auto h-8.5 sm:h-9 px-6 text-xs font-bold text-white shadow-xs hover:opacity-90 cursor-pointer rounded-xl"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {configId ? 'Update Configuration' : 'Save Configuration'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
