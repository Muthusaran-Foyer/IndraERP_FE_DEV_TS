import { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { salesTargetService } from '@/services/config/salesTargetService';

export default function SalesTargetFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = !!id;
  const [formData, setFormData] = useState({
    financialYear: '',
    salesOrganization: '',
    setTarget: '',
    pendingTarget: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: salesOrgsData } = useQuery({
    queryKey: ['salesOrganizationsDropdown'],
    queryFn: () => salesTargetService.getSalesOrganizationsDropdown()
  });

  useEffect(() => {
    if (isEditMode && id) {
      const fetchTarget = async () => {
        try {
          const data = await salesTargetService.getSalesTargetById(id);
          if (data) {
            const targetVal = data.sales_target || data.target_amount || data.target || '';
            const achievedVal = data.achieved_amount || data.achieved || 0;
            const pendingVal = targetVal ? (parseFloat(targetVal) - parseFloat(achievedVal)).toString() : '';

            setFormData({
              financialYear: data.financial_year || data.fy || '',
              salesOrganization: String(data.org_id || data.org || ''),
              setTarget: String(targetVal),
              pendingTarget: String(pendingVal)
            });
          }
        } catch (error) {
          console.error("Error fetching target:", error);
          toast.error("Failed to load target details.");
        }
      };
      fetchTarget();
    }
  }, [id, isEditMode]);

  const salesOrgOptions = useMemo(() => {
    const data = salesOrgsData?.results || salesOrgsData?.data || salesOrgsData || [];
    return Array.isArray(data) ? data.map((org: any) => ({
      label: org.org_name || org.name || String(org.id),
      value: String(org.id)
    })) : [];
  }, [salesOrgsData]);

  const financialYearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years: { label: string; value: string }[] = [];
    for (let i = currentYear - 5; i <= currentYear + 5; i++) {
      years.push({ label: String(i), value: String(i) });
    }
    return years;
  }, []);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.financialYear) newErrors.financialYear = "Financial Year is required";
    if (!formData.salesOrganization) newErrors.salesOrganization = "Sales Organization is required";

    if (!formData.setTarget) {
      newErrors.setTarget = "Target is required";
    } else if (!/^\d+(\.\d{1,2})?$/.test(formData.setTarget)) {
      newErrors.setTarget = "Enter a valid positive number";
    }

    if (formData.pendingTarget && !/^\d+(\.\d{1,2})?$/.test(formData.pendingTarget)) {
      newErrors.pendingTarget = "Enter a valid positive number";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (validate()) {
      try {
        const payload = {
          financial_year: formData.financialYear,
          org_id: formData.salesOrganization,
          sales_target: formData.setTarget,
          // Initialize month targets as 0 as per the payload structure
          st_m1: "0.00", st_m2: "0.00", st_m3: "0.00", st_m4: "0.00",
          st_m5: "0.00", st_m6: "0.00", st_m7: "0.00", st_m8: "0.00",
          st_m9: "0.00", st_m10: "0.00", st_m11: "0.00", st_m12: "0.00"
        };
        if (isEditMode) {
          await salesTargetService.updateSalesTarget(id as string, payload);
          toast.success("Sales target updated successfully!");
        } else {
          await salesTargetService.createSalesTarget(payload);
          toast.success("Sales target created successfully!");
        }
        navigate('/config/sales-target');
      } catch (error) {
        console.error("Error saving sales target:", error);
        toast.error("Failed to save sales target.");
      }
    } else {
      toast.error("Please fill all required fields correctly.");
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => {
      const newData = { ...prev, [field]: value };
      if (field === 'setTarget') {
        newData.pendingTarget = value;
      }
      return newData;
    });
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <div className="p-2 space-y-4 dark:bg-slate-950 min-h-screen">
      <div className='flex justify-between items-center'>
        <h1 className="text-2xl font-bold text-slate-700 dark:text-white">{isEditMode ? "Edit Sales Target" : "Create Sales Target"}</h1>
        <Link to="/config/sales-target" className={cn(buttonVariants({ variant: 'outline' }), 'bg-red-500 hover:bg-red-600 border-0 text-white')}>
          <ChevronLeft className='mr-2 h-4 w-4' />Back
        </Link>
      </div>

      <div className="border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold dark:text-slate-300">Financial Year <span className="text-red-500">*</span></label>
            <CustomSearchSelect
              options={financialYearOptions}
              value={formData.financialYear}
              onChange={(val) => handleChange('financialYear', val)}
              placeholder="Select Financial Year"
            />
            {errors.financialYear && <p className="text-xs text-red-500">{errors.financialYear}</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold dark:text-slate-300">Sales Organization <span className="text-red-500">*</span></label>
            <CustomSearchSelect
              options={salesOrgOptions}
              value={formData.salesOrganization}
              onChange={(val) => handleChange('salesOrganization', val)}
              placeholder="Select Organization"
            />
            {errors.salesOrganization && <p className="text-xs text-red-500">{errors.salesOrganization}</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold dark:text-slate-300">Set Target <span className="text-red-500">*</span></label>
            <Input
              type="text"
              placeholder="Enter Target Amount"
              value={formData.setTarget}
              onChange={(e) => handleChange('setTarget', e.target.value)}
              className={cn("dark:bg-slate-800 dark:border-slate-700 dark:text-white", errors.setTarget && "border-red-500")}
            />
            {errors.setTarget && <p className="text-xs text-red-500">{errors.setTarget}</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold dark:text-slate-300">Pending Target</label>
            <Input
              type="text"
              placeholder="Enter Pending Target"
              value={formData.pendingTarget}
              onChange={(e) => handleChange('pendingTarget', e.target.value)}
              className={cn("dark:bg-slate-800 dark:border-slate-700 dark:text-white", errors.pendingTarget && "border-red-500")}
              disabled
            />
            {errors.pendingTarget && <p className="text-xs text-red-500">{errors.pendingTarget}</p>}
          </div>
        </div>

        <div className='flex justify-center gap-4 pt-4 border-t border-slate-100 dark:border-slate-800'>
          <Button
            variant="outline"
            onClick={() => navigate('/config/sales-target')}
            className="w-24 text-slate-600 dark:text-slate-300"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            className="w-24 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Submit
          </Button>
        </div>
      </div>
    </div>
  );
}
