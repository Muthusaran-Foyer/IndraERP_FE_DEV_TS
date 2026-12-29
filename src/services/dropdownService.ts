import { apiClient } from '@/lib/api-client';
import { tradingSupplierOfferService } from '@/services/trading/tradingSupplierOfferService';
import { storeSupplierOfferService, storeCustomerOfferService } from '@/services/store/storeServices';

// In-memory cache & request deduplication for dropdown master data (15 min TTL)
const dropdownCache = new Map<string, { data: any; expiry: number }>();
const inFlightRequests = new Map<string, Promise<any>>();

async function cachedFetch<T>(key: string, fetcher: () => Promise<T>, ttlMs = 15 * 60 * 1000): Promise<T> {
  const cached = dropdownCache.get(key);
  if (cached && Date.now() < cached.expiry) {
    return cached.data as T;
  }
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key) as Promise<T>;
  }
  const promise = fetcher().then((data) => {
    dropdownCache.set(key, { data, expiry: Date.now() + ttlMs });
    inFlightRequests.delete(key);
    return data;
  }).catch((err) => {
    inFlightRequests.delete(key);
    throw err;
  });
  inFlightRequests.set(key, promise);
  return promise;
}

export const dropdownService = {
  // Clear cache helper if needed after mutations
  clearCache: (key?: string) => {
    if (key) dropdownCache.delete(key);
    else dropdownCache.clear();
  },

  getMotherVesselDropdown: async (params?: { status?: boolean; search?: string }): Promise<any[]> => {
    const key = `dropdown_mother_vessel_${params?.status ?? 'all'}_${params?.search || ''}`;
    return cachedFetch(key, async () => {
      try {
        const res = await apiClient.get<any[]>('/api/configapp/tblforwardertrackcontainer/dropdown/', {
          params,
          forceRefresh: true,
        });
        return Array.isArray(res) ? res : (res?.data || res?.results || []);
      } catch (error) {
        console.error('Failed to fetch mother vessel / forwarder dropdown', error);
        return [];
      }
    });
  },

  getCompanies: async (): Promise<any> => {
    return cachedFetch('dropdown_companies', async () => {
      try {
        return await apiClient.get('/api/configapp/dropdown/company/');
      } catch (error) {
        console.error("Failed to fetch companies dropdown", error);
        throw error;
      }
    });
  },

  getCustomerDropdown: async (): Promise<any> => {
    return cachedFetch('dropdown_customers', async () => {
      try {
        return await apiClient.get('/api/configapp/company/customer-dropdown/');
      } catch (error) {
        console.error("Failed to fetch customer dropdown", error);
        throw error;
      }
    });
  },

  getSupplierDropdown: async (): Promise<any> => {
    return cachedFetch('dropdown_suppliers', async () => {
      try {
        return await apiClient.get('/api/configapp/company/supplier-dropdown/');
      } catch (error) {
        console.error("Failed to fetch supplier dropdown", error);
        throw error;
      }
    });
  },

  getCustomers: async (): Promise<any> => {
    return dropdownService.getCustomerDropdown();
  },

  getSuppliers: async (): Promise<any> => {
    return dropdownService.getSupplierDropdown();
  },

  getContactsByCompany: async (companyId: string): Promise<any> => {
    return cachedFetch(`dropdown_contacts_${companyId}`, async () => {
      try {
        const response = await apiClient.get('/api/configapp/dropdown/contacts/', {
          params: { company_id: companyId }
        });
        return response;
      } catch (error) {
        console.error("Failed to fetch contacts dropdown", error);
        throw error;
      }
    });
  },

  getSupplierContactsDropdown: async (): Promise<any> => {
    return cachedFetch('dropdown_supplier_contacts', async () => {
      try {
        const response = await apiClient.get('/api/configapp/dropdown/contacts/', {
          params: { cust_supp: 'supplier' }
        });
        return response;
      } catch (error) {
        console.error("Failed to fetch supplier contacts dropdown", error);
        throw error;
      }
    });
  },

  getSalesPersons: async (forceRefresh: boolean = false, search?: string): Promise<any> => {
    const cacheKey = search ? `dropdown_sales_persons_${search}` : 'dropdown_sales_persons';
    if (forceRefresh) {
      dropdownCache.delete(cacheKey);
    }
    return cachedFetch(cacheKey, async () => {
      try {
        const response = await apiClient.get('/api/configapp/dropdown/users/', search ? { params: { search } } : undefined);
        return response;
      } catch (error) {
        console.error("Failed to fetch sales persons dropdown", error);
        throw error;
      }
    });
  },

  getSalesGroupDropdown: async (userId: string | number, userModule: string = 'Trading'): Promise<any> => {
    return cachedFetch(`dropdown_sales_group_${userId}_${userModule}`, async () => {
      try {
        const response = await apiClient.get('/api/configapp/tblsalesorganization/org-name-dropdown/', {
          params: { user_id: userId, user_module: userModule }
        });
        return response;
      } catch (error) {
        console.error("Failed to fetch sales group dropdown", error);
        throw error;
      }
    });
  },

  getProducts: async (forceRefresh: boolean = false): Promise<any> => {
    if (forceRefresh) {
      dropdownCache.delete('dropdown_products');
    }
    return cachedFetch('dropdown_products', async () => {
      try {
        const response = await apiClient.get('/api/configapp/dropdown/products/');
        return response;
      } catch (error) {
        console.error("Failed to fetch products dropdown", error);
        throw error;
      }
    });
  },

  getPaymentTerms: async (): Promise<any> => {
    return cachedFetch('dropdown_payment_terms', async () => {
      try {
        const response = await apiClient.get('/api/configapp/dropdown/payment-terms/');
        return response;
      } catch (error) {
        console.error("Failed to fetch payment terms dropdown", error);
        throw error;
      }
    });
  },

  getSupplierPurchaseOrders: async (supplierId: string | number): Promise<any> => {
    return cachedFetch(`dropdown_supplier_po_${supplierId}`, async () => {
      try {
        const response = await apiClient.get('/api/storeapp/dropdown/supplier-purchase-orders/', {
          params: { supplier_id: supplierId }
        });
        return response;
      } catch (error) {
        console.error("Failed to fetch supplier purchase orders dropdown", error);
        throw error;
      }
    });
  },

  getCatalogues: async (): Promise<any> => {
    return cachedFetch('dropdown_catalogues', async () => {
      try {
        const response = await apiClient.get('/api/configapp/dropdown/product-catalogue/');
        return response;
      } catch (error) {
        console.error("Failed to fetch product catalogues dropdown", error);
        throw error;
      }
    });
  },

  getCurrencies: async (): Promise<any> => {
    return cachedFetch('dropdown_currencies', async () => {
      try {
        const response = await apiClient.get('/api/configapp/dropdown/currencies/');
        return response;
      } catch (error) {
        console.error("Failed to fetch currencies dropdown", error);
        throw error;
      }
    });
  },

  getProductCategoryDropdown: async () => {
    return cachedFetch('dropdown_product_category', async () => {
      try {
        const response = await apiClient.get<any>('/api/configapp/dropdown/product-category/');
        return response;
      } catch (error) {
        console.error("Failed to fetch product category dropdown", error);
        throw error;
      }
    });
  },

  getUomDropdown: async () => {
    return cachedFetch('dropdown_uom', async () => {
      try {
        const response = await apiClient.get<any>('/api/configapp/dropdown/uom/');
        return response;
      } catch (error) {
        console.error("Failed to fetch uom dropdown", error);
        throw error;
      }
    });
  },

  getProductDropdown: async (p_subcategory_id: string | number) => {
    return cachedFetch(`dropdown_products_${p_subcategory_id}`, async () => {
      try {
        const response = await apiClient.get<any>('/api/configapp/dropdown/products/', { params: { p_subcategory_id } });
        return response;
      } catch (error) {
        console.error("Failed to fetch products dropdown (with subcategory)", error);
        throw error;
      }
    });
  },

  getProductGroupDropdown: async (pg_parent_id: string | number) => {
    return cachedFetch(`dropdown_product_group_${pg_parent_id}`, async () => {
      try {
        const response = await apiClient.get<any>('/api/configapp/dropdown/product-group/', { params: { pg_parent_id } });
        return response;
      } catch (error) {
        console.error("Failed to fetch product group dropdown", error);
        throw error;
      }
    });
  },

  getStoreDetailsDropdown: async (store_id?: string | number) => {
    return cachedFetch(`dropdown_store_details_${store_id || 'all'}`, async () => {
      try {
        const response = await apiClient.get<any>('/api/configapp/tblstoremaster/dropdown/');
        return response;
      } catch (error) {
        console.error("Failed to fetch store master dropdown", error);
        throw error;
      }
    });
  },

  getSalesOrganizationDropdown: async () => {
    return cachedFetch('dropdown_sales_org', async () => {
      try {
        const response = await apiClient.get<any>('/api/configapp/dropdown/sales-organization/');
        return response;
      } catch (error) {
        console.error("Failed to fetch sales organization dropdown", error);
        throw error;
      }
    });
  },

  getShipmentDropdown: async (customer_id: string | number, module_type: string = 'Trading') => {
    try {
      const endpoint = module_type === 'Store'
        ? '/api/storeapp/dropdown/shipments/'
        : '/api/tradingapp/dropdown/order-shipments/';
      const response = await apiClient.get<any>(endpoint, { params: { customer_id, module_type } });
      return response;
    } catch (error) {
      console.error("Failed to fetch shipment dropdown", error);
      throw error;
    }
  },

  getInvoicesDropdown: async (customer_id: string | number, module_type: 'Store' | 'Trading' | string = 'Store') => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/dropdown/invoices/', {
        params: { customer_id, module_type }
      });
      return response;
    } catch (error) {
      console.error(`Failed to fetch ${module_type} invoices dropdown for customer ${customer_id}`, error);
      throw error;
    }
  },

  getShipmentDetail: async (type: 'Agency' | 'Trading' | 'Store', shipmentId: string | number): Promise<any> => {
    try {
      const endpoint = type === 'Store'
        ? '/api/storeapp/tbldespatchheaderstore/'
        : '/api/tradingapp/tblshipmentheadertrading/';
      const response: any = await apiClient.get(endpoint, {
        params: {
          module_type: type,
          shipment_id: shipmentId,
          id: shipmentId,
        },
      });
      return response?.data || response;
    } catch (error) {
      console.warn(`Failed to fetch ${type} shipment detail for shipment_id=${shipmentId}`, error);
      return null;
    }
  },

  getTradingOrderDropdown: async () => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/dropdown/customer-trading-orders/');
      return response;
    } catch (error) {
      console.error("Failed to fetch trading order dropdown", error);
      throw error;
    }
  },

  getCustomerTradingOrderDropdown: async (customer_id: string | number) => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/dropdown/customer-trading-orders/', { params: { customer_id } });
      return response;
    } catch (error) {
      console.error("Failed to fetch customer trading order dropdown", error);
      throw error;
    }
  },

  getCustomerOffersDropdown: async (customer_id: string | number) => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/dropdown/customer-offers/', { params: { customer_id } });
      return response;
    } catch (error) {
      console.error("Failed to fetch customer offers dropdown", error);
      throw error;
    }
  },

  getStoreCustomerOffersDropdown: async (customer_id: string | number) => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/dropdown/customer-offers/', {
        params: { customer_id, com_id: customer_id }
      });
      return response;
    } catch (error) {
      console.warn("Failed to fetch /api/storeapp/dropdown/customer-offers/, trying fallback...", error);
      try {
        return await apiClient.get<any>('/api/tradingapp/dropdown/customer-offers/', { params: { customer_id } });
      } catch (err2) {
        return await storeCustomerOfferService.getAll(1, { customer_id, customerNames: [customer_id] });
      }
    }
  },

  getOrderSchedulesDropdown: async (order_id: string | number) => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/dropdown/order-schedules/', { params: { order_id } });
      return response;
    } catch (error) {
      console.error("Failed to fetch order schedules dropdown", error);
      throw error;
    }
  },

  getScheduleDetail: async (schedule_id: string | number) => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblscheduletrading/', { params: { id: schedule_id } });
      return response;
    } catch (error) {
      console.error("Failed to fetch schedule detail", error);
      throw error;
    }
  },



  getStores: async (): Promise<any> => {
    try {
      const response = await apiClient.get('/api/configapp/tblstoremaster/dropdown/');
      return response;
    } catch (error) {
      console.error("Failed to fetch stores dropdown", error);
      throw error;
    }
  },

  getStoreMasterDropdown: async (): Promise<any> => {
    try {
      const response = await apiClient.get('/api/configapp/tblstoremaster/dropdown/');
      return response;
    } catch (error) {
      console.error("Failed to fetch tblstoremaster dropdown", error);
      throw error;
    }
  },

  getStoresWithoutPagination: async (): Promise<any> => {
    try {
      const response = await apiClient.get('/api/configapp/tblstoremaster/dropdown/');
      return response;
    } catch (error) {
      console.error("Failed to fetch tblstoremaster dropdown", error);
      throw error;
    }
  },

  getProductsWithoutPagination: async (): Promise<any> => {
    try {
      const response = await apiClient.get('/api/configapp/dropdown/products/');
      return response;
    } catch (error) {
      console.error("Failed to fetch products dropdown", error);
      throw error;
    }
  },

  getCustomerOrdersByCustomer: async (customerId: string | number, forceRefresh = false): Promise<any> => {
    if (forceRefresh) {
      dropdownService.clearCache(`dropdown_customer_orders_${customerId}`);
    }
    return cachedFetch(`dropdown_customer_orders_${customerId}`, async () => {
      try {
        const response = await apiClient.get('/api/storeapp/dropdown/customer-orders/', {
          params: { customer_id: customerId }
        });
        return response;
      } catch (error) {
        console.error("Failed to fetch customer orders dropdown", error);
        throw error;
      }
    }, 10 * 1000);
  },

  getTradingSupplierOffersAdditional: async (params?: any) => {
    return tradingSupplierOfferService.getSupplierOffersAdditional(params);
  },

  getStoreSupplierOffersAdditional: async (params?: any) => {
    return storeSupplierOfferService.getSupplierOffersAdditional(params);
  },

  getSupplierOffersDropdown: async (): Promise<any> => {
    return cachedFetch('dropdown_supplier_offers', async () => {
      try {
        const response: any = await apiClient.get('/api/tradingapp/tbloffersmastertrading/additional/');
        const list = response?.results || response?.data || (Array.isArray(response) ? response : []);
        return list.map((item: any) => {
          const supplierName = item.com_id?.com_displayname || item.com_id?.com_name || 'Supplier';
          const code = item.offer_code || `OFFER-${item.id}`;
          const offerNo = item.offer_no ? ` (#${item.offer_no})` : '';
          return {
            label: `${code} - ${supplierName}${offerNo}`,
            value: String(item.id),
            code: item.offer_code,
            offerNo: item.offer_no,
            supplierName,
            raw: item,
          };
        });
      } catch (error) {
        console.error("Failed to fetch supplier offers dropdown", error);
        return [];
      }
    });
  },

  getAgencyEnquiriesDropdown: async (customerId?: string | number, moduleType: string = 'Agency'): Promise<any> => {
    return cachedFetch(`dropdown_agency_enquiries_${customerId || 'all'}_${moduleType}`, async () => {
      try {
        const params: any = { module_type: moduleType };
        if (customerId) {
          params.customer_id = customerId;
          params.company_id = customerId;
        }
        const endpoint = moduleType === 'Store'
          ? '/api/storeapp/dropdown/customer-enquiries/'
          : '/api/tradingapp/tblenquiryheadertrading/list/';
        const response: any = await apiClient.get(endpoint, { params });
        const list = Array.isArray(response) ? response : (response?.results || response?.data?.results || (Array.isArray(response?.data) ? response.data : []));
        return list.map((item: any) => {
          const code = item.e_code || item.enquiry_code || item.code || item.label || item.eh_enq_no || `ENQ-${item.id || item.value}`;
          const custName = item.e_customer_id?.com_displayname || item.e_customer_id?.com_name || item.com_id?.com_displayname || item.com_id?.com_name || item.customer_name || '';
          const label = item.label ? item.label : (custName ? `${code} - ${custName}` : code);
          return {
            label,
            value: String(item.value !== undefined ? item.value : item.id),
            raw: item,
          };
        });
      } catch (error) {
        console.error("Failed to fetch agency enquiries dropdown", error);
        return [];
      }
    });
  },

  getTradingEnquiriesDropdown: async (customerId?: string | number): Promise<any> => {
    try {
      if (!customerId) {
        return [];
      }
      const params: any = {
        customer_id: customerId,
        company_id: customerId,
      };
      const response: any = await apiClient.get('/api/tradingapp/dropdown/enquiries/', { params });
      const list = Array.isArray(response) ? response : (response?.results || response?.data?.results || (Array.isArray(response?.data) ? response.data : []));
      return list.map((item: any) => {
        const code = item.e_code || item.enquiry_code || item.code || item.label || item.eh_enq_no || `ENQ-${item.id || item.value}`;
        const custName = item.e_customer_id?.com_displayname || item.e_customer_id?.com_name || item.com_id?.com_displayname || item.com_id?.com_name || item.customer_name || '';
        const label = item.label ? item.label : (custName ? `${code} - ${custName}` : code);
        return {
          label,
          value: String(item.value !== undefined ? item.value : item.id),
          raw: item,
        };
      });
    } catch (error) {
      console.error("Failed to fetch trading enquiries dropdown", error);
      return [];
    }
  },

  getEnquiriesDropdown: async (customerId?: string | number): Promise<any> => {
    try {
      if (customerId) {
        return await dropdownService.getAgencyEnquiriesDropdown(customerId, 'Trading');
      }
      const response: any = await apiClient.get('/api/tradingapp/tblenquiryheadertrading/list/');
      const list = Array.isArray(response) ? response : (response?.results || response?.data?.results || (Array.isArray(response?.data) ? response.data : []));
      return list.map((item: any) => {
        const code = item.e_code || item.enquiry_code || item.code || item.label || item.eh_enq_no || `ENQ-${item.id || item.value}`;
        const custName = item.e_customer_id?.com_displayname || item.e_customer_id?.com_name || item.com_id?.com_displayname || item.com_id?.com_name || item.customer_name || '';
        const label = item.label ? item.label : (custName ? `${code} - ${custName}` : code);
        return {
          label,
          value: String(item.value !== undefined ? item.value : item.id),
          raw: item,
        };
      });
    } catch (error) {
      console.error("Failed to fetch enquiries dropdown", error);
      return [];
    }
  },

  getSupplierSchedulesDropdown: async (poId: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/dropdown/supplier-schedules/', {
        params: { po_id: poId }
      });
      return response;
    } catch (error) {
      console.error(`Failed to fetch supplier schedules dropdown for po_id=${poId}`, error);
      throw error;
    }
  },

  getStoreCustomerOrdersDropdown: async (customerId?: string | number): Promise<any> => {
    try {
      const url = (customerId && String(customerId).trim() !== '' && String(customerId) !== '0')
        ? `/api/storeapp/dropdown/customer-orders/${customerId}/`
        : `/api/storeapp/dropdown/customer-orders/`;
      const response: any = await apiClient.get(url);
      return Array.isArray(response) ? response : (response?.data || response?.results || []);
    } catch (error) {
      console.error(`Failed to fetch store customer orders dropdown for customerId=${customerId}`, error);
      return [];
    }
  },

  getAgencyRfqsDropdown: async (supplierId?: string | number): Promise<any[]> => {
    try {
      const params: any = { paginate: 'false', for_dropdown: 'true' };
      if (supplierId && String(supplierId).trim() !== '') {
        params.supplier_id = supplierId;
      }
      const response: any = await apiClient.get('/api/tradingapp/tblrfqtrading/filter/', { params });
      const rawList = Array.isArray(response) ? response : (response?.data || response?.results || []);
      return rawList.map((item: any) => {
        const rfqCode = item.rfq_code || `RFQ-${item.id}`;
        const enqCode = item.enquiry_id?.e_code || item.enquiry_code || '';
        const label = enqCode ? `${rfqCode} (${enqCode})` : rfqCode;
        return {
          label,
          value: String(item.id),
          raw: item,
        };
      });
    } catch (error) {
      console.error('Failed to fetch agency RFQ dropdown', error);
      return [];
    }
  },

  getTradingRfqsDropdown: async (supplierId?: string | number): Promise<any[]> => {
    try {
      const params: any = { paginate: 'false' };
      if (supplierId && String(supplierId).trim() !== '') {
        params.supplier_id = supplierId;
      }
      const response: any = await apiClient.get('/api/tradingapp/tblrfqtrading/filter/', { params });
      const rawList = Array.isArray(response) ? response : (response?.data || response?.results || []);
      return rawList.map((item: any) => {
        const rfqCode = item.rfq_code || `RFQ-${item.id}`;
        const enqCode = item.enquiry_id?.e_code || item.enquiry_code || '';
        const label = enqCode ? `${rfqCode} (${enqCode})` : rfqCode;
        return {
          label,
          value: String(item.id),
          raw: item,
        };
      });
    } catch (error) {
      console.error('Failed to fetch trading RFQ dropdown', error);
      return [];
    }
  },

  getStoreRfqsDropdown: async (supplierId?: string | number): Promise<any[]> => {
    try {
      const params: any = { paginate: 'false' };
      if (supplierId && String(supplierId).trim() !== '') {
        params.supplier_id = supplierId;
      }
      const response: any = await apiClient.get('/api/storeapp/tblrfqstore/filter/', { params });
      const rawList = Array.isArray(response) ? response : (response?.data || response?.results || []);
      return rawList.map((item: any) => {
        const rfqCode = item.rfq_code || `RFQ-${item.id}`;
        const enqCode = item.store_enquiry_id?.e_code || item.agency_enquiry_id?.e_code || item.trading_enquiry_id?.e_code || item.enquiry_code || '';
        const label = enqCode ? `${rfqCode} (${enqCode})` : rfqCode;
        return {
          label,
          value: String(item.id),
          raw: item,
        };
      });
    } catch (error) {
      console.error('Failed to fetch store RFQ dropdown', error);
      return [];
    }
  }
};
