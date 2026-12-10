import re

# 1. Update storeServices.ts to add getShipmentsByCustomer to storeShipmentService
services_path = r'src/services/store/storeServices.ts'
with open(services_path, 'r', encoding='utf-8') as f:
    s_content = f.read()

target_shipment_service = '''export const storeShipmentService = {
  ...baseShipmentService,
  create: async (data: any): Promise<any> => {
    return baseShipmentService.create({
      ...data,
      d_supplier_schedule_id: null
    });
  },'''

new_shipment_service = '''export const storeShipmentService = {
  ...baseShipmentService,
  create: async (data: any): Promise<any> => {
    return baseShipmentService.create({
      ...data,
      d_supplier_schedule_id: null
    });
  },

  getShipmentsByCustomer: async (customerId: string | number): Promise<any[]> => {
    if (!customerId || customerId === '0' || customerId === '') return [];
    
    // Try 1: storeapp dedicated filter/dropdown endpoints
    try {
      const res: any = await apiClient.get(`/api/storeapp/tbldespatchheaderstore/dropdown/${customerId}/`);
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) return list;
    } catch {}

    try {
      const res: any = await apiClient.get(`/api/storeapp/tbldespatchheaderstore/filter/`, {
        params: { customer_id: customerId, d_customer_id: customerId }
      });
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) return list;
    } catch {}

    try {
      const res: any = await apiClient.get(`/api/storeapp/tbldespatchheaderstore/`, {
        params: { customer_id: customerId, d_customer_id: customerId }
      });
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) return list;
    } catch {}

    // Try 2: agencyapp shipments dropdown with Store module_type
    try {
      const res: any = await apiClient.get('/api/agencyapp/dropdown/shipments/', {
        params: { customer_id: customerId, module_type: 'Store' }
      });
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) return list;
    } catch {}

    // Try 3: fallback to fetching shipments list and filtering by customer ID
    try {
      const allRes: any = await apiClient.get('/api/storeapp/tbldespatchheaderstore/additional/');
      const allList = Array.isArray(allRes) ? allRes : (allRes?.data?.results || allRes?.results || allRes?.data || []);
      if (Array.isArray(allList) && allList.length > 0) {
        const filtered = allList.filter((item: any) => {
          const cId = item.d_customer_id?.id ?? item.d_customer_id ?? item.customer_id?.id ?? item.customer_id;
          return String(cId) === String(customerId);
        });
        if (filtered.length > 0) return filtered;
      }
    } catch {}

    return [];
  },'''

if target_shipment_service in s_content:
    s_content = s_content.replace(target_shipment_service, new_shipment_service)
    with open(services_path, 'w', encoding='utf-8') as f:
        f.write(s_content)
    print('storeServices.ts updated with getShipmentsByCustomer')
else:
    print('Warning: target_shipment_service not found in storeServices.ts')

# 2. Update OneManyInvoiceCreatePage.tsx
page_path = r'src/views/store/OneManyInvoice/OneManyInvoiceCreatePage.tsx'
with open(page_path, 'r', encoding='utf-8') as f:
    p_content = f.read()

# Update shipment fetching useEffect
old_shipment_effect = '''  // Fetch shipments on mount or when customer changes
  useEffect(() => {
    setIsLoadingShipments(true);
    const params: any = { module_type: 'Store' };
    if (watchCustomerName) {
      params.customer_id = watchCustomerName;
    }
    apiClient.get('/api/agencyapp/dropdown/shipments/', { params })
      .then((res: any) => {
        const list = Array.isArray(res) ? res : (res?.results || res?.data?.results || res?.data || []);
        const mapped = list.map((s: any) => {
          const pk = s.id ?? s.value ?? s.d_id ?? s.shipment_id ?? s.pk;
          const code = s.d_code || s.code || s.s_code || s.shipment_code || s.label || String(pk || '');
          const numericPk = (pk && !isNaN(Number(pk))) ? Number(pk) : (parseInt(String(code).replace(/\\D+/g, ''), 10) || null);
          return {
            label: String(code),
            value: String(code),
            pk: numericPk,
            code: String(code),
            raw: s
          };
        });

        const currentVal = watch('shipmentCode');
        if (currentVal && !mapped.some((m: any) => String(m.value) === String(currentVal) || m.label === String(currentVal))) {
          const digits = String(currentVal).replace(/\\D+/g, '');
          mapped.unshift({
            label: String(currentVal),
            value: String(currentVal),
            pk: digits ? parseInt(digits, 10) : null,
            code: String(currentVal),
            raw: null
          });
        }
        setShipmentOptions(mapped);
      })
      .catch(() => {
        storeShipmentService.getAll(1, {}).then((res: any) => {
          const list = res?.results || res?.data?.results || (Array.isArray(res) ? res : []);
          const mapped = list.map((s: any) => {
            const pk = s.id ?? s.value ?? s.d_id ?? s.shipment_id ?? s.pk;
            const code = s.d_code || s.code || s.s_code || s.label || String(pk || '');
            const numericPk = (pk && !isNaN(Number(pk))) ? Number(pk) : (parseInt(String(code).replace(/\\D+/g, ''), 10) || null);
            return {
              label: String(code),
              value: String(code),
              pk: numericPk,
              code: String(code),
              raw: s
            };
          });
          const currentVal = watch('shipmentCode');
          if (currentVal && !mapped.some((m: any) => String(m.value) === String(currentVal) || m.label === String(currentVal))) {
            const digits = String(currentVal).replace(/\\D+/g, '');
            mapped.unshift({
              label: String(currentVal),
              value: String(currentVal),
              pk: digits ? parseInt(digits, 10) : null,
              code: String(currentVal),
              raw: null
            });
          }
          setShipmentOptions(mapped);
        }).catch(() => setShipmentOptions([]));
      })
      .finally(() => setIsLoadingShipments(false));
  }, [watchCustomerName]);'''

new_shipment_effect = '''  // Fetch shipments whenever customer changes
  useEffect(() => {
    if (!watchCustomerName) {
      setShipmentOptions([]);
      setIsLoadingShipments(false);
      return;
    }

    setIsLoadingShipments(true);
    storeShipmentService.getShipmentsByCustomer(watchCustomerName)
      .then((res: any) => {
        const list = Array.isArray(res) ? res : (res?.data?.results || res?.results || res?.data || []);
        const mapped = list.map((s: any) => {
          const pk = s.id ?? s.value ?? s.d_id ?? s.shipment_id ?? s.pk;
          const code = s.d_code || s.code || s.s_code || s.shipment_code || s.label || String(pk || '');
          const numericPk = (pk && !isNaN(Number(pk))) ? Number(pk) : (parseInt(String(code).replace(/\\D+/g, ''), 10) || null);
          const orderCode = s.d_order_id?.so_code || s.order_code || s.order?.so_code || '';
          const datePart = s.d_despatch_date ? ` (${s.d_despatch_date.split('T')[0]})` : '';
          const orderPart = orderCode ? ` - ${orderCode}` : '';
          return {
            label: `${code}${orderPart}${datePart}`,
            value: String(code || pk),
            pk: numericPk,
            code: String(code),
            raw: s
          };
        });

        const currentVal = watch('shipmentCode');
        if (currentVal && !mapped.some((m: any) => String(m.value) === String(currentVal) || m.code === String(currentVal))) {
          const digits = String(currentVal).replace(/\\D+/g, '');
          mapped.unshift({
            label: String(currentVal),
            value: String(currentVal),
            pk: digits ? parseInt(digits, 10) : null,
            code: String(currentVal),
            raw: null
          });
        }
        setShipmentOptions(mapped);
      })
      .catch((err) => {
        console.error('Failed to load customer despatches', err);
        setShipmentOptions([]);
      })
      .finally(() => setIsLoadingShipments(false));
  }, [watchCustomerName]);'''

if old_shipment_effect in p_content:
    p_content = p_content.replace(old_shipment_effect, new_shipment_effect)
    print('Updated shipment fetching useEffect')
else:
    print('Warning: old_shipment_effect not found')

# Update handleDespatchChange
# Find from 'const handleDespatchChange = async (despatchVal: string) => {' to 'const watchTotalMeters ='
despatch_start = p_content.find('  const handleDespatchChange = async (despatchVal: string) => {')
despatch_end = p_content.find('  const watchTotalMeters = watch(\'totalMeters\') || 0;')

if despatch_start != -1 and despatch_end != -1:
    new_despatch_function = '''  const handleDespatchChange = async (despatchVal: string) => {
    setValue('shipmentCode', despatchVal);
    if (!despatchVal) {
      setSelectedDespatchPk(null);
      return;
    }

    try {
      const matchedShipment = shipmentOptions.find((s: any) => 
        String(s.value) === String(despatchVal) || 
        s.label === despatchVal || 
        s.code === despatchVal ||
        String(s.pk) === String(despatchVal)
      );

      const codeStr = matchedShipment?.code || matchedShipment?.label?.split(' ')[0] || despatchVal;
      setValue('shipmentCode', codeStr);

      let pk: number | null = matchedShipment?.pk || (matchedShipment?.value && !isNaN(Number(matchedShipment.value)) ? Number(matchedShipment.value) : null);
      if (!pk) {
        const digits = String(codeStr).replace(/\\D+/g, '');
        if (digits) {
          const parsed = parseInt(digits, 10);
          if (!isNaN(parsed) && parsed > 0) pk = parsed;
        }
      }
      if (pk) {
        setSelectedDespatchPk(pk);
      }

      let d: any = null;
      const queryId = pk || codeStr;

      // 1. Try storeShipmentService.getById
      try {
        const res = await storeShipmentService.getById(String(queryId));
        const data = res?.data !== undefined ? res.data : res;
        d = Array.isArray(data) ? data[0] : (data?.results ? data.results[0] : data);
      } catch (e) {
        console.warn('storeShipmentService.getById failed', e);
      }

      // 2. Try direct filter by d_code
      if (!d && codeStr) {
        try {
          const filterRes: any = await apiClient.get('/api/storeapp/tbldespatchheaderstore/filter/', {
            params: { d_code: codeStr }
          });
          const list = filterRes?.results || filterRes?.data?.results || filterRes?.data || (Array.isArray(filterRes) ? filterRes : []);
          if (Array.isArray(list) && list.length > 0) d = list[0];
        } catch (e) {
          console.warn('Filter by d_code failed', e);
        }
      }

      // 3. Fallback to raw object from dropdown if available
      if (!d && matchedShipment?.raw) {
        d = matchedShipment.raw;
      }

      if (d) {
        const resolvedPk = Number(d.id || d.d_id || d.shipment_id || pk);
        if (!isNaN(resolvedPk) && resolvedPk > 0) {
          setSelectedDespatchPk(resolvedPk);
        }

        // Fetch linked store order
        const rawOrderRef = d.d_order_id ?? d.order_id ?? d.order;
        let linkedOrder: any = (typeof rawOrderRef === 'object' && rawOrderRef !== null && (rawOrderRef.agen_trad_po_idFROMTblMasterOrderStore || rawOrderRef.items || rawOrderRef.details)) ? rawOrderRef : null;
        const orderIdOrCode = typeof rawOrderRef === 'object' && rawOrderRef !== null ? (rawOrderRef.id || rawOrderRef.mo_id || rawOrderRef.order_id || rawOrderRef.so_code) : rawOrderRef;

        if (orderIdOrCode) {
          try {
            const ordRes = await storeOrderService.getById(orderIdOrCode);
            const ordData = ordRes?.data || ordRes;
            const fetchedOrd = Array.isArray(ordData) ? ordData[0] : (ordData?.results ? ordData.results[0] : ordData);
            if (fetchedOrd && !Array.isArray(fetchedOrd)) {
              linkedOrder = { ...fetchedOrd, ...(linkedOrder || {}) };
            }
          } catch (e) {
            console.warn('Could not fetch linked store order via storeOrderService.getById', e);
          }

          if (!linkedOrder || (!linkedOrder.agen_trad_po_idFROMTblMasterOrderStore && !linkedOrder.items)) {
            try {
              const directOrd: any = await apiClient.get(`/api/storeapp/tblmasterorderstore/${orderIdOrCode}/`);
              const dData = directOrd?.data || directOrd;
              if (dData && !Array.isArray(dData)) {
                linkedOrder = { ...dData, ...(linkedOrder || {}) };
              }
            } catch {}
          }

          if (!linkedOrder || (!linkedOrder.agen_trad_po_idFROMTblMasterOrderStore && !linkedOrder.items)) {
            try {
              const filterOrd: any = await apiClient.get('/api/storeapp/tblmasterorderstore/filter/', {
                params: { so_code: orderIdOrCode, id: orderIdOrCode }
              });
              const fList = filterOrd?.data?.results || filterOrd?.results || filterOrd?.data || (Array.isArray(filterOrd) ? filterOrd : []);
              if (Array.isArray(fList) && fList.length > 0) {
                linkedOrder = { ...fList[0], ...(linkedOrder || {}) };
              }
            } catch {}
          }
        }

        // Prefetch invoice code properly based on order
        const orderCode = linkedOrder?.so_code || linkedOrder?.code || '';
        const existingInvCode = linkedOrder?.otmi_code || linkedOrder?.invoice_code || linkedOrder?.inv_code || d.otmi_code || d.invoice_code || d.inv_code;
        if (existingInvCode) {
          setValue('invoiceCode', String(existingInvCode));
        } else if (orderCode) {
          setValue('invoiceCode', `INV-${orderCode}`);
        } else if (codeStr) {
          setValue('invoiceCode', `INV-${codeStr.replace(/^S-SHP-/i, '')}`);
        }

        // Prefetch Customer
        const custId = linkedOrder?.so_cutomer_id?.id || linkedOrder?.so_cutomer_id || linkedOrder?.customer_id || d.d_customer_id?.id || d.d_customer_id || d.customer_id;
        if (custId && String(custId) !== String(watchCustomerName)) {
          setValue('customerName', String(custId));
        }

        // Prefetch Sales Person
        const spId = linkedOrder?.so_sales_person_id?.id || linkedOrder?.so_sales_person_id || linkedOrder?.so_approver || d.d_sales_person?.id || d.d_sales_person || d.sales_person;
        if (spId) {
          setValue('salesPerson', String(spId));
        }

        // Prefetch Delivery Date
        const delDate = d.d_despatch_date || d.d_delivery_date || d.delivery_date || linkedOrder?.so_delivery_date || linkedOrder?.delivery_date;
        if (delDate) {
          const delD = new Date(delDate);
          if (!isNaN(delD.getTime())) setValue('deliveryDate', delD);
        }

        // Prefetch Payment Terms from order
        const ptRaw = linkedOrder?.mo_payment_terms || linkedOrder?.so_cus_payment_term_id || linkedOrder?.payment_terms || d.d_payment_terms || d.payment_terms;
        if (ptRaw !== undefined && ptRaw !== null) {
          if (typeof ptRaw === 'object' && ptRaw.id) {
            setValue('paymentTerms', String(ptRaw.id));
          } else {
            const found = paymentTermsList.find((p: any) => p.label.toLowerCase() === String(ptRaw).toLowerCase() || p.value === String(ptRaw));
            setValue('paymentTerms', found ? found.value : String(ptRaw));
          }
        }

        // Prefetch Payment Mode
        const pmRaw = linkedOrder?.payment_mode || linkedOrder?.so_payment_mode || d.d_payment_mode;
        if (pmRaw) {
          setValue('paymentMode', String(pmRaw));
        }

        // Prefetch Tax % from order
        const taxVal = linkedOrder?.mo_tax_per ?? linkedOrder?.so_tax_per ?? linkedOrder?.tax_per ?? d.d_tax_per ?? d.tax_per ?? d.tax_percent;
        if (taxVal !== undefined && taxVal !== null && !isNaN(Number(taxVal))) {
          setValue('taxPercent', Number(taxVal));
        }

        // Prefetch Discount Amount from order
        const discVal = linkedOrder?.mo_discount_amt ?? linkedOrder?.so_discount ?? linkedOrder?.discount_amt ?? d.d_discount_amt ?? d.discount_amt;
        if (discVal !== undefined && discVal !== null && !isNaN(Number(discVal))) {
          setValue('discountAmount', Number(discVal));
        }

        // Prefetch Transport / BL / Vehicle
        const blVal = d.d_vechile_no || d.vehicle_no || d.d_transporter_name || '';
        if (blVal) {
          setValue('blNo', blVal);
        }

        // Prefetch Remarks
        const remVal = linkedOrder?.so_remarks || d.d_remarks || '';
        if (remVal) {
          setValue('remarks', remVal);
        }

        // Prefetch Costs
        if (linkedOrder?.mo_freight_cost || linkedOrder?.freight_cost || d.d_freight_cost) {
          setValue('freightCost', Number(linkedOrder?.mo_freight_cost || linkedOrder?.freight_cost || d.d_freight_cost || 0));
        }
        if (linkedOrder?.transport_cost || d.d_transport_cost) {
          setValue('transportCost', Number(linkedOrder?.transport_cost || d.d_transport_cost || 0));
        }
        if (d.d_clearance_charges) {
          setValue('clearanceCharges', Number(d.d_clearance_charges || 0));
        }
        if (d.d_customs) {
          setValue('customsDuty', Number(d.d_customs || 0));
        }
        if (d.d_total_meters) setValue('totalMeters', Number(d.d_total_meters || 0));
        if (d.d_total_pcs) setValue('totalPcs', Number(d.d_total_pcs || 0));
        if (d.d_total_weight) setValue('totalWeight', Number(d.d_total_weight || 0));

        // Line Items
        let dItems = d.TblMasterProductinTblDespatchdetailsStore || d.TblDespatchdetailsStore || d.tbldespatchdetailsstore || d.despatch_details || d.items || d.details || [];
        const orderItems = linkedOrder?.agen_trad_po_idFROMTblMasterOrderStore || linkedOrder?.TblMasterOrderinMasterOrderDetails || linkedOrder?.TblMasterProductinTblMasterorderdetailsStore || linkedOrder?.line_items || linkedOrder?.items || linkedOrder?.details || [];

        // Fallback: If despatch items are empty, use order items
        if ((!Array.isArray(dItems) || dItems.length === 0) && Array.isArray(orderItems) && orderItems.length > 0) {
          dItems = orderItems;
        }

        if (Array.isArray(dItems) && dItems.length > 0) {
          const mappedItems = dItems.map((det: any) => {
            const rawProd = det.dd_product_id ?? det.od_product_id ?? det.product_id ?? det.product ?? det.dd_pid ?? det.p_id;
            const prodId = typeof rawProd === 'object' && rawProd !== null ? (rawProd.id || rawProd.p_code) : rawProd;
            const prodObj = fullProducts.find((p: any) => 
              String(p.id) === String(prodId || '') || 
              p.p_code === prodId || 
              p.p_article_no === prodId ||
              (det.dd_article_no && (p.p_code === det.dd_article_no || p.p_article_no === det.dd_article_no || String(p.id) === String(det.dd_article_no)))
            );

            const matchedOrderItem = Array.isArray(orderItems) ? orderItems.find((oi: any) => 
              (det.dd_order_detail_id && String(oi.id) === String(det.dd_order_detail_id)) ||
              (prodId && String(oi.product_id?.id || oi.product_id) === String(prodId)) ||
              (det.dd_article_no && (oi.article_no === det.dd_article_no || oi.product_code === det.dd_article_no))
            ) : null;

            const articleNo = det.dd_article_no || det.article_no || det.articleNo || matchedOrderItem?.article_no || prodObj?.p_article_no || prodObj?.p_code || String(prodId || '');
            const productName = det.dd_description || det.description || det.order_description || det.customer_des || matchedOrderItem?.order_description || matchedOrderItem?.customer_des || matchedOrderItem?.description || prodObj?.p_description || prodObj?.p_name || '';
            const uom = det.dd_uom || det.uom || matchedOrderItem?.uom || matchedOrderItem?.od_uom || prodObj?.p_uom?.name || 'Pcs';
            const quantity = Number(det.dd_despatch_quantity ?? det.quantity ?? det.shipmentQuantity ?? matchedOrderItem?.order_quantity ?? matchedOrderItem?.quantity ?? 1);
            
            const resolvedPrice = Number(
              det.dd_price ?? 
              det.price ?? 
              det.unit_price ?? 
              det.rate ??
              matchedOrderItem?.price ?? 
              matchedOrderItem?.selling_price ?? 
              matchedOrderItem?.unit_price ?? 
              matchedOrderItem?.od_rate ?? 
              prodObj?.p_price ?? 
              prodObj?.price ?? 
              prodObj?.p_selling_price ?? 
              0
            );

            return {
              ...(isEdit && det.id ? { id: det.id } : {}),
              despatchNo: codeStr,
              articleNo: articleNo || (prodObj ? String(prodObj.id) : (fullProducts[0]?.id ? String(fullProducts[0].id) : '')),
              productName,
              uom,
              description: productName,
              quantity,
              price: isNaN(resolvedPrice) ? 0 : resolvedPrice
            };
          });

          replace(mappedItems);
          setValue('items', mappedItems);
          toast.success(`Loaded ${mappedItems.length} line item(s) from Despatch & Order details`);
        } else {
          toast.info(`Despatch ${codeStr} loaded`);
        }
      }
    } catch (err) {
      console.error('Failed to load despatch and order details:', err);
      toast.error('Failed to load selected despatch details');
    }
  };

'''
    p_content = p_content[:despatch_start] + new_despatch_function + p_content[despatch_end:]
    with open(page_path, 'w', encoding='utf-8') as f:
        f.write(p_content)
    print('Updated handleDespatchChange in OneManyInvoiceCreatePage.tsx')
else:
    print('Warning: despatch boundaries not found in OneManyInvoiceCreatePage.tsx')

