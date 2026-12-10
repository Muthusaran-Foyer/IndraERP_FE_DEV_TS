import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { ChevronLeft, User, MapPin, Phone, FileText, Shield, Lock, Server, Info } from 'lucide-react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { userService } from '@/services/admin/userService';
import { rolesService } from '@/services/admin/rolesService';
import { dropdownService } from '@/services/dropdownService';
import { Country, State, City } from 'country-state-city';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { encryptPassword } from '@/lib/crypto';

export default function UserMasterFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const isEdit = !!id;
  const [formData, setFormData] = useState<any>({
    username: '',
    password: '',
    confirm_password: '',
    is_active: true,
    mac_authentication: false,
    role: 0,
    no_price: false
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<any>({});
  const [roleOptions, setRoleOptions] = useState<{ label: string, value: string }[]>([]);

  const { data: salesPersonsResponse } = useQuery({
    queryKey: ['salesPersonsDropdown'],
    queryFn: async () => {
      const res = await dropdownService.getSalesPersons().catch(() => null);
      if (res) return res;
      return await userService.getUsers(1, '', 'Active', 1000).catch(() => []);
    }
  });

  const salesPersonOptions = useMemo(() => {
    if (!salesPersonsResponse) return [];
    let list: any[] = [];
    const rawData = (salesPersonsResponse as any)?.data || salesPersonsResponse;
    if (Array.isArray(rawData)) list = rawData;
    else if (rawData?.results) list = rawData.results;

    return list.map((u: any) => {
      const name = u.display_name || u.username || u.name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || String(u.id);
      return {
        label: name,
        value: name,
        id: u.id
      };
    });
  }, [salesPersonsResponse]);

  const { data: menuTreeResponse } = useQuery({
    queryKey: ['menuTree'],
    queryFn: () => rolesService.getMenuTree(),
  });

  const menuModules = useMemo(() => {
    const rawData = menuTreeResponse?.data?.data || menuTreeResponse?.data || menuTreeResponse || [];
    const modules = Array.isArray(rawData) ? rawData : (rawData.results || []);
    return modules.map((m: any) => m.name).filter(Boolean) as string[];
  }, [menuTreeResponse]);

  const { data: rolesResponse } = useQuery({
    queryKey: ['roles', 1],
    queryFn: () => rolesService.getRoles(1)
  });

  useEffect(() => {
    if (rolesResponse) {
      let roles: any[] = [];
      if (Array.isArray(rolesResponse)) roles = rolesResponse;
      else if (rolesResponse.results) roles = rolesResponse.results;
      else if (rolesResponse.data) roles = Array.isArray(rolesResponse.data) ? rolesResponse.data : (rolesResponse.data.results || []);

      const mappedRoles = roles.map((r: any) => {
        const roleName = r.role_name || r.name || String(r.id || r.role_code);
        const roleId = r.id !== undefined && r.id !== null ? Number(r.id) : (r.role_code ? Number(r.role_code) : 0);
        return {
          label: roleName,
          value: roleName,
          id: roleId,
        };
      });
      setRoleOptions(mappedRoles);
    }
  }, [rolesResponse]);

  const { data: userResponse, isLoading: userLoading } = useQuery({
    queryKey: ['user', id],
    queryFn: () => userService.getUserById(id!),
    enabled: !!id
  });

  useEffect(() => {
    setIsLoading(userLoading);
  }, [userLoading]);

  useEffect(() => {
    if (userResponse) {
      const user = userResponse as any;
      setFormData({
        ...user,
        username: user.username || '',
        password: '',
        confirm_password: '',
        email: user.email || '',
        display_name: user.display_name || '',
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        designation: user.designation || user.role_detail?.name || '',
        user_phone: user.user_phone || '',
        is_active: user.is_active ?? true,
        role: user.role || user.role_id || user.role_detail?.id || 0,
        user_code: user.user_code || user.code || String(user.id || ''),
        organization_id: user.organization_id || 0,
        password_update_date: user.password_update_date ? String(user.password_update_date).split('T')[0] : '',
        street: user.user_street || user.street || '',
        city: user.user_city || user.city || '',
        state: user.user_state || user.state || '',
        zip: user.user_zip || user.zip || '',
        country: user.user_country || user.country || '',
        module: user.user_module || user.module || '',
        mobile: user.user_mobile || user.mobile || '',
        fax: user.user_fax || user.fax || '',
        remarks: user.user_remarks || user.remarks || '',
        mac_address: user.mac_address || '',
        mac_authentication: user.mac_authentication ?? false,
        machine_name: user.machine_name || '',
        ipaddress: user.ipaddress || '',
        salesperson: user.salesperson || '',
        com_key: user.com_key || 0,
        no_price: user.no_price || false
      });
    }
  }, [userResponse]);

  useEffect(() => {
    const fetchModulesForDesignation = async () => {
      const designation = formData.designation;
      if (!designation || !menuModules.length) return;

      let permsArray: string[] = [];
      const user = userResponse as any;
      const userRoleName = user?.designation || user?.role_detail?.name || '';

      if (designation === userRoleName && Array.isArray(user?.permissions) && user.permissions.length > 0) {
        permsArray = user.permissions;
      } else if (rolesResponse) {
        let roles: any[] = [];
        if (Array.isArray(rolesResponse)) roles = rolesResponse;
        else if (rolesResponse?.results) roles = rolesResponse.results;
        else if (rolesResponse?.data) roles = Array.isArray(rolesResponse.data) ? rolesResponse.data : (rolesResponse.data.results || []);

        const selectedRole = roles.find((r: any) => (r.role_name || r.name || String(r.id || r.role_code)) === designation);

        if (selectedRole && selectedRole.id) {
          try {
            const res = await rolesService.getRolePermissions(selectedRole.id);
            const permissions = res?.data?.permission_codes || res?.data || res?.permission_codes || res || [];

            if (Array.isArray(permissions)) {
              permsArray = permissions;
            } else if (permissions.permission_codes && Array.isArray(permissions.permission_codes)) {
              permsArray = permissions.permission_codes;
            } else if (permissions.data && Array.isArray(permissions.data.permission_codes)) {
              permsArray = permissions.data.permission_codes;
            } else if (permissions.data && Array.isArray(permissions.data)) {
              permsArray = permissions.data.map((p: any) => p.permission_code || p.code || p);
            }
          } catch (error) {
            console.error("Failed to fetch role permissions", error);
          }
        }
      }

      if (permsArray.length > 0) {
        const normalizedPerms = permsArray.map((p: any) => typeof p === 'string' ? p : (p?.permission_code || p?.code || '')).filter(Boolean);
        const selectedModules = menuModules.filter((mod) => {
          const modPrefix = mod.toLowerCase().replace(/\s+/g, '');
          const firstWord = mod.toLowerCase().split(/\s+/)[0];
          return normalizedPerms.some((p: string) => {
            const loweredP = p.toLowerCase();
            return loweredP.startsWith(modPrefix) || loweredP.startsWith(firstWord);
          });
        });

        setFormData((prev: any) => {
          const currentModule = prev.module || '';
          const newModule = selectedModules.join(',');
          if (currentModule !== newModule) {
            return { ...prev, module: newModule };
          }
          return prev;
        });
      }
    };

    fetchModulesForDesignation();
  }, [formData.designation, rolesResponse, menuModules, userResponse]);

  const validate = () => {
    const newErrors: any = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^\d{10,15}$/;

    if (!formData.username) newErrors.username = "User Name is required";
    if (!isEdit) {
      if (!formData.password) newErrors.password = "Create Password is required";
      if (!formData.confirm_password) newErrors.confirm_password = "Confirm Password is required";
      if (formData.password && formData.confirm_password && formData.password !== formData.confirm_password) {
        newErrors.confirm_password = "Create Password and Confirm Password must match";
      }
    } else {
      if (formData.password || formData.confirm_password) {
        if (formData.password !== formData.confirm_password) {
          newErrors.confirm_password = "Create Password and Confirm Password must match";
        }
      }
    }
    if (!formData.display_name) newErrors.display_name = "Display Name is required";
    if (!formData.designation) newErrors.designation = "Role is required";

    if (!formData.street) newErrors.street = "Street is required";
    if (!formData.country) newErrors.country = "Country is required";
    if (!formData.state) newErrors.state = "State is required";
    if (!formData.city) newErrors.city = "City is required";
    if (!formData.zip) newErrors.zip = "Zip is required";

    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }

    if (!formData.user_phone) {
      newErrors.user_phone = "Phone is required";
    } else if (!phoneRegex.test(formData.user_phone)) {
      newErrors.user_phone = "Invalid phone number (10-15 digits)";
    }

    if (!formData.mobile) {
      newErrors.mobile = "Mobile is required";
    } else if (!phoneRegex.test(formData.mobile)) {
      newErrors.mobile = "Invalid mobile number (10-15 digits)";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const saveMutation = useMutation({
    mutationFn: (payload: any) => {
      if (isEdit && id) {
        return userService.updateUser(payload);
      }
      return userService.createUser(payload);
    },
    onSuccess: () => {
      toast.success(isEdit && id ? "User updated successfully!" : "User saved successfully!");
      navigate('/admin/user-master');
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to save user");
    }
  });

  const handleSave = async () => {
    if (validate()) {
      const selectedRole = (roleOptions as any[]).find((r: any) => r.value === String(formData.designation));
      const designationName = selectedRole ? selectedRole.label : formData.designation;
      const roleId = selectedRole?.id !== undefined && selectedRole?.id !== null ? selectedRole.id : (formData.role ? Number(formData.role) : 0);

      const payload: any = {
        username: formData.username || '',
        email: formData.email || '',
        display_name: formData.display_name || '',
        first_name: formData.first_name || '',
        last_name: formData.last_name || '',
        designation: designationName || '',
        user_phone: formData.user_phone || '',
        is_active: formData.is_active !== undefined && formData.is_active !== null ? Boolean(formData.is_active) : true,
        role: roleId,
        user_code: null,
        organization_id: 0,
        password_update_date: formData.password_update_date || undefined,
        user_street: formData.street || formData.user_street || '',
        user_city: formData.city || formData.user_city || '',
        user_state: formData.state || formData.user_state || '',
        user_zip: formData.zip || formData.user_zip || '',
        user_country: formData.country || formData.user_country || '',
        user_mobile: formData.mobile || formData.user_mobile || '',
        user_fax: formData.fax || formData.user_fax || '',
        user_remarks: formData.remarks || formData.user_remarks || '',
        mac_address: formData.mac_address || '',
        mac_authentication: formData.mac_authentication ?? false,
        machine_name: formData.machine_name || '',
        ipaddress: formData.ipaddress || '',
        salesperson: formData.salesperson || '',
        com_key: 0,
        user_module: null,
        no_price: formData.no_price || false
      };

      if (formData.password) {
        try {
          const encPassword = await encryptPassword(formData.password);
          payload.encrypted_password = encPassword;
          payload.password = formData.password;
        } catch {
          payload.password = formData.password;
        }
      }

      if (isEdit && id) {
        payload.id = parseInt(id, 10);
      }

      saveMutation.mutate(payload);
    } else {
      toast.error("Please check the required fields");
    }
  };

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[60vh] text-slate-500">Loading user details...</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1400px] mx-auto space-y-6 pb-20 text-left dark:bg-slate-950 min-h-screen"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between px-2 pt-2 mb-1">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/admin">Admin</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/admin/user-master">User Master</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isEdit ? 'Edit User Master' : 'Create User Master'}
          </h1>
        </div>
        <Button onClick={() => navigate('/admin/user-master')} className="text-white gap-2 h-9 border-0 hover:opacity-90 dark:border-slate-700 dark:text-slate-300" style={{ backgroundColor: primaryColor }}>
          <ChevronLeft className="h-4 w-4" /> Back to List
        </Button>
      </div>

      <div className="space-y-6 pb-2 text-left px-2">
        {/* User Info */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="bg-slate-50/50 dark:bg-slate-800/50 border-b dark:border-slate-700">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 dark:text-white">
              <User className="h-5 w-5 text-primary" style={{ color: primaryColor }} />
              User Info
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            {/* Decoy inputs to trap aggressive browser password autofill / prefetch */}
            <input type="text" name="decoy_username" style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', height: 0, width: 0 }} tabIndex={-1} autoComplete="off" />
            <input type="password" name="decoy_password" style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', height: 0, width: 0 }} tabIndex={-1} autoComplete="off" />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">User Name <span className="text-red-500">*</span></label>
                <Input
                  name="create_username"
                  autoComplete="off"
                  value={formData.username || ''}
                  onChange={e => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Enter User Name"
                  className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                />
                {errors.username && <p className="text-red-500 text-xs mt-1">{errors.username}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Create Password {!isEdit && <span className="text-red-500">*</span>}</label>
                <Input
                  type="password"
                  name="create_password"
                  autoComplete="new-password"
                  value={formData.password || ''}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  placeholder={isEdit ? "Leave blank to keep current password" : "Enter Create Password"}
                  className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                />
                {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Confirm Password {!isEdit && <span className="text-red-500">*</span>}</label>
                <Input
                  type="password"
                  name="confirm_password"
                  autoComplete="new-password"
                  value={formData.confirm_password || ''}
                  onChange={e => setFormData({ ...formData, confirm_password: e.target.value })}
                  placeholder={isEdit ? "Confirm new password" : "Enter Confirm Password"}
                  className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                />
                {errors.confirm_password && <p className="text-red-500 text-xs mt-1">{errors.confirm_password}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Display Name <span className="text-red-500">*</span></label>
                <Input value={formData.display_name || ''} onChange={e => setFormData({ ...formData, display_name: e.target.value })} placeholder="Enter Display Name" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                {errors.display_name && <p className="text-red-500 text-xs mt-1">{errors.display_name}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">First Name</label>
                <Input value={formData.first_name || ''} onChange={e => setFormData({ ...formData, first_name: e.target.value })} placeholder="Enter First Name" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Last Name</label>
                <Input value={formData.last_name || ''} onChange={e => setFormData({ ...formData, last_name: e.target.value })} placeholder="Enter Last Name" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Role / Designation <span className="text-red-500">*</span></label>
                <CustomSearchSelect
                  options={roleOptions}
                  value={formData.designation || ''}
                  onChange={(v) => {
                    const selectedRoleObj = (roleOptions as any[]).find((r: any) => r.value === v);
                    setFormData((prev: any) => ({
                      ...prev,
                      designation: v,
                      role: selectedRoleObj?.id ?? prev.role ?? 0
                    }));
                  }}
                  placeholder="-Select Role-"
                />
                {errors.designation && <p className="text-red-500 text-xs mt-1">{errors.designation}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Sales Person</label>
                <CustomSearchSelect
                  options={salesPersonOptions}
                  value={formData.salesperson || ''}
                  onChange={(v) => {
                    setFormData((prev: any) => ({ ...prev, salesperson: v }));
                  }}
                  placeholder="-Select Sales Person-"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Address Info */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="bg-slate-50/50 dark:bg-slate-800/50 border-b dark:border-slate-700">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 dark:text-white">
              <MapPin className="h-5 w-5 text-primary" style={{ color: primaryColor }} />
              Address Info
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Street <span className="text-red-500">*</span></label>
                <Input value={formData.street || ''} onChange={e => setFormData({ ...formData, street: e.target.value })} placeholder="Enter Street" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                {errors.street && <p className="text-red-500 text-xs mt-1">{errors.street}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Country <span className="text-red-500">*</span></label>
                <CustomSearchSelect
                  options={Country.getAllCountries().map(c => ({ label: c.name, value: c.isoCode }))}
                  value={formData.country || ''}
                  onChange={v => setFormData({ ...formData, country: v, state: '', city: '' })}
                  placeholder="Select Country"
                />
                {errors.country && <p className="text-red-500 text-xs mt-1">{errors.country}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">State <span className="text-red-500">*</span></label>
                <CustomSearchSelect
                  options={formData.country ? State.getStatesOfCountry(formData.country).map(s => ({ label: s.name, value: s.isoCode })) : []}
                  value={formData.state || ''}
                  onChange={v => setFormData({ ...formData, state: v, city: '' })}
                  disabled={!formData.country}
                  placeholder={!formData.country ? "Select Country first" : "Select State"}
                />
                {!formData.country ? (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-1 flex items-center gap-1">
                    <Info className="h-3 w-3 shrink-0" /> Country selection is required first
                  </p>
                ) : (
                  errors.state && <p className="text-red-500 text-xs mt-1">{errors.state}</p>
                )}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">City <span className="text-red-500">*</span></label>
                <CustomSearchSelect
                  options={formData.country && formData.state ? City.getCitiesOfState(formData.country, formData.state).map(c => ({ label: c.name, value: c.name })) : []}
                  value={formData.city || ''}
                  onChange={v => setFormData({ ...formData, city: v })}
                  disabled={!formData.state}
                  placeholder={!formData.country ? "Select Country first" : !formData.state ? "Select State first" : "Select City"}
                />
                {!formData.country ? (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-1 flex items-center gap-1">
                    <Info className="h-3 w-3 shrink-0" /> Country selection is required first
                  </p>
                ) : !formData.state ? (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-1 flex items-center gap-1">
                    <Info className="h-3 w-3 shrink-0" /> State selection is required first
                  </p>
                ) : (
                  errors.city && <p className="text-red-500 text-xs mt-1">{errors.city}</p>
                )}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Zip <span className="text-red-500">*</span></label>
                <Input value={formData.zip || ''} onChange={e => setFormData({ ...formData, zip: e.target.value })} placeholder="Enter Zip Code" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                {errors.zip && <p className="text-red-500 text-xs mt-1">{errors.zip}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contact Info */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="bg-slate-50/50 dark:bg-slate-800/50 border-b dark:border-slate-700">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 dark:text-white">
              <Phone className="h-5 w-5 text-primary" style={{ color: primaryColor }} />
              Contact Info
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Email <span className="text-red-500">*</span></label>
                <Input value={formData.email || ''} onChange={e => setFormData({ ...formData, email: e.target.value })} placeholder="Enter Email Address" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Fax</label>
                <Input value={formData.fax || ''} onChange={e => setFormData({ ...formData, fax: e.target.value })} placeholder="Enter Fax" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Phone <span className="text-red-500">*</span></label>
                <Input value={formData.user_phone || ''} onChange={e => setFormData({ ...formData, user_phone: e.target.value })} placeholder="Enter Phone Number" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                {errors.user_phone && <p className="text-red-500 text-xs mt-1">{errors.user_phone}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Mobile <span className="text-red-500">*</span></label>
                <Input value={formData.mobile || ''} onChange={e => setFormData({ ...formData, mobile: e.target.value })} placeholder="Enter Mobile Number" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                {errors.mobile && <p className="text-red-500 text-xs mt-1">{errors.mobile}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Security & Machine Settings */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="bg-slate-50/50 dark:bg-slate-800/50 border-b dark:border-slate-700">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 dark:text-white">
              <Server className="h-5 w-5 text-primary" style={{ color: primaryColor }} />
              Security & Machine Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">MAC Address</label>
                <Input value={formData.mac_address || ''} onChange={e => setFormData({ ...formData, mac_address: e.target.value })} placeholder="00-11-22-33-44-55" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white font-mono" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Machine Name</label>
                <Input value={formData.machine_name || ''} onChange={e => setFormData({ ...formData, machine_name: e.target.value })} placeholder="Enter Machine Name" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">IP Address</label>
                <Input value={formData.ipaddress || ''} onChange={e => setFormData({ ...formData, ipaddress: e.target.value })} placeholder="192.168.1.1" className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white font-mono" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Password Update Date</label>
                <Input type="date" value={formData.password_update_date || ''} onChange={e => setFormData({ ...formData, password_update_date: e.target.value })} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
              </div>
              <div className="flex items-center space-x-2 pt-6">
                <Checkbox id="mac-auth" checked={formData.mac_authentication ?? false} onCheckedChange={c => setFormData({ ...formData, mac_authentication: !!c })} className="dark:border-slate-700" />
                <label htmlFor="mac-auth" className="text-sm font-medium leading-none cursor-pointer dark:text-slate-300">MAC Authentication Enabled</label>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Other Info */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="bg-slate-50/50 dark:bg-slate-800/50 border-b dark:border-slate-700">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 dark:text-white">
              <FileText className="h-5 w-5 text-primary" style={{ color: primaryColor }} />
              Other Info
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium dark:text-slate-300">Remarks</label>
                <Textarea value={formData.remarks || formData.user_remarks || ''} onChange={e => setFormData({ ...formData, remarks: e.target.value })} placeholder="Enter any remarks..." className="dark:bg-slate-800 dark:border-slate-700 dark:text-white min-h-[100px]" />
              </div>
              <div className="flex flex-col justify-center space-y-4 pt-6">
                <div className="flex items-center space-x-2">
                  <Checkbox id="no-price" checked={formData.no_price || false} onCheckedChange={c => setFormData({ ...formData, no_price: !!c })} className="dark:border-slate-700" />
                  <label htmlFor="no-price" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 dark:text-slate-300">Mask the Price</label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox id="is-active" checked={formData.is_active ?? true} onCheckedChange={c => setFormData({ ...formData, is_active: !!c })} className="dark:border-slate-700" />
                  <label htmlFor="is-active" className="text-sm font-medium leading-none cursor-pointer dark:text-slate-300">Is Active User</label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex justify-end gap-4 mt-8">
          <Button variant="outline" onClick={() => navigate('/admin/user-master')} className="h-9 px-8 dark:border-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800">Cancel</Button>
          <Button onClick={handleSave} className="h-9 px-8 bg-primary text-white hover:opacity-90" style={{ backgroundColor: primaryColor }}>
            {isEdit ? 'Update User' : 'Create User'}
          </Button>
        </div>
      </div>
    </motion.div>
  );
}