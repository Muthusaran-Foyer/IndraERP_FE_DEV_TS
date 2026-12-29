import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Calendar as CalendarIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { useNavigate, useParams, NavLink, useLocation } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { PackingList, PackingListItem } from '@/types/trading';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { tradingPackingListService } from '@/services/trading/tradingPackingListService';
import { tradingShipmentService } from '@/services/trading/tradingShipmentService';
import { tradingScheduleService } from '@/services/trading/tradingScheduleService';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

export default function PackingListCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const shipmentData = location.state?.shipmentData;
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();

  const { data: prodData } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts()
  });

  const productsList = useMemo(() => {
    const data = Array.isArray(prodData) ? prodData : prodData?.data || [];
    return data.map((item: any) => ({
      label: item.pr_name || item.name || item.p_name || item.label || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [prodData]);

  const { data: custData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers()
  });

  const customersList = useMemo(() => {
    let data: any[] = [];
    if (Array.isArray(custData)) {
      data = custData;
    } else if (custData?.results) {
      data = custData.results;
    } else if (custData?.data?.results) {
      data = custData.data.results;
    } else if (custData?.data) {
      data = Array.isArray(custData.data) ? custData.data : [];
    }

    return data.map((item: any) => ({
      label: item.label || item.com_name || String(item.value || item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [custData]);

  const [formData, setFormData] = useState<Partial<PackingList>>({
    code: '',
    type: '0',
    date: new Date().toISOString(),
    customerName: '',
    orderNo: '',
    shipmentNo: '',
    remarks: '',
    packingSummary: '',
    items: [
      {
        id: Math.random().toString(36).substr(2, 9),
        sNo: 1,
        articleName: '',
        description: '',
        palletNo: '',
        noOfCones: 0,
        lotNo: '',
        grossWt: 0,
        netWt: 0,
        remarks: ''
      }
    ]
  });

  const { data: orderData } = useQuery({
    queryKey: ['customerOrders', formData.customerName],
    queryFn: () => dropdownService.getCustomerTradingOrderDropdown(formData.customerName!),
    enabled: !!formData.customerName
  });

  const ordersList = useMemo(() => {
    let data: any[] = [];
    if (Array.isArray(orderData)) {
      data = orderData;
    } else if (orderData?.results) {
      data = orderData.results;
    } else if (orderData?.data?.results) {
      data = orderData.data.results;
    } else if (orderData?.data) {
      data = Array.isArray(orderData.data) ? orderData.data : [];
    }

    return data.map((item: any) => ({
      label: item.label || item.so_code || item.order_no || String(item.value || item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [orderData]);

  const { data: shipmentDropdownData } = useQuery({
    queryKey: ['shipments', formData.customerName],
    queryFn: () => dropdownService.getShipmentDropdown(formData.customerName!, 'Trading'),
    enabled: !shipmentData && !!formData.customerName
  });

  const shipmentsList = useMemo(() => {
    let data: any[] = [];
    if (Array.isArray(shipmentDropdownData)) {
      data = shipmentDropdownData;
    } else if (shipmentDropdownData?.results) {
      data = shipmentDropdownData.results;
    } else if (shipmentDropdownData?.data?.results) {
      data = shipmentDropdownData.data.results;
    } else if (shipmentDropdownData?.data) {
      data = Array.isArray(shipmentDropdownData.data) ? shipmentDropdownData.data : [];
    }

    const list = data.map((item: any) => {
      const pk = item.id ?? item.value ?? item.shipment_id ?? item.pk;
      const code = item.shipment_code || item.s_code || item.code || item.label || item.shipment_no || item.sh_code || String(pk || '');
      return {
        label: String(code),
        value: String(pk !== undefined ? pk : code),
        code: String(code),
        pk,
        raw: item
      };
    });

    if (formData.shipmentNo && !list.some((s: any) => String(s.value) === String(formData.shipmentNo) || String(s.label) === String(formData.shipmentNo))) {
      list.unshift({
        label: String(formData.shipmentNo),
        value: String(formData.shipmentNo),
        code: String(formData.shipmentNo),
        pk: null,
        raw: null
      });
    }

    return list;
  }, [shipmentDropdownData, formData.shipmentNo]);

  const [date, setDate] = useState<Date | undefined>(new Date());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasExistingShipmentCode, setHasExistingShipmentCode] = useState(false);

  const { data: editData, isLoading: isEditLoading } = useQuery({
    queryKey: ['packingListDetail', id],
    queryFn: () => tradingPackingListService.getPackingListById(id!),
    enabled: isEdit && !!id,
  });

  useEffect(() => {
    if (editData && isEdit) {
      const data = (editData as any).data || (editData as any).results?.[0] || (Array.isArray(editData) ? editData[0] : editData);
      if (!data) return;

      const customer = data.pl_customer_name || data.pl_customer_id || {};
      const items = data.PD_PIDinTblPackingListTrading || [];

      setFormData(prev => ({
        ...prev,
        code: data.pl_code || '',
        type: data.pl_type !== undefined ? String(data.pl_type) : '0',
        date: data.pl_date ? new Date(data.pl_date).toISOString() : new Date().toISOString(),
        customerName: String(typeof customer === 'object' ? (customer.id || '') : (customer || '')),
        orderNo: String(typeof data.pl_order_no === 'object' && data.pl_order_no !== null ? (data.pl_order_no.id || '') : (data.pl_order_no || '')),
        shipmentNo: data.pl_shipment_code || data.pl_shipment_no || '',
        remarks: data.pl_remarks || '',
        packingSummary: data.pl_packing_summary || '',
        items: items.length > 0 ? items.map((item: any, idx: number) => ({
          id: item.id?.toString() || Math.random().toString(36).substr(2, 9),
          sNo: idx + 1,
          articleName: String(typeof item.pd_article_no === 'object' && item.pd_article_no !== null ? item.pd_article_no.id : (item.pd_article_no || item.pd_item_code?.id || item.pd_item_code || '')),
          description: item.pd_design_no || item.pd_description || '',
          palletNo: item.pd_no_of_pieces || item.pallet_no || '',
          noOfCones: parseFloat(item.pd_packing_units) || parseFloat(item.quantity) || parseFloat(item.packages) || parseFloat(item.no_of_cones) || 0,
          lotNo: item.pd_lot_no || item.lot_no || '',
          grossWt: parseFloat(item.pd_gwtin_kgs) || parseFloat(item.gross_wt_kg) || 0,
          netWt: parseFloat(item.pd_nwtin_kgs) || parseFloat(item.net_wt_kg) || 0,
          remarks: item.pd_remarks || item.remarks || ''
        })) : [{
          id: '1',
          sNo: 1,
          articleName: '',
          description: '',
          palletNo: 0,
          noOfCones: 0,
          lotNo: '',
          grossWt: 0,
          netWt: 0,
          remarks: ''
        }]
      }));

      if (data.pl_date) {
        setDate(new Date(data.pl_date));
      }
      
      if (data.pl_shipment_code || data.pl_shipment_no) {
        setHasExistingShipmentCode(true);
      }
    }
  }, [editData, isEdit]);

  useEffect(() => {
    if (shipmentData && !isEdit) {
      tradingShipmentService.getShipmentById(shipmentData.id).then((res: any) => {
        const fullShipment = res.data || res.results?.[0] || (Array.isArray(res) ? res[0] : res);
        if (!fullShipment) return;

        const customerId = fullShipment.s_cust_sup?.id || fullShipment.s_cust_sup || '';
        const orderId = fullShipment.s_order_id?.id || fullShipment.s_order_id || fullShipment.s_order_code?.id || fullShipment.s_trading_order_id?.id || fullShipment.s_trading_order_id || fullShipment.s_order_code || '';
        const shipmentItems = fullShipment.TblShipmentDetailsTrading || fullShipment.SD_SIDinTblShipmentDetailsTrading || fullShipment.shipment_details || [];

        setFormData(prev => ({
          ...prev,
          customerName: customerId ? String(customerId) : '',
          orderNo: orderId ? String(orderId) : '',
          shipmentNo: fullShipment.s_code || String(fullShipment.id || ''),
          items: shipmentItems.length > 0 ? shipmentItems.map((item: any, idx: number) => ({
            id: item.id?.toString() || Math.random().toString(36).substr(2, 9),
            sNo: idx + 1,
            articleName: String(item.sd_product_id?.id || item.sd_product_id || item.sd_article_no?.id || item.sd_article_no || item.product_id || ''),
            description: item.sd_product_id_details?.p_name || item.sd_product_id?.product_name || item.sd_product_id?.p_name || item.sd_design_no || item.sd_description || item.design_no || '',
            palletNo: parseFloat(item.sd_quantity || item.sd_qty || item.sd_packing_units) || 0,
            noOfCones: 0,
            lotNo: item.sd_lot_no || '',
            grossWt: parseFloat(item.sd_gwtin_kgs) || 0,
            netWt: parseFloat(item.sd_nwtin_kgs) || 0,
            remarks: item.sd_remarks || item.remarks || ''
          })) : prev.items
        }));
      }).catch(err => console.error("Error fetching full shipment details:", err));
    }
  }, [shipmentData, isEdit]);

  const isLoading = isEditLoading;

  const handleRemoveItem = (index: number) => {
    if ((formData.items?.length || 0) <= 1) return;
    setFormData(prev => {
      const newItems = prev.items?.filter((_, i) => i !== index).map((item, i) => ({
        ...item,
        sNo: i + 1
      }));
      return { ...prev, items: newItems };
    });
  };

  const handleItemChange = (index: number, field: keyof PackingListItem, value: any) => {
    setFormData(prev => {
      const newItems = [...(prev.items || [])];
      let sanitizedValue = value;
      if (field === 'noOfCones' || field === 'grossWt' || field === 'netWt') {
        const num = parseFloat(value);
        sanitizedValue = isNaN(num) ? 0 : Math.max(0, num);
      }
      newItems[index] = { ...newItems[index], [field]: sanitizedValue };
      if (field === 'articleName') {
        const fullProducts = Array.isArray(prodData) ? prodData : prodData?.data || [];
        const prodObj = fullProducts.find((p: any) => String(p.id) === String(value) || p.p_code === value);
        if (prodObj && !newItems[index].description) {
          newItems[index].description = prodObj.p_name || prodObj.name || prodObj.p_description || '';
        }
      }
      return { ...prev, items: newItems };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.type || !formData.date || !formData.customerName || !formData.orderNo || !formData.remarks) {
      toast.error('Please fill all required fields in the header (marked with *).');
      return;
    }

    if (!formData.items || formData.items.length === 0) {
      toast.error('Please add at least one packing list item.');
      return;
    }

    const hasInvalidItems = formData.items.some(item => !item.articleName);
    if (hasInvalidItems) {
      toast.error('Please select an Article No for all items.');
      return;
    }

    const hasNegativeValues = formData.items.some(item => 
      (Number(item.grossWt) || 0) < 0 || 
      (Number(item.noOfCones) || 0) < 0 || 
      (Number(item.netWt) || 0) < 0
    );
    if (hasNegativeValues) {
      toast.error('Gros wt(Kgs), Packing Units, and Net wt(Kgs) cannot be negative.');
      return;
    }

    const selectedShipment = shipmentsList.find(s => String(s.value) === String(formData.shipmentNo) || String(s.label) === String(formData.shipmentNo));
    const shipmentCodeToSubmit = selectedShipment ? (selectedShipment.code || selectedShipment.label) : formData.shipmentNo;

    const payload = {
      pl_code: formData.code,
      pl_type: formData.type ? parseInt(formData.type, 10) : 0,
      pl_date: formData.date ? new Date(formData.date).toISOString() : null,
      pl_customer_id: formData.customerName ? parseInt(formData.customerName, 10) : null,
      pl_order_no: formData.orderNo ? parseInt(formData.orderNo, 10) : null,
      pl_shipment_code: shipmentCodeToSubmit,
      pl_remarks: formData.remarks,
      pl_summary: formData.packingSummary,
      pl_status: 'Draft',
      created_by: null,
      created_date: new Date().toISOString(),
      last_updated_by: null,
      last_updated_date: new Date().toISOString(),
      deleted: false,
      deleted_by: null,
      deleted_date: null,
      is_invoice_created: false,
      PD_PIDinTblPackingListTrading: formData.items.map(item => ({
        id: (item.id && !item.id.toString().includes('.')) ? item.id : undefined,
        pd_article_no: item.articleName,
        pd_design_no: item.description ? item.description.substring(0, 55) : null,
        pd_gwtin_kgs: item.grossWt,
        pd_individual_piece_length: null,
        pd_lot_no: item.lotNo || null,
        pd_no_of_cones: null,
        pd_no_of_pieces: item.palletNo,
        pd_nwtin_kgs: item.netWt,
        pd_packing_units: item.noOfCones,
        pd_pallet_no: null,
        pd_product_id: null,
        pd_remarks: item.remarks,
        pd_total_meters: null
      }))
    };

    try {
      setIsSubmitting(true);
      if (isEdit && id) {
        await tradingPackingListService.updatePackingList(id, payload);
        toast.success('Packing list updated successfully');
      } else {
        await tradingPackingListService.createPackingList(payload);
        toast.success('Packing list created successfully');
      }

      // Update the shipment to indicate packing list is created
      if (formData.shipmentNo) {
        try {
          const selectedShipment = shipmentsList.find(s => String(s.value) === String(formData.shipmentNo) || String(s.label) === String(formData.shipmentNo));
          const shipmentCodeToSubmit = selectedShipment ? (selectedShipment.code || selectedShipment.label) : formData.shipmentNo;
          const shipmentPkToSubmit = selectedShipment?.pk || (shipmentData && shipmentData.id);

          if (shipmentPkToSubmit) {
            console.log("Patching shipment by id:", shipmentPkToSubmit);
            await tradingShipmentService.updateShipment(shipmentPkToSubmit, { is_packing_list_created: true });
          } else {
            console.log("Patching shipment by s_code directly:", shipmentCodeToSubmit);
            await tradingShipmentService.updateShipmentBySCode(shipmentCodeToSubmit, { is_packing_list_created: true });
          }
        } catch (statusErr) {
          console.error('Failed to update shipment status:', statusErr);
        }
      }

      navigate(shipmentData ? '/trading/shipment-details' : '/trading/packing-list');
    } catch (error: any) {
      console.error('Error saving packing list:', error);
      toast.error(error?.response?.data?.message || error?.message || 'Failed to save packing list');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-4 pb-20 p-4 bg-slate-50/30 min-h-screen text-left"
    >
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs font-bold uppercase">
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/packing-list">Packing List</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit Packing List' : 'Create Packing List'}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <Save className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Packing List' : 'Create Packing List'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(shipmentData ? '/trading/shipment-details' : '/trading/packing-list')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to List
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="gap-2 h-9 text-white text-sm px-5 shadow-sm font-bold uppercase tracking-wider"
            style={{ backgroundColor: primaryColor }}
          >
            {isSubmitting ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isEdit ? 'Save Changes' : 'Save Packing List'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Save className="h-5 w-5" style={{ color: primaryColor }} /> Packing List Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-x-4 gap-y-4">
              <div className="space-y-1.5 text-left">
                <Label htmlFor="code" className="text-[13px] font-semibold text-slate-700">Packing List Code</Label>
                <Input
                  id="code"
                  placeholder="Auto Generated"
                  className="h-9 bg-slate-100 border-slate-200 text-sm shadow-none text-slate-500 cursor-not-allowed"
                  value={formData.code}
                  readOnly
                  disabled
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="type" className="text-[13px] font-semibold text-slate-700">Packing list Type <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  value={formData.type}
                  onChange={(val) => setFormData(prev => ({ ...prev, type: val }))}
                  placeholder="Select type"
                  options={[
                    { value: "0", label: "Yarn" },
                    { value: "1", label: "Fabric" },
                    { value: "2", label: "Finished Items" }
                  ]}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Date <span className="text-red-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={<Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-sm shadow-none" />}>
                    {date ? format(date, "dd/MM/yyyy") : <span>Pick a date</span>}
                    <CalendarIcon className="mr-2 h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={(d) => {
                        setDate(d);
                        setFormData(prev => ({ ...prev, date: d?.toISOString() || new Date().toISOString() }));
                      }}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="customerName" className="text-[13px] font-semibold text-slate-700">Customer Name <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  value={formData.customerName}
                  onChange={(val) => setFormData(prev => ({ ...prev, customerName: val, orderNo: '', shipmentNo: '' }))}
                  placeholder="-Select-"
                  options={customersList}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="orderNo" className="text-[13px] font-semibold text-slate-700">Order No <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  value={formData.orderNo}
                  onChange={(val) => {
                    setFormData(prev => ({ ...prev, orderNo: val, shipmentNo: '' }));
                  }}
                  placeholder="Select an Option"
                  options={ordersList}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="shipmentNo" className="text-[13px] font-semibold text-slate-700">Shipment No</Label>
                {!shipmentData && !hasExistingShipmentCode ? (
                  <CustomSearchSelect
                    value={formData.shipmentNo}
                    onChange={async (val) => {
                      setFormData(prev => ({ ...prev, shipmentNo: val }));
                      if (val) {
                        try {
                          const matchedShipment = shipmentsList.find((s: any) => String(s.value) === String(val) || String(s.label) === String(val));
                          const shipmentId = matchedShipment?.pk || matchedShipment?.raw?.id || matchedShipment?.raw?.shipment_id || val;

                          const unpackDetail = (res: any) => {
                            if (!res) return null;
                            let d = res?.data !== undefined ? res.data : res;
                            if (d?.results && Array.isArray(d.results)) return d.results[0] || null;
                            if (Array.isArray(d)) return d[0] || null;
                            return d;
                          };

                          let shipmentDetails: any = null;
                          try {
                            const res: any = await queryClient.fetchQuery({
                              queryKey: ['shipmentDetailDropdown', shipmentId],
                              queryFn: () => dropdownService.getShipmentDetail('Trading', shipmentId)
                            });
                            shipmentDetails = unpackDetail(res);
                          } catch (e) {
                            console.warn('dropdownService.getShipmentDetail failed', e);
                          }

                          if (!shipmentDetails || (!shipmentDetails.TblShipmentDetailsTrading && !shipmentDetails.SD_SIDinTblShipmentDetailsTrading && !shipmentDetails.shipment_details && !shipmentDetails.items)) {
                            try {
                              const res: any = await queryClient.fetchQuery({
                                queryKey: ['shipmentDetailFull', shipmentId],
                                queryFn: () => tradingShipmentService.getShipmentById(shipmentId)
                              });
                              const fetched = unpackDetail(res);
                              if (fetched) {
                                shipmentDetails = fetched;
                              }
                            } catch (e) {
                              console.warn('tradingShipmentService.getShipmentById failed', e);
                            }
                          }

                          if (shipmentDetails) {
                            const shipmentItems = shipmentDetails.TblShipmentDetailsTrading ||
                              shipmentDetails.SD_SIDinTblShipmentDetailsTrading ||
                              shipmentDetails.shipment_details ||
                              shipmentDetails.items ||
                              [];

                            if (Array.isArray(shipmentItems) && shipmentItems.length > 0) {
                              const mappedItems: PackingListItem[] = shipmentItems.map((item: any, idx: number) => {
                                const productId = typeof item.sd_product_id === 'object' && item.sd_product_id !== null ? item.sd_product_id.id : (item.sd_product_id || item.sd_article_no?.id || item.sd_article_no || item.product_id || item.product || '');
                                const articleName = productId ? String(productId) : '';

                                const productObj = item.sd_product_id_details || (typeof item.sd_product_id === 'object' ? item.sd_product_id : {});
                                const productName = productObj.p_name || productObj.product_name || productObj.pr_name || item.product_name || item.p_name || '';
                                const description = String(productName || item.sd_design_no || item.sd_description || item.design_no || item.description || '');
                                const rawQty = parseFloat(item.sd_quantity || item.sd_qty || item.sd_packing_units || item.quantity) || 0;
                                const schedQty = parseFloat(item.sd_scheduled_quantity || 0) || 0;
                                const palletNo = String(rawQty > 0 ? rawQty : schedQty);
                                const noOfCones = parseFloat(item.sd_no_of_cones || item.no_of_cones || item.packages || '0') || 0;
                                const lotNo = String(item.sd_lot_no || item.lot_no || '');
                                const grossWt = parseFloat(item.sd_gwtin_kgs || item.gross_wt_kg || item.gross_wt || '0') || 0;
                                const netWt = parseFloat(item.sd_nwtin_kgs || item.net_wt_kg || item.net_wt || '0') || 0;
                                const remarks = String(item.sd_remarks || item.remarks || '');

                                return {
                                  id: String(item.id ?? Math.random().toString(36).substr(2, 9)),
                                  sNo: idx + 1,
                                  articleName,
                                  description,
                                  palletNo,
                                  noOfCones,
                                  lotNo,
                                  grossWt,
                                  netWt,
                                  remarks
                                };
                              });

                              const rawOrderRef = shipmentDetails.s_order_id?.id || shipmentDetails.s_order_id || shipmentDetails.s_trading_order_id?.id || shipmentDetails.s_trading_order_id || shipmentDetails.order_id || '';
                              const rawOrderCode = shipmentDetails.s_order_code?.so_code || (typeof shipmentDetails.s_order_code === 'string' ? shipmentDetails.s_order_code : '') || shipmentItems[0]?.order_no || '';
                              const matchedOrder = ordersList.find((o: any) =>
                                (rawOrderRef && String(o.value) === String(rawOrderRef)) ||
                                (rawOrderCode && String(o.label).toUpperCase() === String(rawOrderCode).toUpperCase())
                              );
                              const resolvedOrderNo = matchedOrder ? String(matchedOrder.value) : (rawOrderRef ? String(rawOrderRef) : '');

                              setFormData(prev => ({
                                ...prev,
                                items: mappedItems,
                                orderNo: prev.orderNo || resolvedOrderNo
                              }));
                              toast.success(`Loaded ${mappedItems.length} product(s) from shipment.`);
                            } else {
                              toast.warning('No items found in the selected shipment.');
                            }
                          }
                        } catch (err) {
                          console.error("Failed to fetch shipment details", err);
                        }
                      }
                    }}
                    placeholder={formData.customerName ? "Select Shipment" : "Select Customer first"}
                    disabled={!formData.customerName}
                    options={shipmentsList}
                  />
                ) : (
                  <Input
                    id="shipmentNo"
                    placeholder=""
                    className="h-9 bg-slate-100 border-slate-200 text-sm shadow-none text-slate-500 cursor-not-allowed"
                    value={formData.shipmentNo}
                    readOnly
                    disabled
                  />
                )}
              </div>

              <div className="col-span-1 md:col-span-2 space-y-1.5 text-left">
                <Label htmlFor="remarks" className="text-[13px] font-semibold text-slate-700">Remarks <span className="text-red-500">*</span></Label>
                <Input
                  id="remarks"
                  placeholder="Enter remarks"
                  className="h-9 border-slate-200 bg-white text-sm shadow-none"
                  value={formData.remarks}
                  onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                />
              </div>

              <div className="col-span-1 md:col-span-4 space-y-1.5 text-left">
                <Label htmlFor="packingSummary" className="text-[13px] font-semibold text-slate-700">Packing Summary</Label>
                <Textarea
                  id="packingSummary"
                  placeholder="List out the Packing List Summary"
                  className="min-h-[100px] border-slate-200 bg-white text-sm shadow-none resize-none"
                  value={formData.packingSummary}
                  onChange={(e) => setFormData(prev => ({ ...prev, packingSummary: e.target.value }))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Details Table */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Save className="h-5 w-5" style={{ color: primaryColor }} /> Packing List Details
            </CardTitle>
          </CardHeader>

          <CardContent className="p-0">
            {/* Mobile View (<md) */}
            <div className="block md:hidden p-3 space-y-3">
              {formData.items?.map((item, index) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="font-bold text-xs text-slate-700 dark:text-slate-300 font-mono">
                      Item #{item.sNo || index + 1}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={(formData.items?.length || 0) <= 1}
                      title={(formData.items?.length || 0) <= 1 ? "At least one item is required" : "Delete item"}
                      className={cn(
                        "h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-400"
                      )}
                      onClick={() => handleRemoveItem(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Article Name */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Article Name
                    </label>
                    <CustomSearchSelect
                      value={item.articleName}
                      onChange={(val) => {
                        handleItemChange(index, 'articleName', val);
                        const selectedProduct = (Array.isArray(prodData) ? prodData : prodData?.data || []).find((p: any) => String(p.id) === String(val) || String(p.value) === String(val));
                        if (selectedProduct) {
                          const name = selectedProduct.pr_name || selectedProduct.name || selectedProduct.p_name || selectedProduct.label;
                          if (name) {
                            handleItemChange(index, 'description', name);
                          }
                        }
                      }}
                      placeholder="-Select-"
                      options={productsList}
                    />
                  </div>

                  {/* Description */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Description</label>
                    <Input
                      className="h-9 bg-white border-slate-200 text-sm shadow-none"
                      value={item.description}
                      onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                      placeholder="Description"
                      maxLength={55}
                    />
                  </div>

                  {/* No. of Pieces & Packing Units */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">No. of Pieces</label>
                      <Input
                        className="h-9 bg-white border-slate-200 text-sm shadow-none text-center"
                        value={item.palletNo}
                        onChange={(e) => handleItemChange(index, 'palletNo', e.target.value)}
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Packing Units</label>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        className="h-9 bg-white border-slate-200 text-sm shadow-none text-center"
                        value={item.noOfCones}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                        }}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          handleItemChange(index, 'noOfCones', isNaN(val) ? 0 : Math.max(0, val));
                        }}
                        placeholder="0"
                      />
                    </div>
                  </div>

                  {/* Gross Wt & Net Wt */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Gross wt(Kgs)</label>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2"
                        value={item.grossWt}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                        }}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          handleItemChange(index, 'grossWt', isNaN(val) ? 0 : Math.max(0, val));
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Net wt(Kgs)</label>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2"
                        value={item.netWt}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                        }}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          handleItemChange(index, 'netWt', isNaN(val) ? 0 : Math.max(0, val));
                        }}
                      />
                    </div>
                  </div>

                  {/* Remarks */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Remarks</label>
                    <Input
                      className="h-9 bg-white border-slate-200 text-sm shadow-none"
                      value={item.remarks}
                      onChange={(e) => handleItemChange(index, 'remarks', e.target.value)}
                      placeholder="Remarks"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop View (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <Table className="table-fixed w-full min-w-[1320px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b-slate-200">
                    <TableHead className="w-16 px-4 py-3 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">S.No</TableHead>
                    <TableHead className="w-40 px-4 py-3 text-xs font-semibold text-slate-600">Article Name</TableHead>
                    <TableHead className="min-w-[200px] px-4 py-3 text-xs font-semibold text-slate-600">Description</TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600 text-center">No. of Pieces</TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600 text-center">Packing Units</TableHead>
                    <TableHead className="w-28 text-right px-4 py-3 text-xs font-semibold text-slate-600">Gros wt(Kgs)</TableHead>
                    <TableHead className="w-28 text-right px-4 py-3 text-xs font-semibold text-slate-600">Net wt(Kgs)</TableHead>
                    <TableHead className="min-w-[150px] px-4 py-3 text-xs font-semibold text-slate-600">Remarks</TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-xs font-semibold text-slate-600">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {formData.items?.map((item, index) => (
                    <TableRow key={item.id} className="group hover:bg-slate-50/80 dark:bg-slate-800/60/30 border-b border-slate-100 last:border-0 transition-colors">
                      <TableCell className="px-4 py-3 text-sm text-slate-400 font-medium text-center border-r border-slate-100 bg-slate-50/30 group-hover:bg-slate-50/50 w-[250px] max-w-[250px]">
                        {item.sNo}
                      </TableCell>
                      <TableCell className="p-3">
                        <CustomSearchSelect
                          value={item.articleName}
                          onChange={(val) => {
                            handleItemChange(index, 'articleName', val);
                            const selectedProduct = (Array.isArray(prodData) ? prodData : prodData?.data || []).find((p: any) => String(p.id) === String(val) || String(p.value) === String(val));
                            if (selectedProduct) {
                              const name = selectedProduct.pr_name || selectedProduct.name || selectedProduct.p_name || selectedProduct.label;
                              if (name) {
                                handleItemChange(index, 'description', name);
                              }
                            }
                          }}
                          placeholder="-Select-"
                          options={productsList}
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          className="h-9 bg-white border-slate-200 text-sm shadow-none"
                          value={item.description}
                          onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                          placeholder="Description"
                          maxLength={55}
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="h-9 bg-white border-slate-200 text-sm shadow-none text-center"
                          value={item.palletNo}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleItemChange(index, 'palletNo', isNaN(val) ? 0 : Math.max(0, val));
                          }}
                          placeholder="0"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="h-9 bg-white border-slate-200 text-sm shadow-none text-center"
                          value={item.noOfCones}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleItemChange(index, 'noOfCones', isNaN(val) ? 0 : Math.max(0, val));
                          }}
                          placeholder="0"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4"
                          value={item.grossWt}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleItemChange(index, 'grossWt', isNaN(val) ? 0 : Math.max(0, val));
                          }}
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4"
                          value={item.netWt}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleItemChange(index, 'netWt', isNaN(val) ? 0 : Math.max(0, val));
                          }}
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          className="h-9 bg-white border-slate-200 text-sm shadow-none"
                          value={item.remarks}
                          onChange={(e) => handleItemChange(index, 'remarks', e.target.value)}
                        />
                      </TableCell>
                      <TableCell className="text-center p-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={(formData.items?.length || 0) <= 1}
                          title={(formData.items?.length || 0) <= 1 ? "At least one item is required" : "Delete item"}
                          className={cn(
                            "h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-400"
                          )}
                          onClick={() => handleRemoveItem(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </form>
    </motion.div>
  );
}
