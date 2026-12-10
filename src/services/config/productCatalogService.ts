import { apiClient } from '@/lib/api-client';

export const productCatalogService = {
  getCatalogs: async (page: number, searchQuery: string) => {
    try {
      let data: any;
      if (searchQuery.trim() !== '') {
        try {
          data = await apiClient.get<any>('/api/configapp/tblproductcatalogmaster/search/', {
            params: { page, search: searchQuery },
          });
        } catch (searchErr) {
          console.warn("Search endpoint failed, falling back to base catalog endpoint:", searchErr);
          data = await apiClient.get<any>('/api/configapp/tblproductcatalogmaster/', {
            params: { page, search: searchQuery },
          });
        }
      } else {
        try {
          data = await apiClient.get<any>('/api/configapp/tblproductcatalogmaster/additional/', {
            params: { page },
          });
        } catch (addErr) {
          console.warn("Additional endpoint failed, falling back to base catalog endpoint:", addErr);
          data = await apiClient.get<any>('/api/configapp/tblproductcatalogmaster/', {
            params: { page },
          });
        }
      }

      let results = data?.results || (Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []));
      const count = data?.count || (Array.isArray(results) ? results.length : 0);

      return {
        results: Array.isArray(results) ? results : [],
        count
      };
    } catch (error) {
      console.error("Error fetching product catalogs:", error);
      return { results: [], count: 0 };
    }
  },
  getCatalogMasterById: async (id: string | number) => {
    return await apiClient.get<any>(`/api/configapp/tblproductcatalogmaster/`, { params: { id } });
  },
  getCatalogItemsByMasterId: async (masterId: string | number) => {
    return await apiClient.get<any>(`/api/configapp/tblproductcatalog/search/`, { params: { search: masterId } });
  },
  deleteCatalog: async (id: string | number) => {
    return await apiClient.delete<any>(`/api/configapp/tblproductcatalogmaster/`, {
      params: { id }
    });
  },
  createCatalogMaster: async (data: any) => {
    return await apiClient.post<any>('/api/configapp/tblproductcatalogmaster/', data);
  },
  updateCatalogMaster: async (id: number | string, data: any) => {
    return await apiClient.put<any>(`/api/configapp/tblproductcatalogmaster/`, { ...data, id: id });
  },
  createCatalogItem: async (data: any) => {
    return await apiClient.post<any>('/api/configapp/tblproductcatalog/', data);
  },
  updateCatalogItem: async (id: number | string, data: any) => {
    return await apiClient.put<any>(`/api/configapp/tblproductcatalog/`, { ...data, id: id });
  },
  deleteCatalogItem: async (id: string | number) => {
    return await apiClient.delete<any>(`/api/configapp/tblproductcatalog/`, {
      params: { id }
    });
  },

  // Category CRUD
  getProductCategories: async () => {
    return await apiClient.get<any>('/api/configapp/tblproductcategory/', { params: { limit: 1000 } });
  },
  createProductCategory: async (data: any) => {
    return await apiClient.post<any>('/api/configapp/tblproductcategory/', data);
  },
  updateProductCategory: async (id: number | string, data: any) => {
    const numId = !isNaN(Number(id)) ? Number(id) : id;
    return await apiClient.put<any>('/api/configapp/tblproductcategory/', { ...data, id: numId });
  },
  deleteProductCategory: async (id: string | number) => {
    return await apiClient.delete<any>('/api/configapp/tblproductcategory/', { params: { id } });
  },

  // Product Group (Sub Category) CRUD
  createProductGroup: async (data: any) => {
    return await apiClient.post<any>('/api/configapp/tblproductgroup/', data);
  },
  updateProductGroup: async (id: number | string, data: any) => {
    return await apiClient.put<any>('/api/configapp/tblproductgroup/', { ...data, id });
  },
  deleteProductGroup: async (id: string | number) => {
    return await apiClient.delete<any>('/api/configapp/tblproductgroup/', { params: { id } });
  },

  // Product Master CRUD
  createProduct: async (data: any) => {
    return await apiClient.post<any>('/api/configapp/tblproductmaster/', data);
  },
  updateProduct: async (id: number | string, data: any) => {
    return await apiClient.put<any>('/api/configapp/tblproductmaster/', { ...data, id });
  },
  deleteProduct: async (id: string | number) => {
    return await apiClient.delete<any>('/api/configapp/tblproductmaster/', { params: { id } });
  },
  getProductById: async (id: string | number) => {
    return await apiClient.get<any>('/api/configapp/tblproductmaster/', { params: { id } });
  },

  getProductCategoryOptions: async (page: number = 1) => {
    return await apiClient.get<any>('/api/configapp/tblproductcategory/additional/', { params: { page } });
  },
  getUomOptions: async (page: number = 1) => {
    return await apiClient.get<any>('/api/configapp/tblmasteruom/additional/', { params: { page } });
  },
  getProductDropdown: async (p_subcategory_id: string | number) => {
    return await apiClient.get<any>('/api/agencyapp/dropdown/products/', { params: { p_subcategory_id } });
  },
  getProductGroupDropdown: async (pg_parent_id: string | number) => {
    return await apiClient.get<any>('/api/agencyapp/dropdown/product-group/', { params: { pg_parent_id } });
  },
  getLookupValuesByGroup: async (group_identifier: string) => {
    return await apiClient.get<any>(`/api/work-management/lookup-values/by-group/${group_identifier}/`);
  },
  exportProducts: async (params?: { search?: string }) => {
    return await apiClient.get<Blob>('/api/configapp/tblproductmaster/export/', {
      params,
      responseType: 'blob',
      skipCache: true,
    });
  },
  exportCatalogs: async (params?: { search?: string }) => {
    return await apiClient.get<Blob>('/api/configapp/tblproductcatalogmaster/export/', {
      params,
      responseType: 'blob',
      skipCache: true,
    });
  }
};
