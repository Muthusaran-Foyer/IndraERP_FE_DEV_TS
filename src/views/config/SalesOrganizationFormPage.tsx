import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { CustomMultiSearchSelect } from '@/components/ui/CustomMultiSearchSelect';
import { Input } from '@/components/ui/input';
import { ChevronLeft } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { salesOrgService } from '@/services/config/salesOrgService';
import { dropdownService } from '@/services/dropdownService';
import { clearApiMemoryCache } from '@/lib/api-client';
import { toast } from 'sonner';

// Hardcoded basic options
const orgTypeOptions = [
  { label: 'Agency', value: '1' },
  { label: 'Trading', value: '2' },
  { label: 'Store', value: '3' },
];

const orgLevelOptions = [
  { label: 'Parent', value: 'Parent' },
  { label: 'Child', value: 'Child' },
];

export default function SalesOrganizationFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    org_code: '',
    org_name: '',
    org_type: '',
    org_level: '',
    org_head_id: '',
    org_parent_id: '',
    org_employee_ids: [] as string[]
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: response } = useQuery({
    queryKey: ['salesOrg', id],
    queryFn: () => salesOrgService.getSalesOrgById(id!),
    enabled: !!id,
  });

  const { data: usersData } = useQuery({
    queryKey: ['dropdownUsers'],
    queryFn: () => dropdownService.getSalesPersons(),
  });

  const { data: salesOrgsData } = useQuery({
    queryKey: ['dropdownSalesOrgs'],
    queryFn: () => dropdownService.getSalesOrganizationDropdown(),
  });

  const employeeOptions = useMemo(() => {
    const list = Array.isArray(usersData?.data) ? usersData.data : usersData?.data?.results || usersData?.results || (Array.isArray(usersData) ? usersData : []);
    const arr = Array.isArray(list) ? list : [];
    return arr.map((item: any) => ({
      label: item.display_name || item.name || item.username || item.first_name || String(item.id || item.value),
      value: String(item.id || item.value)
    }));
  }, [usersData]);

  const parentOrgOptions = useMemo(() => {
    const list = Array.isArray(salesOrgsData?.data) ? salesOrgsData.data : salesOrgsData?.data?.results || salesOrgsData?.results || (Array.isArray(salesOrgsData) ? salesOrgsData : []);
    const arr = Array.isArray(list) ? list : [];
    return arr.map((item: any) => ({
      label: item.org_name || item.name || String(item.id || item.value),
      value: String(item.id || item.value)
    }));
  }, [salesOrgsData]);

  useEffect(() => {
    if (response) {
      const data = response.data?.data || response.data || response;
      if (data && Object.keys(data).length > 0) {
        setFormData({
          org_code: data.org_code || '',
          org_name: data.org_name || '',
          org_type: data.org_type !== undefined && data.org_type !== null ? String(data.org_type) : '',
          org_level: data.org_level ? (String(data.org_level) === '1' ? 'Parent' : String(data.org_level) === '2' ? 'Child' : data.org_level) : (data.org_parent_id ? 'Child' : 'Parent'),
          org_head_id: data.org_head_id !== undefined && data.org_head_id !== null ? String(data.org_head_id) : '',
          org_parent_id: data.org_parent_id !== undefined && data.org_parent_id !== null ? String(data.org_parent_id) : (data.sales_organization !== undefined && data.sales_organization !== null ? String(data.sales_organization) : ''),
          org_employee_ids: data.org_employee_ids ? String(data.org_employee_ids).split(',') : []
        });
      }
    }
  }, [response]);



  // When org_level changes to Parent, clear org_parent_id
  useEffect(() => {
    if (formData.org_level === 'Parent') {
      setFormData(prev => ({ ...prev, org_parent_id: '' }));
    }
  }, [formData.org_level]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.org_name.trim()) {
      newErrors.org_name = 'Organization name is required';
    }
    if (!formData.org_type) newErrors.org_type = 'Organization type is required';
    if (!formData.org_level) newErrors.org_level = 'Organization level (Parent/Child) is required';
    if (!formData.org_head_id) newErrors.org_head_id = 'Organization head is required';

    if (formData.org_level === 'Child' && !formData.org_parent_id) {
      newErrors.org_parent_id = 'Parent organization is required for Child level';
    }

    if (formData.org_employee_ids.length === 0) {
      newErrors.org_employee_ids = 'At least one employee is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    if (errors[e.target.name]) {
      setErrors(prev => ({ ...prev, [e.target.name]: '' }));
    }
  };

  const handleSelectChange = (name: string, value: string | string[]) => {
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const mutation = useMutation({
    mutationFn: async (payload: any) => {
      if (id) {
        return salesOrgService.updateSalesOrg(id, payload);
      } else {
        return salesOrgService.createSalesOrg(payload);
      }
    },
    onSuccess: async () => {
      clearApiMemoryCache('/api/configapp/tblsalesorganization');
      await queryClient.invalidateQueries({ queryKey: ['salesOrgs'] });
      await queryClient.invalidateQueries({ queryKey: ['salesOrg'] });
      await queryClient.invalidateQueries({ queryKey: ['dropdownSalesOrgs'] });
      toast.success(`Sales Organization ${id ? 'updated' : 'created'} successfully!`);
      navigate('/config/sales-org');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to save Sales Organization.');
      console.error(error);
    }
  });

  const handleSubmit = () => {
    if (validate()) {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '0', 10);
      const payload: any = {
        ...(formData.org_code ? { org_code: formData.org_code } : {}),
        org_name: formData.org_name,
        org_type: formData.org_type ? Number(formData.org_type) : null,
        org_head_id: formData.org_head_id ? Number(formData.org_head_id) : null,
        org_level: formData.org_level === 'Parent' ? 1 : formData.org_level === 'Child' ? 2 : null,
        org_employee_ids: formData.org_employee_ids.join(','),
        com_key: 2147483647,
        created_by: currentUserId,
        last_updated_by: currentUserId,
        created_date: new Date().toISOString(),
        last_updated_date: new Date().toISOString()
      };

      if (formData.org_level === 'Parent') {
        payload.org_parent_id = null;
        payload.sales_organization = null;
      } else {
        payload.org_parent_id = formData.org_parent_id ? Number(formData.org_parent_id) : null;
        payload.sales_organization = formData.org_parent_id ? Number(formData.org_parent_id) : null;
      }

      mutation.mutate(payload);
    } else {
      toast.error("Please fix the validation errors.");
    }
  };

  const currentOrgHeadOptions = employeeOptions;

  return (
    <div className="p-6 space-y-6 dark:bg-slate-950 min-h-screen">
      <div className='flex justify-between items-center'>
        <h1 className="text-2xl font-bold text-slate-700 dark:text-white">
          {id ? 'Edit Sales Organization' : 'Create Sales Organization'}
        </h1>
        <Link to="/config/sales-org" className={cn(buttonVariants({ variant: 'outline' }), 'bg-red-500 text-white')}>
          <ChevronLeft className='mr-2 h-4 w-4' />Back
        </Link>
      </div>

      <div className="border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">Sales Code</label>
            <Input
              name="org_code"
              value={formData.org_code}
              readOnly
              disabled
              placeholder="Auto-generated"
              className="h-9 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm shadow-none text-slate-500 dark:text-slate-400 cursor-not-allowed placeholder:text-slate-400"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">
              Name Of The Sales Organization <span className="text-red-500">*</span>
            </label>
            <Input name="org_name" value={formData.org_name} onChange={handleChange} placeholder="Enter Name Of The Sales Organization" className={cn("dark:bg-slate-800 dark:text-white", errors.org_name ? "border-red-500" : "dark:border-slate-700")} />
            {errors.org_name && <p className="text-xs text-red-500 mt-1">{errors.org_name}</p>}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">
              Organization Type <span className="text-red-500">*</span>
            </label>
            <CustomSearchSelect
              options={orgTypeOptions}
              value={formData.org_type || ""}
              onChange={(val) => handleSelectChange('org_type', val)}
              placeholder="Select Type"
            />
            {errors.org_type && <p className="text-xs text-red-500 mt-1">{errors.org_type}</p>}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">
              Organization Head <span className="text-red-500">*</span>
            </label>
            <CustomSearchSelect
              options={currentOrgHeadOptions}
              value={formData.org_head_id || ""}
              onChange={(val) => handleSelectChange('org_head_id', val)}
              placeholder="-Select-"
              disabled={!formData.org_type}
            />
            {errors.org_head_id && <p className="text-xs text-red-500 mt-1">{errors.org_head_id}</p>}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">
              Parent or Child Organization <span className="text-red-500">*</span>
            </label>
            <CustomSearchSelect
              options={orgLevelOptions}
              value={formData.org_level || ""}
              onChange={(val) => handleSelectChange('org_level', val)}
              placeholder="Select Parent/Child"
            />
            {errors.org_level && <p className="text-xs text-red-500 mt-1">{errors.org_level}</p>}
          </div>
          {formData.org_level === 'Child' && (
            <div className="space-y-2">
              <label className="text-sm font-semibold dark:text-slate-300">
                Parent Organization <span className="text-red-500">*</span>
              </label>
              <CustomSearchSelect
                options={parentOrgOptions}
                value={formData.org_parent_id || ""}
                onChange={(val) => handleSelectChange('org_parent_id', val)}
                placeholder="--Select Parent--"
              />
              {errors.org_parent_id && <p className="text-xs text-red-500 mt-1">{errors.org_parent_id}</p>}
            </div>
          )}
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">
              Employees <span className="text-red-500">*</span>
            </label>
            <CustomMultiSearchSelect
              options={employeeOptions}
              value={formData.org_employee_ids}
              onChange={(val) => handleSelectChange('org_employee_ids', val)}
              placeholder="Select Employees"
            />
            {errors.org_employee_ids && <p className="text-xs text-red-500 mt-1">{errors.org_employee_ids}</p>}
          </div>
        </div>

        <div className='flex justify-center gap-4'>
          <Button onClick={() => navigate('/config/sales-org')} variant="outline" className="w-24">Cancel</Button>
          <Button onClick={handleSubmit} disabled={mutation.isPending} className="bg-primary hover:bg-primary-700 w-24">
            {mutation.isPending ? 'Saving...' : 'Submit'}
          </Button>
        </div>
      </div>
    </div>
  );
}
