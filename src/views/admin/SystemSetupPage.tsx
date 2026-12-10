import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { systemSetupService, SystemSetupPayload } from '@/services/admin/systemSetupService';
import { mediaService } from '@/services/mediaService';
import { BASE_URL } from '@/lib/api-client';
import {
  Button
} from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog';
import {
  Pencil,
  X,
  Check,
  Building,
  MapPin,
  Globe,
  Calendar,
  Key,
  Mail,
  Percent,
  Clock,
  Lock,
  Eye,
  EyeOff,
  FileText,
  Upload,
  Info,
  Loader2,
  Server,
  ShieldCheck,
  CheckCircle2,
  Radio,
  Zap,
  Send,
  ExternalLink,
  Link2,
  Bell,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { Country, State, City } from 'country-state-city';

interface SettingsState {
  companyName: string;
  companyAddress1: string;
  companyAddress2: string;
  country: string;
  state: string;
  city: string;
  zipCode: string;
  vatNo: string;
  dateFormat: string;
  passwordExpiryDays: string;
  administratorPassword?: string;
  smtpHostName: string;
  smtpPort: string;
  emailId: string;
  senderName: string;
  emailPassword?: string;
  useSsl: boolean;
  useTls: boolean;
  incomingServer: string;
  incomingPort: string;
  systemBaseUrl: string;
  emailNotificationEnabled: boolean;
  emailApprovalEnabled: boolean;
  notificationPrefix: string;
  approvalTokenExpiryDays: string;
  taxPercent: string;
  documentDays: string;
  noTaxRemark: string;
  companyLogoName: string;
}

export default function SystemSetupPage() {
  const { primaryColor } = useStore();
  const [isEditMode, setIsEditMode] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [isTestEmailModalOpen, setIsTestEmailModalOpen] = useState(false);
  const [testEmailRecipient, setTestEmailRecipient] = useState("kavitha@foyertech.com");
  const [testEmailType, setTestEmailType] = useState<'NOTIFICATION' | 'APPROVAL'>('NOTIFICATION');
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);

  // Central Settings State
  const [settings, setSettings] = useState<SettingsState>({
    companyName: "",
    companyAddress1: "",
    companyAddress2: "",
    country: "",
    state: "",
    city: "",
    zipCode: "",
    vatNo: "",
    dateFormat: "",
    passwordExpiryDays: "",
    administratorPassword: "",
    smtpHostName: "smtpout.secureserver.net",
    smtpPort: "465",
    emailId: "kavitha@foyertech.com",
    senderName: "Eurotextiles GmbH & Co. KK",
    emailPassword: "Foyer@123",
    useSsl: true,
    useTls: true,
    incomingServer: "imap.secureserver.net",
    incomingPort: "993",
    systemBaseUrl: "http://localhost:8000",
    emailNotificationEnabled: true,
    emailApprovalEnabled: true,
    notificationPrefix: "[Indra ERP]",
    approvalTokenExpiryDays: "7",
    taxPercent: "",
    documentDays: "",
    noTaxRemark: "",
    companyLogoName: ""
  });

  const [systemSetupId, setSystemSetupId] = useState<number | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  const { data } = useQuery({
    queryKey: ['systemSetup', 1],
    queryFn: () => systemSetupService.getSystemSetup(1)
  });

  useEffect(() => {
    if (data) {
      setSystemSetupId(data.id);
      const mappedData: SettingsState = {
        companyName: data.company_name || '',
        companyAddress1: data.company_address_line_1 || '',
        companyAddress2: data.company_address_line_2 || '',
        country: data.company_country || '',
        state: data.company_state || '',
        city: data.compant_city || '',
        zipCode: data.company_zip_code || '',
        vatNo: data.company_vat_no || '',
        dateFormat: data.dateformat || '',
        passwordExpiryDays: data.passwordexpirydays?.toString() || '30',
        administratorPassword: data.administratorpassword || '',
        smtpHostName: data.smtphostname || 'smtpout.secureserver.net',
        smtpPort: data.smtpport?.toString() || '465',
        emailId: data.emailid || 'kavitha@foyertech.com',
        senderName: data.sender_name || 'Eurotextiles GmbH & Co. KK',
        emailPassword: data.emailpassword || 'Foyer@123',
        useSsl: data.use_ssl !== undefined && data.use_ssl !== null ? data.use_ssl : true,
        useTls: data.use_tls !== undefined && data.use_tls !== null ? data.use_tls : true,
        incomingServer: data.incoming_server || 'imap.secureserver.net',
        incomingPort: data.incoming_port?.toString() || '993',
        systemBaseUrl: data.system_base_url || 'http://localhost:8000',
        emailNotificationEnabled: data.email_notification_enabled !== undefined && data.email_notification_enabled !== null ? data.email_notification_enabled : true,
        emailApprovalEnabled: data.email_approval_enabled !== undefined && data.email_approval_enabled !== null ? data.email_approval_enabled : true,
        notificationPrefix: data.notification_prefix || '[Indra ERP]',
        approvalTokenExpiryDays: data.approval_token_expiry_days?.toString() || '7',
        taxPercent: data.tax || '0',
        documentDays: data.documentdays?.toString() || '10',
        noTaxRemark: '',
        companyLogoName: data.company_logo || ''
      };
      setSettings(mappedData);
      setFormState(mappedData);
      if (mappedData.emailId) {
        setTestEmailRecipient(mappedData.emailId);
      }
    }
  }, [data]);

  // Local Form state (for edits)
  const [formState, setFormState] = useState<SettingsState>({ ...settings });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Password visibility triggers
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [showEmailPass, setShowEmailPass] = useState(false);

  // Toggle Edit mode
  const enterEditMode = () => {
    setFormState({ ...settings });
    setLogoPreview(null);
    setErrors({});
    setIsEditMode(true);
  };

  const cancelEdits = () => {
    setIsEditMode(false);
    setShowAdminPass(false);
    setShowEmailPass(false);
    setLogoPreview(null);
    setErrors({});
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    const {
      companyName, companyAddress1, country, state, city, zipCode, vatNo,
      dateFormat, passwordExpiryDays, administratorPassword, smtpHostName, smtpPort, emailId, emailPassword, documentDays, taxPercent
    } = formState;

    if (!companyName.trim()) newErrors.companyName = "Company Name is required.";
    if (!companyAddress1.trim()) newErrors.companyAddress1 = "Address Line 1 is required.";
    if (!country.trim()) newErrors.country = "Country is required.";
    if (!state.trim()) newErrors.state = "State is required.";
    if (!city.trim()) newErrors.city = "City is required.";

    if (!zipCode.trim()) {
      newErrors.zipCode = "Zip Code is required.";
    } else {
      if (country === 'IN' && !/^[1-9][0-9]{5}$/.test(zipCode)) {
        newErrors.zipCode = "India pin code must be exactly 6 digits.";
      } else if (country === 'US' && !/^\d{5}(-\d{4})?$/.test(zipCode)) {
        newErrors.zipCode = "US zip code must be 5 digits (or 5-4 format).";
      } else if (country === 'GB' && !/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i.test(zipCode)) {
        newErrors.zipCode = "Invalid UK postcode format.";
      } else if (!/^[A-Za-z0-9\s\-]{3,10}$/.test(zipCode)) {
        newErrors.zipCode = "Invalid zip code format.";
      }
    }

    if (!vatNo.trim()) {
      newErrors.vatNo = "VAT Number is required.";
    } else if (!/^[A-Z0-9\-]{5,20}$/i.test(vatNo)) {
      newErrors.vatNo = "Invalid VAT format.";
    }

    if (!dateFormat.trim()) newErrors.dateFormat = "Date Format is required.";
    if (!passwordExpiryDays.toString().trim()) newErrors.passwordExpiryDays = "Password Expiry Days is required.";
    if (!administratorPassword?.trim()) newErrors.administratorPassword = "Administrator Password is required.";
    if (!smtpHostName.trim()) newErrors.smtpHostName = "SMTP Host Name is required.";
    if (!smtpPort.trim()) {
      newErrors.smtpPort = "SMTP Port is required.";
    } else if (isNaN(parseInt(smtpPort)) || parseInt(smtpPort) <= 0) {
      newErrors.smtpPort = "Invalid port number.";
    }

    if (!emailId.trim()) {
      newErrors.emailId = "Email ID is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailId)) {
      newErrors.emailId = "Invalid email format.";
    }

    if (!emailPassword?.trim()) newErrors.emailPassword = "Email Password is required.";



    if (taxPercent && !/^\d+(\.\d{1,3})?$/.test(taxPercent)) {
      newErrors.taxPercent = "Tax must be a valid number.";
    }

    if (!documentDays.toString().trim()) newErrors.documentDays = "Document Days limit is required.";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const queryClient = useQueryClient();

  const handleTestConnection = async () => {
    const active = isEditMode ? formState : settings;
    if (!active.smtpHostName || !active.emailId || !active.emailPassword) {
      toast.error("Please provide SMTP host, sender email ID, and email password before testing.");
      return;
    }
    setIsTestingConnection(true);
    try {
      const res = await systemSetupService.testSmtpConnection({
        smtphostname: active.smtpHostName,
        smtpport: parseInt(active.smtpPort) || 465,
        emailid: active.emailId,
        emailpassword: active.emailPassword,
        use_ssl: active.useSsl,
        use_tls: active.useTls
      });
      const resultData = (res as any)?.data || res;
      if ((res as any)?.success || resultData?.success) {
        toast.success(resultData?.message || (res as any)?.message || "SMTP connection verified successfully!");
      } else {
        toast.error(resultData?.message || (res as any)?.message || "Failed to connect to SMTP server.");
      }
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || "SMTP connection failed.";
      toast.error(`Connection Error: ${msg}`);
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailRecipient || !testEmailRecipient.includes('@')) {
      toast.error("Please enter a valid recipient email address.");
      return;
    }
    setIsSendingTestEmail(true);
    try {
      const res = await systemSetupService.sendTestEmail({
        recipient_email: testEmailRecipient,
        test_type: testEmailType
      });
      const resultData = (res as any)?.data || res;
      if ((res as any)?.success || resultData?.success) {
        toast.success(resultData?.message || (res as any)?.message || "Test email sent successfully!");
        setIsTestEmailModalOpen(false);
      } else {
        toast.error(resultData?.message || (res as any)?.message || "Failed to send test email.");
      }
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || "Failed to dispatch test email.";
      toast.error(`Email Dispatch Error: ${msg}`);
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  const updateMutation = useMutation({
    mutationFn: (payload: SystemSetupPayload) => systemSetupService.updateSystemSetup(payload),
    onSuccess: (_, variables) => {
      setSettings({ ...formState });
      setIsEditMode(false);
      setShowAdminPass(false);
      setShowEmailPass(false);
      setLogoPreview(null);
      toast.success("System configurations updated successfully!");
      queryClient.invalidateQueries({ queryKey: ['systemSetup'] });
    },
    onError: (error: any) => {
      console.error(error);
      const backendMessage = error?.data?.errors ? JSON.stringify(error.data.errors) : (error?.data?.message || "Failed to update system configurations");
      toast.error(`Error: ${backendMessage}`);
    }
  });

  // Submit Handler
  const handleUpdateSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error("Please correct the errors in the form.");
      return;
    }

    const payload: SystemSetupPayload = {
      id: systemSetupId,
      company_name: formState.companyName,
      company_address_line_1: formState.companyAddress1,
      company_address_line_2: formState.companyAddress2,
      company_country: formState.country,
      company_state: formState.state,
      compant_city: formState.city,
      company_zip_code: formState.zipCode,
      company_vat_no: formState.vatNo,
      company_logo: formState.companyLogoName,
      dateformat: formState.dateFormat,
      passwordexpirydays: parseInt(formState.passwordExpiryDays) || 0,
      administratorpassword: formState.administratorPassword,
      smtphostname: formState.smtpHostName,
      smtpport: parseInt(formState.smtpPort) || 465,
      emailid: formState.emailId,
      sender_name: formState.senderName,
      emailpassword: formState.emailPassword,
      use_ssl: formState.useSsl,
      use_tls: formState.useTls,
      incoming_server: formState.incomingServer,
      incoming_port: parseInt(formState.incomingPort) || 993,
      system_base_url: formState.systemBaseUrl,
      email_notification_enabled: formState.emailNotificationEnabled,
      email_approval_enabled: formState.emailApprovalEnabled,
      notification_prefix: formState.notificationPrefix,
      approval_token_expiry_days: parseInt(formState.approvalTokenExpiryDays) || 7,
      tax: formState.taxPercent,
      documentdays: parseInt(formState.documentDays) || 0,
      com_key: "40.",
      deleted: false
    };

    updateMutation.mutate(payload);
  };

  const handleInputChange = <K extends keyof SettingsState>(field: K, val: SettingsState[K]) => {
    setFormState(prev => ({ ...prev, [field]: val }));
  };

  // Read-only Detail Item layout helper
  const OverviewItem = ({
    label,
    value,
    icon: Icon,
    isPassword = false,
    showPassword = false,
    onTogglePassword
  }: {
    label: string;
    value: string | React.ReactNode;
    icon?: any;
    isPassword?: boolean;
    showPassword?: boolean;
    onTogglePassword?: () => void;
  }) => (
    <div className="flex flex-col space-y-1.5 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-900/40 border border-transparent hover:border-slate-100 dark:hover:border-slate-800 transition-all duration-150 text-left">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
        {Icon && <Icon className="h-3.5 w-3.5 text-slate-400" />}
        {label}
      </span>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
          {isPassword ? (showPassword ? value : '••••••••••••••••') : (value || <span className="text-slate-400 font-normal italic">Not specified</span>)}
        </span>
        {isPassword && onTogglePassword && (
          <button
            type="button"
            onClick={onTogglePassword}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-350 transition-colors p-1"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1400px] mx-auto space-y-3 text-left p-2 min-h-screen pb-16"
    >
      {/* Breadcrumb Navigation */}
      <div>
        <Breadcrumb>
          <BreadcrumbList className="dark:text-slate-400">
            <BreadcrumbItem>Indra</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>Admin</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage className="dark:text-slate-300">System Setup</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Main Top Header Block */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between bg-white dark:bg-slate-900 p-4 rounded-2xl border dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">System Configuration</h2>
          <p className="text-slate-500 text-xs mt-0.5">Manage global company settings, local tax policies, password security rules, and SMTP configurations.</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isEditMode ? (
            <Button
              onClick={enterEditMode}
              style={{ backgroundColor: primaryColor }}
              className="text-white font-extrabold gap-2 rounded-xl h-9.5 px-4.5 shadow-sm transition-all"
            >
              <Pencil className="h-4 w-4" /> Edit Settings
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={cancelEdits}
                className="h-9.5 px-4 font-bold border-slate-200 hover:bg-slate-50 dark:border-slate-850 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs rounded-xl"
              >
                <X className="h-4 w-4 mr-1.5" /> Cancel
              </Button>
              <Button
                onClick={handleUpdateSettings}
                style={{ backgroundColor: primaryColor }}
                className="h-9.5 px-5 font-bold text-white text-xs rounded-xl shadow-xs gap-1.5"
              >
                <Check className="h-4 w-4" /> Update Settings
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Main Form/Overview container */}
      <form onSubmit={handleUpdateSettings}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

          {/* Card 1: Company Profile (Col-span-2) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
              <div className="p-5 border-b dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="p-1.5 rounded-lg border bg-white dark:bg-slate-900 text-slate-650 dark:text-slate-350 shadow-3xs">
                    <Building className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">Company Identity & Profile</h3>
                </div>
                {isEditMode && <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 font-bold text-[9px] uppercase">Edit Mode</Badge>}
              </div>

              <div className="p-6">
                {!isEditMode ? (
                  // Read-Only Grid
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="sm:col-span-2">
                      <OverviewItem label="Company Name" value={settings.companyName} icon={Building} />
                    </div>
                    <OverviewItem label="Address Line 1" value={settings.companyAddress1} icon={MapPin} />
                    <OverviewItem label="Address Line 2" value={settings.companyAddress2} icon={MapPin} />
                    <OverviewItem label="Country" value={Country.getCountryByCode(settings.country)?.name || settings.country} icon={Globe} />
                    <OverviewItem label="State" value={State.getStateByCodeAndCountry(settings.state, settings.country)?.name || settings.state} />
                    <OverviewItem label="City" value={settings.city} />
                    <OverviewItem label="Zip Code" value={settings.zipCode} />
                    <OverviewItem label="Vat No / Tax Identifier" value={settings.vatNo} icon={FileText} />
                    <OverviewItem
                      label="Company Logo"
                      value={
                        <div className="flex items-center gap-2 pt-0.5">
                          {settings.companyLogoName ? (
                            <img
                              src={mediaService.getMediaUrl(settings.companyLogoName)}
                              alt="Company Logo"
                              className="h-8 max-w-[150px] object-contain rounded-md border bg-white dark:bg-slate-900"
                            />
                          ) : (
                            <>
                              <div className="h-6 w-6 rounded-md bg-blue-50 dark:bg-blue-950/40 border flex items-center justify-center text-[9px] font-extrabold text-blue-600">
                                IMG
                              </div>
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[150px]">No Logo</span>
                            </>
                          )}
                        </div>
                      }
                    />
                  </div>
                ) : (
                  // Edit Input Grid
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Company Name <span className="text-red-500">*</span></label>
                      <Input
                        value={formState.companyName}
                        onChange={(e) => handleInputChange('companyName', e.target.value)}
                        required
                        className="h-10"
                        placeholder="Enter Company Name"
                      />
                      {errors.companyName && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.companyName}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Address Line 1 <span className="text-red-500">*</span></label>
                      <Textarea
                        value={formState.companyAddress1}
                        onChange={(e) => handleInputChange('companyAddress1', e.target.value)}
                        required
                        rows={3}
                        className="resize-none min-h-[80px]"
                        placeholder="Enter Address Line 1"
                      />
                      {errors.companyAddress1 && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.companyAddress1}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Address Line 2</label>
                      <Textarea
                        value={formState.companyAddress2}
                        placeholder="Suite, building description..."
                        onChange={(e) => handleInputChange('companyAddress2', e.target.value)}
                        rows={3}
                        className="resize-none min-h-[80px]"
                      />
                      {errors.companyAddress2 && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.companyAddress2}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Country <span className="text-red-500">*</span></label>
                      <CustomSearchSelect
                        options={Country.getAllCountries().map(c => ({ label: c.name, value: c.isoCode }))}
                        value={formState.country}
                        onChange={(val) => {
                          handleInputChange('country', val);
                          handleInputChange('state', '');
                          handleInputChange('city', '');
                        }}
                        placeholder="Select Country"
                      />
                      {errors.country && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.country}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">State <span className="text-red-500">*</span></label>
                      <CustomSearchSelect
                        options={formState.country ? State.getStatesOfCountry(formState.country).map(s => ({ label: s.name, value: s.isoCode })) : []}
                        value={formState.state}
                        onChange={(val) => {
                          handleInputChange('state', val);
                          handleInputChange('city', '');
                        }}
                        disabled={!formState.country}
                        placeholder="Select State"
                      />
                      {errors.state && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.state}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">City <span className="text-red-500">*</span></label>
                      <CustomSearchSelect
                        options={formState.country && formState.state ? City.getCitiesOfState(formState.country, formState.state).map(c => ({ label: c.name, value: c.name })) : []}
                        value={formState.city}
                        onChange={(val) => handleInputChange('city', val)}
                        disabled={!formState.state}
                        placeholder="Select City"
                      />
                      {errors.city && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.city}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Zip Code <span className="text-red-500">*</span></label>
                      <Input
                        value={formState.zipCode}
                        onChange={(e) => handleInputChange('zipCode', e.target.value)}
                        required
                        className="h-10"
                        placeholder="Enter Zip Code"
                      />
                      {errors.zipCode && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.zipCode}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">VAT Number <span className="text-red-500">*</span></label>
                      <Input
                        value={formState.vatNo}
                        onChange={(e) => handleInputChange('vatNo', e.target.value)}
                        required
                        className="h-10"
                        placeholder="Enter VAT Number"
                      />
                      {errors.vatNo && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.vatNo}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Upload New Logo</label>
                      <div className="flex flex-col gap-3">
                        <input
                          type="file"
                          ref={fileInputRef}
                          className="hidden"
                          accept="image/*"
                          onChange={async (e) => {
                            if (e.target.files?.[0]) {
                              const file = e.target.files[0];
                              setIsUploadingLogo(true);
                              try {
                                const uploadedMedia = await mediaService.uploadFile(file);
                                const logoUrl = uploadedMedia.url || (uploadedMedia as any).file || (uploadedMedia as any).file_url || (uploadedMedia as any).media_url;
                                if (logoUrl) {
                                  handleInputChange('companyLogoName', logoUrl);
                                  setLogoPreview(mediaService.getMediaUrl(logoUrl));
                                  toast.success("Company logo uploaded successfully!");
                                } else {
                                  toast.error("Media upload succeeded but did not return a valid URL.");
                                }
                              } catch (err: any) {
                                console.error("Logo upload error:", err);
                                toast.error(`Media Upload Error: ${err?.message || "Failed to upload logo file."}`);
                              } finally {
                                setIsUploadingLogo(false);
                              }
                            }
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isUploadingLogo}
                          onClick={() => fileInputRef.current?.click()}
                          className="h-10 w-full border-slate-200 hover:bg-slate-50 relative gap-1.5 text-xs font-bold cursor-pointer bg-white dark:bg-slate-900 dark:border-slate-800"
                        >
                          {isUploadingLogo ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
                              Uploading Media...
                            </>
                          ) : (
                            <>
                              <Upload className="h-4 w-4 text-slate-400" />
                              Choose Logo File
                            </>
                          )}
                        </Button>

                        {(logoPreview || formState.companyLogoName) && (
                          <div className="flex items-center justify-center p-3 border rounded-xl dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 w-full">
                            <img
                              src={logoPreview || mediaService.getMediaUrl(formState.companyLogoName)}
                              alt="Logo Preview"
                              className="h-20 max-w-full object-contain rounded-lg"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Sub-Card: Regional Formatting & Tax settings */}
            <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
              <div className="p-5 border-b dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20">
                <div className="flex items-center gap-2.5">
                  <span className="p-1.5 rounded-lg border bg-white dark:bg-slate-900 text-slate-650 dark:text-slate-350 shadow-3xs">
                    <Calendar className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">Formatting, Taxation & Invoicing</h3>
                </div>
              </div>

              <div className="p-6">
                {!isEditMode ? (
                  // Read-Only Grid
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <OverviewItem label="Preferred Date Format" value={settings.dateFormat.toUpperCase()} icon={Calendar} />
                    <OverviewItem label="Tax Rate (%)" value={`${settings.taxPercent}%`} icon={Percent} />
                    <OverviewItem label="Invoice Document Lockout Days" value={`${settings.documentDays} Days`} icon={Clock} />
                    <OverviewItem label="Exempt Tax Remarks / Footnote" value={settings.noTaxRemark} icon={FileText} />
                  </div>
                ) : (
                  // Edit Input Grid
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Date Format <span className="text-red-500">*</span></label>
                      <CustomSearchSelect
                        options={[
                          { label: 'DD-MM-YYYY', value: 'dd-mm-yyyy' },
                          { label: 'YYYY-MM-DD', value: 'yyyy-mm-dd' },
                          { label: 'MM-DD-YYYY', value: 'mm-dd-yyyy' }
                        ]}
                        value={formState.dateFormat}
                        onChange={(val) => handleInputChange('dateFormat', val)}
                        placeholder="Select Date Format"
                      />
                      {errors.dateFormat && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.dateFormat}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Default Tax Rate (%)</label>
                      <Input
                        type="number"
                        value={formState.taxPercent}
                        onChange={(e) => handleInputChange('taxPercent', e.target.value)}
                        className="h-10 font-mono"
                      />
                      {errors.taxPercent && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.taxPercent}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Document Modification Days Limit <span className="text-red-500">*</span></label>
                      <Input
                        type="number"
                        value={formState.documentDays}
                        onChange={(e) => handleInputChange('documentDays', e.target.value)}
                        required
                        className="h-10 font-mono"
                      />
                      {errors.documentDays && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.documentDays}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tax Exemption Footnote / Remark</label>
                      <Textarea
                        placeholder="No tax remark text..."
                        value={formState.noTaxRemark}
                        onChange={(e) => handleInputChange('noTaxRemark', e.target.value)}
                        rows={3}
                        className="resize-none min-h-[80px]"
                      />
                      {errors.noTaxRemark && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.noTaxRemark}</p>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Side Widgets (Col-span-1): Security and Mail settings */}
          <div className="space-y-4">

            {/* Widget 1: Security Parameters */}
            <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
              <div className="p-5 border-b dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20">
                <div className="flex items-center gap-2.5">
                  <span className="p-1.5 rounded-lg border bg-white dark:bg-slate-900 text-slate-650 dark:text-slate-350 shadow-3xs">
                    <Lock className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">System Security</h3>
                </div>
              </div>

              <div className="p-5">
                {!isEditMode ? (
                  // Read-Only list
                  <div className="space-y-2">
                    <OverviewItem label="User Password Expiration" value={`${settings.passwordExpiryDays} Days`} icon={Clock} />
                    <OverviewItem
                      label="Admin Security Password"
                      value={settings.administratorPassword}
                      icon={Key}
                      isPassword={true}
                      showPassword={showAdminPass}
                      onTogglePassword={() => setShowAdminPass(!showAdminPass)}
                    />
                  </div>
                ) : (
                  // Edit Mode Inputs
                  <div className="space-y-2">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Password Expiration (Days)</label>
                      <Input
                        type="number"
                        value={formState.passwordExpiryDays}
                        onChange={(e) => handleInputChange('passwordExpiryDays', e.target.value)}
                        className="h-10 font-mono"
                      />
                      {errors.passwordExpiryDays && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.passwordExpiryDays}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Administrator Password <span className="text-red-500">*</span></label>
                      <div className="relative">
                        <Input
                          type={showAdminPass ? "text" : "password"}
                          value={formState.administratorPassword}
                          onChange={(e) => handleInputChange('administratorPassword', e.target.value)}
                          required
                          className="h-10 pr-10 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminPass(!showAdminPass)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        >
                          {showAdminPass ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                        </button>
                      </div>
                      {errors.administratorPassword && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.administratorPassword}</p>}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Extra Info Notice */}
            <div className="text-[10px] text-slate-400 leading-relaxed p-4 bg-slate-50 dark:bg-slate-900/35 border dark:border-slate-800 rounded-xl flex gap-2">
              <Info className="h-4.5 w-4.5 shrink-0 text-slate-400" />
              <span>
                Global parameters govern system-wide defaults for calculations. Changes to default tax rates or document lock periods affect all newly created quotations and sales invoices.
              </span>
            </div>

          </div>

          {/* Full-width Card: Email & SMTP Node (All notifications and approvals send from this area) */}
          <div className="lg:col-span-3 bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
            <div className="p-5 border-b dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl border bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-3xs">
                  <Mail className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">Email & SMTP Node</h3>
                    <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                      Central Dispatch Authority
                    </Badge>
                    <Badge className="bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800 text-[10px] font-bold">
                      Notifications & Approvals Gateway
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Configure global email credentials. All system notifications, task reminders, and workflow approvals are sent exclusively from this area.
                  </p>
                </div>
              </div>

              {/* Test Actions */}
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsTestEmailModalOpen(true)}
                  className="h-9 px-3.5 text-xs font-bold gap-1.5 rounded-xl border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/40 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 text-blue-700 dark:text-blue-300 shadow-xs"
                >
                  <Send className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Send Test Email
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isTestingConnection}
                  onClick={handleTestConnection}
                  className="h-9 px-3.5 text-xs font-bold gap-1.5 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-xs"
                >
                  {isTestingConnection ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600 dark:text-blue-400" />
                      Testing SMTP...
                    </>
                  ) : (
                    <>
                      <Zap className="h-3.5 w-3.5 text-amber-500" />
                      Test SMTP Connection
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Exclusive Dispatch Gateway Banner */}
            <div className="mx-6 mt-6 p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <span className="font-bold text-blue-950 dark:text-blue-200">Exclusive Notification & Approval Sender: </span>
                All automated notifications, task alerts, document approvals, status progression updates, and RFQs across all Indra ERP modules are sent exclusively using this configured email and SMTP node.
              </div>
            </div>

            <div className="p-6">
              {!isEditMode ? (
                // Read-Only Grid
                <div className="space-y-5">
                  <div>
                    <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                      <Server className="h-3.5 w-3.5 text-slate-400" />
                      Mail Server & Authentication Credentials
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <OverviewItem label="SMTP Server Host" value={settings.smtpHostName} icon={Server} />
                      <OverviewItem label="SMTP Port" value={settings.smtpPort} icon={Radio} />
                      <OverviewItem label="Sender Email ID" value={settings.emailId} icon={Mail} />
                      <OverviewItem label="Sender Display Name" value={settings.senderName} icon={Building} />
                      <OverviewItem
                        label="Email Account Password"
                        value={settings.emailPassword}
                        icon={Key}
                        isPassword={true}
                        showPassword={showEmailPass}
                        onTogglePassword={() => setShowEmailPass(!showEmailPass)}
                      />
                      <OverviewItem
                        label="Security Protocols"
                        value={
                          <div className="flex items-center gap-1.5 pt-0.5">
                            {settings.useSsl && (
                              <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 text-[10px]">
                                SSL Enabled
                              </Badge>
                            )}
                            {settings.useTls && (
                              <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 text-[10px]">
                                TLS Enabled
                              </Badge>
                            )}
                            {!settings.useSsl && !settings.useTls && (
                              <span className="text-xs text-slate-500">None</span>
                            )}
                          </div>
                        }
                        icon={ShieldCheck}
                      />
                      <OverviewItem label="Incoming Server (IMAP)" value={settings.incomingServer} icon={Server} />
                      <OverviewItem label="Incoming Port" value={settings.incomingPort} icon={Radio} />
                    </div>
                  </div>


                </div>
              ) : (
                // Edit Mode Inputs
                <div className="space-y-6">
                  <div>
                    <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                      <Server className="h-3.5 w-3.5 text-slate-400" />
                      Mail Server & Authentication Credentials
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* SMTP Host */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          SMTP Host Name <span className="text-red-500">*</span>
                        </label>
                        <Input
                          value={formState.smtpHostName}
                          onChange={(e) => handleInputChange('smtpHostName', e.target.value)}
                          required
                          placeholder="e.g. smtpout.secureserver.net"
                          className="h-10 font-mono text-xs"
                        />
                        {errors.smtpHostName && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.smtpHostName}</p>}
                      </div>

                      {/* SMTP Port */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          SMTP Port <span className="text-red-500">*</span>
                        </label>
                        <Input
                          type="number"
                          value={formState.smtpPort}
                          onChange={(e) => handleInputChange('smtpPort', e.target.value)}
                          required
                          placeholder="465 or 587"
                          className="h-10 font-mono text-xs"
                        />
                        {errors.smtpPort && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.smtpPort}</p>}
                      </div>

                      {/* Sender Email ID */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Sender Email ID <span className="text-red-500">*</span>
                        </label>
                        <Input
                          type="email"
                          value={formState.emailId}
                          onChange={(e) => handleInputChange('emailId', e.target.value)}
                          required
                          placeholder="e.g. kavitha@foyertech.com"
                          className="h-10 text-xs"
                        />
                        {errors.emailId && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.emailId}</p>}
                      </div>

                      {/* Sender Display Name */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Sender Display Name
                        </label>
                        <Input
                          value={formState.senderName}
                          onChange={(e) => handleInputChange('senderName', e.target.value)}
                          placeholder="e.g. Eurotextiles GmbH & Co. KK"
                          className="h-10 text-xs"
                        />
                      </div>

                      {/* Email Password */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Email Password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Input
                            type={showEmailPass ? "text" : "password"}
                            value={formState.emailPassword}
                            onChange={(e) => handleInputChange('emailPassword', e.target.value)}
                            required
                            placeholder="Enter email account password"
                            className="h-10 pr-10 font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setShowEmailPass(!showEmailPass)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                          >
                            {showEmailPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        {errors.emailPassword && <p className="text-red-500 text-[10px] font-semibold mt-0.5">{errors.emailPassword}</p>}
                      </div>

                      {/* Security Protocols */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Security Protocols
                        </label>
                        <div className="flex items-center gap-5 h-10 px-3 border rounded-xl bg-slate-50/50 dark:bg-slate-900/50 dark:border-slate-800">
                          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <input
                              type="checkbox"
                              checked={formState.useSsl}
                              onChange={(e) => handleInputChange('useSsl', e.target.checked)}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                            />
                            Use SSL
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <input
                              type="checkbox"
                              checked={formState.useTls}
                              onChange={(e) => handleInputChange('useTls', e.target.checked)}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                            />
                            Use TLS
                          </label>
                        </div>
                      </div>

                      {/* Incoming Server */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Incoming Server (IMAP)
                        </label>
                        <Input
                          value={formState.incomingServer}
                          onChange={(e) => handleInputChange('incomingServer', e.target.value)}
                          placeholder="e.g. imap.secureserver.net"
                          className="h-10 font-mono text-xs"
                        />
                      </div>

                      {/* Incoming Port */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Incoming Port (IMAP)
                        </label>
                        <Input
                          type="number"
                          value={formState.incomingPort}
                          onChange={(e) => handleInputChange('incomingPort', e.target.value)}
                          placeholder="993"
                          className="h-10 font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>


                </div>
              )}
            </div>
          </div>

        </div>

        {/* Sticky Actions bar in Edit Mode (visible at bottom of page) */}
        <AnimatePresence>
          {isEditMode && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              className="fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t dark:border-slate-800 p-4.5 z-40 md:pl-[260px] transition-all shadow-[0_-4px_18px_rgba(0,0,0,0.05)]"
            >
              <div className="max-w-[1300px] mx-auto flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={cancelEdits}
                  className="px-6 border-slate-200 dark:border-slate-800 h-10 font-bold text-slate-700 dark:text-slate-300 text-xs rounded-xl"
                >
                  Discard Changes
                </Button>
                <Button
                  type="submit"
                  style={{ backgroundColor: primaryColor }}
                  className="px-8 font-bold text-white text-xs rounded-xl h-10 shadow-xs"
                >
                  Update Settings
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </form>

      {/* Send Test Email Modal Dialog */}
      <Dialog open={isTestEmailModalOpen} onOpenChange={setIsTestEmailModalOpen}>
        <DialogContent className="sm:max-w-[480px] p-6 bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-xl text-left">
          <DialogHeader className="space-y-1.5 pb-2 text-left">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
                <Send className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-extrabold text-slate-900 dark:text-white">
                  Send Test System Email
                </DialogTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verify outgoing delivery and template rendering using System Setup.
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-3 text-left">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Recipient Email Address <span className="text-red-500">*</span>
              </label>
              <Input
                type="email"
                value={testEmailRecipient}
                onChange={(e) => setTestEmailRecipient(e.target.value)}
                placeholder="your.email@company.com"
                className="h-10 text-xs"
              />
              <p className="text-[11px] text-slate-400">
                The test email will be sent from <strong>{isEditMode ? formState.emailId : settings.emailId}</strong>.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Select Test Scenario & Template
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTestEmailType('NOTIFICATION')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    testEmailType === 'NOTIFICATION'
                      ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 ring-2 ring-blue-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <Bell className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs font-bold">Standard Alert</span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                    Workflow notification and event alert format.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTestEmailType('APPROVAL')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    testEmailType === 'APPROVAL'
                      ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-bold">Approval Request Notice</span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                    Informative approval notice (Who, For What, Amount, and ERP Login CTA).
                  </p>
                </button>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
              <Info className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
              <span>
                Outgoing server: <strong>{isEditMode ? formState.smtpHostName : settings.smtpHostName}:{isEditMode ? formState.smtpPort : settings.smtpPort}</strong> ({isEditMode ? (formState.useSsl ? 'SSL' : formState.useTls ? 'TLS' : 'Plain') : (settings.useSsl ? 'SSL' : settings.useTls ? 'TLS' : 'Plain')}).
              </span>
            </div>
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-3 border-t dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsTestEmailModalOpen(false)}
              className="h-9 px-4 text-xs font-semibold rounded-xl border-slate-200 dark:border-slate-700"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isSendingTestEmail}
              onClick={handleSendTestEmail}
              style={{ backgroundColor: primaryColor }}
              className="h-9 px-4 text-xs font-bold text-white rounded-xl gap-1.5 shadow-xs"
            >
              {isSendingTestEmail ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Dispatching Email...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Send Test Email
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
