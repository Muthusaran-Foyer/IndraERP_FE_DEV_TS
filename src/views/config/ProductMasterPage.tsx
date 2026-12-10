import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Folder, ChevronRight, ChevronDown, Plus, Download, FolderPlus, FolderEdit, PackagePlus, Search, Package, Loader2, X, ShieldCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { NavLink } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { productCatalogService } from '@/services/config/productCatalogService';
import { dropdownService } from '@/services/dropdownService';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { QualityStandardsField } from '@/components/config/QualityStandardsField';

type Product = { id: string; name: string; code?: string; description?: string; articleNo?: string; shortName?: string; uom?: string; packingQuantityUom?: string; packingQuantity?: string; isStock?: boolean; customer?: string; supplier?: string; remark3?: string; specifications?: string[]; categoryId?: string; subcategoryId?: string; };
type SubCategory = { id: string; name: string; code?: string; products: Product[] };
type Category = { id: string; name: string; code?: string; initial?: string; description?: string; sub: SubCategory[] };

type ViewMode = 'edit' | 'createSub' | 'addProduct' | 'newCategory';
type ContextMenu = { visible: boolean; x: number; y: number; category: string | null; isSub: boolean; isProduct?: boolean };

export default function ProductMasterPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState<{ id?: string; name: string; isSub: boolean; isProduct?: boolean; parentId?: string; categoryId?: string; subcategoryId?: string; code?: string; initial?: string; description?: string; articleNo?: string; shortName?: string; uom?: string; packingQuantityUom?: string; packingQuantity?: string; isStock?: boolean; customer?: string; supplier?: string; remark3?: string; specifications?: string[]; }>({ name: '', isSub: false });
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loadingNodes, setLoadingNodes] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<ContextMenu>({ visible: false, x: 0, y: 0, category: null, isSub: false });
  const [viewMode, setViewMode] = useState<ViewMode>('edit');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ id: string, type: 'category' | 'sub' | 'product', name: string } | null>(null);

  const { primaryColor } = useStore();

  const [uomOptions, setUomOptions] = useState<{ label: string; value: string; }[]>([]);

  // Fetch UOM dropdown specifically from /api/agencyapp/dropdown/uom/ for the UOM field
  useEffect(() => {
    const fetchUomDropdown = async () => {
      try {
        const res = await dropdownService.getUomDropdown();
        const rawUoms = Array.isArray(res)
          ? res
          : (Array.isArray(res?.data) ? res.data : (res?.results || []));

        setUomOptions(rawUoms.map((u: any) => ({
          label: u.uom_name || u.name || String(u.id),
          value: String(u.id)
        })));
      } catch (err) {
        console.error("Failed to fetch UOM dropdown:", err);
      }
    };
    fetchUomDropdown();
  }, []);

  // Unified Form State
  const [formData, setFormData] = useState({
    code: '',
    initial: '',
    name: '',
    description: '',
    articleNo: '',
    shortName: '',
    uom: '',
    packingQuantityUom: '',
    packingQuantity: '',
    isStock: false,
    customer: '',
    supplier: '',
    remark3: '',
    specifications: [] as string[]
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleExportCSV = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading('Exporting products to CSV...');
    try {
      const blob = await productCatalogService.exportProducts({ search: searchQuery.trim() || undefined });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `products_export_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Products exported successfully', { id: toastId });
    } catch (err: any) {
      console.error('Failed to export products:', err);
      toast.error(err?.message || 'Failed to export products', { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  const filteredCategories = searchQuery
    ? categories.map(cat => ({
      ...cat,
      sub: cat.sub.map(sub => ({
        ...sub,
        products: sub.products.filter(p => (p.name || '').toLowerCase().includes(searchQuery.toLowerCase()))
      })).filter(sub => (sub.name || '').toLowerCase().includes(searchQuery.toLowerCase()) || sub.products.length > 0)
    })).filter(cat => (cat.name || '').toLowerCase().includes(searchQuery.toLowerCase()) || cat.sub.length > 0)
    : categories;

  const parseProduct = (d: any) => {
    let parsedSpecs: string[] = [];
    try {
      const rawQs = d.p_quality_standard ?? d.specifications ?? d.p_specifications;
      if (rawQs) {
        if (typeof rawQs === 'string') {
          try {
            const parsed = JSON.parse(rawQs);
            if (Array.isArray(parsed)) {
              parsedSpecs = parsed.map((s: any) => String(s?.name || s?.value || s).trim()).filter(Boolean);
            } else if (typeof parsed === 'string' && parsed.trim()) {
              parsedSpecs = [parsed.trim()];
            }
          } catch (e) {
            // Handle comma or newline separated string
            parsedSpecs = rawQs.split(/[,;\n]+/).map((s: string) => s.trim()).filter(Boolean);
          }
        } else if (Array.isArray(rawQs)) {
          parsedSpecs = rawQs.map((s: any) => String(s?.name || s?.value || s).trim()).filter(Boolean);
        }
      }
    } catch (e) { }

    return {
      id: String(d.id),
      name: d.name || d.p_name || d.product_name || d.item_name || '',
      code: String(d.p_article_no || d.p_code || d.code || ''),
      description: d.p_description || '',
      articleNo: d.articleNo || d.p_article_no || '',
      shortName: d.shortName || d.p_short_name || '',
      uom: String(d.uom?.id || d.p_uom?.id || d.uom_id || d.p_uom_id || d.uom || d.p_uom || ''),
      packingQuantityUom: String(d.packingQuantityUom || d.p_packing_quantity_uom || d.p_packing_qty_uom || ''),
      packingQuantity: String(d.packingQuantity || d.p_packing_quantity || d.p_packing_qty || ''),
      isStock: Boolean(d.isStock !== undefined ? d.isStock : (d.p_is_stock !== undefined ? d.p_is_stock : false)),
      customer: d.customer || d.p_customer || '',
      supplier: d.supplier || d.p_supplier || '',
      remark3: d.remark3 || d.p_remark3 || '',
      specifications: parsedSpecs,
      categoryId: String(d.p_category_id?.id || d.p_category_id || d.categoryId || ''),
      subcategoryId: String(d.p_subcategory_id?.id || d.p_subcategory_id || d.subcategoryId || '')
    };
  };

  const fetchCategories = async (selectId?: string) => {
    try {
      const res = await productCatalogService.getProductCategories();
      const data = res.data || res.results || res || [];
      if (Array.isArray(data)) {
        const mapped = data.map((d: any) => ({
          id: String(d.value || d.id || d.cat_code),
          name: d.name || d.cat_name || d.pg_name || d.category_name || '',
          code: d.pg_code || String(d.cat_code || ''),
          initial: d.pg_initial || d.cat_initial || d.category_initial || d.initial || '',
          description: d.cat_description || d.description || '',
          sub: []
        }));
        setCategories(mapped);
        if (mapped.length > 0) {
          const target = selectId ? mapped.find(m => m.id === selectId) || mapped[0] : mapped[0];
          setSelected({
            id: target.id,
            name: target.name,
            isSub: false,
            code: target.code,
            initial: target.initial,
            description: target.description
          });
        }
      }
    } catch (err) {
      console.error("Failed to load categories:", err);
    } finally {
      setIsInitialLoading(false);
    }
  };

  const reloadSubCategories = async (categoryId: string) => {
    try {
      const res = await productCatalogService.getProductGroupDropdown(categoryId);
      const data = res.data || res.results || res || [];
      if (Array.isArray(data)) {
        setCategories(prev => prev.map(cat => cat.id === categoryId ? {
          ...cat,
          sub: data.map((d: any) => {
            const existingSub = cat.sub.find(s => s.id === String(d.value || d.id));
            return {
              id: String(d.value || d.id),
              name: d.name || d.pg_name || d.group_name || d.product_group_name || '',
              code: String(d.pg_code || d.code || ''),
              products: existingSub ? existingSub.products : []
            };
          })
        } : cat));
        setExpanded(prev => new Set(prev).add(categoryId));
      }
    } catch (e) { }
  };

  const reloadProducts = async (subId: string, categoryId: string) => {
    try {
      const res = await productCatalogService.getProductDropdown(subId);
      const data = res.data || res.results || res || [];
      if (Array.isArray(data)) {
        setCategories(prev => prev.map(cat => cat.id === categoryId ? {
          ...cat,
          sub: cat.sub.map(sub => sub.id === subId ? {
            ...sub,
            products: data.map(parseProduct)
          } : sub)
        } : cat));
        setExpanded(prev => new Set(prev).add(`${categoryId}-${subId}`));
      }
    } catch (e) { }
  };

  // Initial fetch of categories
  useEffect(() => {
    fetchCategories();
  }, []);

  // Reset form when view mode or selection changes
  useEffect(() => {
    setErrors({});
    if (viewMode === 'edit') {
      setFormData({
        code: selected.code || '',
        initial: selected.initial || '',
        name: selected.name,
        description: selected.description || '',
        articleNo: selected.articleNo || '',
        shortName: selected.shortName || '',
        uom: selected.uom || '',
        packingQuantityUom: selected.packingQuantityUom || '',
        packingQuantity: selected.packingQuantity || '',
        isStock: selected.isStock || false,
        customer: selected.customer || '',
        supplier: selected.supplier || '',
        remark3: selected.remark3 || '',
        specifications: selected.specifications || []
      });
    } else {
      setFormData({ code: '', initial: '', name: '', description: '', articleNo: '', shortName: '', uom: '', packingQuantityUom: '', packingQuantity: '', isStock: false, customer: '', supplier: '', remark3: '', specifications: [] });
    }
  }, [viewMode, selected]);

  const toggleExpandedCategory = async (categoryId: string, categoryIndex: number) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId); else next.add(categoryId);
      return next;
    });

    if (categories[categoryIndex].sub.length === 0) {
      setLoadingNodes(prev => new Set(prev).add(categoryId));
      try {
        const res = await productCatalogService.getProductGroupDropdown(categoryId);
        const data = res.data || res.results || res || [];
        if (Array.isArray(data)) {
          setCategories(prev => {
            const next = [...prev];
            next[categoryIndex] = {
              ...next[categoryIndex],
              sub: data.map((d: any) => ({
                id: String(d.id),
                name: d.name || d.pg_name || d.group_name || d.product_group_name || '',
                code: String(d.pg_code || d.code || ''),
                products: []
              }))
            };
            return next;
          });
        }
      } catch (err) {
        console.error("Failed to load product groups:", err);
      } finally {
        setLoadingNodes(prev => {
          const next = new Set(prev);
          next.delete(categoryId);
          return next;
        });
      }
    }
  };

  const toggleExpandedSubCategory = async (categoryId: string, subId: string, categoryIndex: number, subIndex: number) => {
    const key = `${categoryId}-${subId}`;
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

    if (categories[categoryIndex].sub[subIndex].products.length === 0) {
      setLoadingNodes(prev => new Set(prev).add(subId));
      try {
        const res = await productCatalogService.getProductDropdown(subId);
        const data = res.data || res.results || res || [];
        if (Array.isArray(data)) {
          setCategories(prev => {
            const next = [...prev];
            const nextSub = [...next[categoryIndex].sub];
            nextSub[subIndex] = {
              ...nextSub[subIndex],
              products: data.map(parseProduct)
            };
            next[categoryIndex] = { ...next[categoryIndex], sub: nextSub };
            return next;
          });
        }
      } catch (err) {
        console.error("Failed to load products:", err);
      } finally {
        setLoadingNodes(prev => {
          const next = new Set(prev);
          next.delete(subId);
          return next;
        });
      }
    }
  };

  const handleProductClick = async (product: any, subId: string, categoryId?: string) => {
    // Show old data immediately while loading new data
    setSelected({
      ...product,
      isSub: false,
      isProduct: true,
      parentId: subId,
      subcategoryId: subId,
      categoryId: categoryId || product.categoryId
    });
    setViewMode('edit');

    try {
      const res = await productCatalogService.getProductById(product.id);
      let productData = res?.data?.results?.[0] || res?.data?.data || res?.data?.[0] || res?.data || res || product;
      if (Array.isArray(productData)) productData = productData[0];

      // Re-parse the fresh data from the server
      const parsed = parseProduct(productData);
      setSelected(prev => ({
        ...prev,
        ...product,
        ...parsed,
        isSub: false,
        isProduct: true,
        parentId: parsed.subcategoryId || subId,
        subcategoryId: parsed.subcategoryId || subId,
        categoryId: parsed.categoryId || categoryId || prev.categoryId
      }));
    } catch (e) {
      console.error("Failed to fetch product details:", e);
    }
  };

  const openContextMenu = async (
    e: React.MouseEvent,
    category: string,
    isSub: boolean,
    id: string,
    parentId?: string,
    code?: string,
    initial?: string,
    isProduct: boolean = false,
    description?: string,
    categoryId?: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ visible: true, x: e.clientX, y: e.clientY, category, isSub, isProduct });
    setSelected({
      id,
      name: category,
      isSub: isProduct ? false : isSub,
      parentId,
      subcategoryId: isProduct ? parentId : undefined,
      categoryId,
      code,
      initial,
      isProduct,
      description
    });

    if (isProduct) {
      try {
        const res = await productCatalogService.getProductById(id);
        let productData = res?.data?.results?.[0] || res?.data?.data || res?.data?.[0] || res?.data || res;
        if (Array.isArray(productData)) productData = productData[0];
        if (productData) {
          const parsed = parseProduct(productData);
          setSelected(prev => ({
            ...prev,
            ...parsed,
            isSub: false,
            isProduct: true,
            parentId: parsed.subcategoryId || parentId,
            subcategoryId: parsed.subcategoryId || parentId,
            categoryId: parsed.categoryId || categoryId || prev.categoryId
          }));
        }
      } catch (err) {
        console.error("Failed to fetch product details on context menu:", err);
      }
    }
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (field === 'packingQuantity') {
      const num = Number(value);
      if (value !== '' && (isNaN(num) || num < 0)) {
        setErrors(prev => ({ ...prev, packingQuantity: 'Packing Quantity cannot be negative' }));
        return;
      }
    }
    setErrors(prev => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    // if ((viewMode === 'edit' && !selected.isSub) || viewMode === 'newCategory') {
    //   if (!formData.initial.trim()) {
    //     newErrors.initial = 'Initial is required';
    //   }
    // }

    if (viewMode === 'addProduct' || (viewMode === 'edit' && selected.isProduct)) {
      if (!formData.shortName?.trim()) {
        newErrors.shortName = 'Short Name is required';
      }
      if (formData.packingQuantity !== undefined && formData.packingQuantity !== null && String(formData.packingQuantity).trim() !== '') {
        const num = Number(formData.packingQuantity);
        if (isNaN(num) || num < 0) {
          newErrors.packingQuantity = 'Packing Quantity cannot be negative';
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (actionName: string) => {
    if (!validateForm()) {
      toast.error('Please fix the errors in the form');
      return;
    }

    setIsSubmitting(true);
    try {
      const authUser = useAuthStore.getState().user;
      const currentUserId = Number(authUser?.id || localStorage.getItem('userId') || localStorage.getItem('user_id')) || 30029;

      if (viewMode === 'newCategory') {
        // Map the generated PK ID from existing categories
        const existingIds = categories
          .map(c => Number(c.id))
          .filter(n => !isNaN(n) && n > 0);
        const generatedPk = existingIds.length > 0 ? Math.max(...existingIds) + 1 : 1001;

        const res = await productCatalogService.createProductCategory({
          cat_code: generatedPk,
          pg_name: formData.name,
          pg_type: 1,
          pg_initial: formData.initial,
          cat_name: formData.name,
          cat_description: formData.description || "",
          created_by: currentUserId,
          created_date: new Date().toISOString(),
          last_updated_by: currentUserId,
          last_updated_date: new Date().toISOString(),
          deleted: false,
          com_key: 1
        });

        toast.success('Category created successfully');
        const createdData = res?.data || res;
        const newPkId = createdData?.cat_code || createdData?.id || generatedPk;
        await fetchCategories(String(newPkId));
        setViewMode('edit');
      } else if (viewMode === 'createSub') {
        if (!selected.id) throw new Error('Parent category not selected');
        await productCatalogService.createProductGroup({
          pg_code: formData.code,
          pg_name: formData.name,
          pg_initial: formData.initial,
          pg_parent_id: Number(selected.id),
          pg_type: 1,
          created_by: currentUserId,
          created_date: new Date().toISOString()
        });
        toast.success('Sub Category created successfully');
        await reloadSubCategories(selected.id);
      } else if (viewMode === 'addProduct') {
        const p_quality_standard = formData.specifications.length > 0 ? formData.specifications : null;

        const targetSubcategoryId = Number(selected.subcategoryId || selected.id) || null;
        let targetCategoryId = Number(selected.categoryId || selected.parentId) || null;

        if (!targetCategoryId && targetSubcategoryId) {
          for (const cat of categories) {
            if (cat.sub.some(s => String(s.id) === String(targetSubcategoryId))) {
              targetCategoryId = Number(cat.id);
              break;
            }
          }
        }

        await productCatalogService.createProduct({
          p_code: formData.code || "",
          p_article_no: formData.articleNo || "",
          p_name: formData.name || "",
          p_short_name: formData.shortName || "",
          p_description: formData.description || "",
          p_packing_quantity: formData.packingQuantity || "0",
          p_remark1: "",
          p_remark2: "",
          p_remark3: formData.remark3 || "",
          created_date: new Date().toISOString(),
          last_updated_date: new Date().toISOString(),
          deleted_date: new Date().toISOString(),
          deleted: false,
          com_key: 1,
          p_packing_quantity_uom: formData.packingQuantityUom || "",
          p_is_stock: formData.isStock ?? true,
          p_rol: "0",
          p_msl: "0",
          p_category_id: targetCategoryId,
          p_subcategory_id: targetSubcategoryId,
          p_uom: Number(formData.uom) || null,
          p_quality_standard,
          created_by: currentUserId,
          last_updated_by: currentUserId
        });
        toast.success('Product created successfully');
        await reloadProducts(String(targetSubcategoryId || selected.id), String(targetCategoryId || selected.parentId));
      } else if (viewMode === 'edit') {
        if (!selected.id) return;
        if (selected.isProduct) {
          const p_quality_standard = formData.specifications.length > 0 ? formData.specifications : null;

          let targetSubcategoryId = Number(selected.subcategoryId || selected.parentId) || null;
          let targetCategoryId = Number(selected.categoryId) || null;

          if (!targetCategoryId && targetSubcategoryId) {
            for (const cat of categories) {
              if (cat.sub.some(s => String(s.id) === String(targetSubcategoryId))) {
                targetCategoryId = Number(cat.id);
                break;
              }
            }
          }

          if (!targetSubcategoryId && selected.parentId) {
            targetSubcategoryId = Number(selected.parentId) || null;
          }

          await productCatalogService.updateProduct(selected.id, {
            p_code: formData.code || "",
            p_article_no: formData.articleNo || "",
            p_name: formData.name || "",
            p_short_name: formData.shortName || "",
            p_description: formData.description || "",
            p_packing_quantity: formData.packingQuantity || "0",
            p_remark1: "",
            p_remark2: "",
            p_remark3: formData.remark3 || "",
            created_date: new Date().toISOString(),
            last_updated_date: new Date().toISOString(),
            deleted_date: new Date().toISOString(),
            deleted: false,
            com_key: 1,
            p_packing_quantity_uom: formData.packingQuantityUom || "",
            p_is_stock: formData.isStock ?? true,
            p_rol: "0",
            p_msl: "0",
            p_category_id: targetCategoryId,
            p_subcategory_id: targetSubcategoryId,
            p_uom: Number(formData.uom) || null,
            p_quality_standard,
            created_by: currentUserId,
            last_updated_by: currentUserId
          });

          toast.success('Product updated successfully');

          // Instantly update the categories tree
          setCategories(prev => prev.map(cat => ({
            ...cat,
            sub: cat.sub.map(sub => ({
              ...sub,
              products: (String(sub.id) === String(selected.parentId) || String(sub.id) === String(targetSubcategoryId))
                ? sub.products.map(p => String(p.id) === String(selected.id)
                  ? { ...p, name: formData.name, code: formData.code, description: formData.description, specifications: formData.specifications, categoryId: String(targetCategoryId || ''), subcategoryId: String(targetSubcategoryId || '') }
                  : p)
                : sub.products
            }))
          })));

          // Instantly update the currently selected product so the form reflects the change
          setSelected(prev => ({
            ...prev,
            name: formData.name,
            code: formData.code,
            description: formData.description,
            articleNo: formData.articleNo,
            shortName: formData.shortName,
            uom: formData.uom,
            packingQuantityUom: formData.packingQuantityUom,
            packingQuantity: formData.packingQuantity,
            isStock: formData.isStock,
            customer: formData.customer,
            supplier: formData.supplier,
            remark3: formData.remark3,
            specifications: formData.specifications,
            categoryId: String(targetCategoryId || prev.categoryId || ''),
            subcategoryId: String(targetSubcategoryId || prev.subcategoryId || '')
          }));
        } else if (selected.isSub) {
          await productCatalogService.updateProductGroup(selected.id, {
            pg_code: formData.code,
            pg_name: formData.name,
            pg_initial: formData.initial,
            pg_parent_id: Number(selected.parentId),
            pg_type: 1,
            last_updated_by: currentUserId,
            last_updated_date: new Date().toISOString()
          });
          setCategories(prev => prev.map(cat => ({
            ...cat,
            sub: cat.id === selected.parentId ? cat.sub.map(sub => sub.id === selected.id ? { ...sub, name: formData.name, code: formData.code } : sub) : cat.sub
          })));
        } else {
          const catCodeNum = Number(selected.id);
          await productCatalogService.updateProductCategory(selected.id, {
            pg_name: formData.name,
            pg_type: 1,
            pg_initial: formData.initial,
            cat_code: !isNaN(catCodeNum) ? catCodeNum : selected.id,
            cat_name: formData.name,
            cat_description: formData.description || "",
            last_updated_by: currentUserId,
            last_updated_date: new Date().toISOString(),
            deleted: false,
            com_key: 1
          });
          setCategories(prev => prev.map(cat => cat.id === selected.id ? { ...cat, name: formData.name, initial: formData.initial, description: formData.description } : cat));
        }
        setSelected(prev => ({ ...prev, name: formData.name, code: formData.code, initial: formData.initial, description: formData.description }));
        toast.success('Updated successfully');
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.message || `Failed to ${actionName.toLowerCase()}`);
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      if (itemToDelete.type === 'product') {
        await productCatalogService.deleteProduct(itemToDelete.id);
        setCategories(prev => prev.map(cat => ({ ...cat, sub: cat.sub.map(sub => ({ ...sub, products: sub.products.filter(p => p.id !== itemToDelete.id) })) })));
        toast.success(`Product deleted successfully`);
      } else if (itemToDelete.type === 'sub') {
        await productCatalogService.deleteProductGroup(itemToDelete.id);
        setCategories(prev => prev.map(cat => ({ ...cat, sub: cat.sub.filter(sub => sub.id !== itemToDelete.id) })));
        toast.success(`Sub Category deleted successfully`);
      } else {
        await productCatalogService.deleteProductCategory(itemToDelete.id);
        setCategories(prev => prev.filter(cat => cat.id !== itemToDelete.id));
        toast.success(`Category deleted successfully`);
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.message || `Failed to delete`);
    } finally {
      setIsDeleting(false);
      setDeleteConfirmOpen(false);
      setItemToDelete(null);
    }
  };

  const renderCategory = (cat: Category, catIndex: number) => {
    const isCatSelected = selected.id === cat.id && !selected.isSub;
    return (
      <div key={cat.id} className="select-none">
        <div
          className={cn(
            'flex items-start gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all text-sm font-medium min-w-0',
            isCatSelected
              ? 'text-white shadow-sm'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          )}
          style={isCatSelected ? { backgroundColor: primaryColor } : {}}
          onClick={() => { toggleExpandedCategory(cat.id, catIndex); setSelected({ id: cat.id, name: cat.name, isSub: false, code: cat.code, initial: cat.initial, description: cat.description }); setViewMode('edit'); }}
          onContextMenu={(e) => openContextMenu(e, cat.name, false, cat.id, undefined, cat.code, cat.initial, false, cat.description)}
        >
          {loadingNodes.has(cat.id) ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 mt-0.5 animate-spin" />
          ) : (
            expanded.has(cat.id) ? <ChevronDown className="h-3.5 w-3.5 shrink-0 mt-0.5" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          )}
          <Folder className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
          <span className={cn("flex-1 text-left leading-snug break-words", isCatSelected ? "whitespace-normal font-semibold" : "whitespace-normal")} title={cat.name}>
            {cat.name}
          </span>
          {(expanded.has(cat.id) || cat.sub.length > 0) && !loadingNodes.has(cat.id) && (
            <span className="ml-auto text-[10px] font-bold text-slate-500 bg-slate-200/50 dark:bg-slate-800 px-1.5 py-0.5 rounded-md shrink-0 mt-0.5">
              {cat.sub.length}
            </span>
          )}
        </div>
        {expanded.has(cat.id) && (
          <div className="ml-5 border-l border-slate-200 dark:border-slate-800 pl-2 mt-0.5 space-y-0.5">
            {!loadingNodes.has(cat.id) && cat.sub.length === 0 ? (
              <div className="py-1.5 px-3 text-[11px] italic text-slate-400 dark:text-slate-500">No sub categories</div>
            ) : (
              cat.sub.map((sub, subIndex) => {
                const isSubSelected = selected.id === sub.id && selected.isSub && !selected.isProduct;
                return (
                  <div key={sub.id}>
                    <div
                      className={cn(
                        'flex items-start gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all text-sm min-w-0',
                        isSubSelected
                          ? 'text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      )}
                      style={isSubSelected ? { backgroundColor: primaryColor } : {}}
                      onClick={() => { toggleExpandedSubCategory(cat.id, sub.id, catIndex, subIndex); setSelected({ id: sub.id, name: sub.name, isSub: true, parentId: cat.id, code: sub.code }); setViewMode('edit'); }}
                      onContextMenu={(e) => openContextMenu(e, sub.name, true, sub.id, cat.id, sub.code)}
                    >
                      {loadingNodes.has(sub.id) ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 mt-0.5 animate-spin opacity-60" />
                      ) : (
                        expanded.has(`${cat.id}-${sub.id}`) ? <ChevronDown className="h-3.5 w-3.5 shrink-0 mt-0.5 opacity-40" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5 opacity-40" />
                      )}
                      <Folder className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                      <span className={cn("flex-1 text-left leading-snug break-words", isSubSelected ? "whitespace-normal font-semibold" : "whitespace-normal")} title={sub.name}>
                        {sub.name}
                      </span>
                      {(expanded.has(`${cat.id}-${sub.id}`) || sub.products.length > 0) && !loadingNodes.has(sub.id) && (
                        <span className="ml-auto text-[10px] font-bold text-slate-500 bg-slate-200/50 dark:bg-slate-800 px-1.5 py-0.5 rounded-md shrink-0 mt-0.5">
                          {sub.products.length}
                        </span>
                      )}
                    </div>
                    {expanded.has(`${cat.id}-${sub.id}`) && (
                      <div className="ml-4 border-l border-slate-200 dark:border-slate-800 pl-2 mt-0.5 space-y-0.5">
                        {!loadingNodes.has(sub.id) && sub.products.length === 0 ? (
                          <div className="py-1.5 px-3 text-[11px] italic text-slate-400 dark:text-slate-500">No products</div>
                        ) : (
                          sub.products.map(product => {
                            const isProductSelected = selected.id === product.id && selected.isProduct;
                            return (
                              <div key={product.id}>
                                <div
                                  className={cn(
                                    'flex items-start gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all text-sm min-w-0',
                                    isProductSelected
                                      ? 'text-white shadow-sm'
                                      : 'text-slate-500 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  )}
                                  style={isProductSelected ? { backgroundColor: primaryColor } : {}}
                                  onClick={() => handleProductClick(product, sub.id, cat.id)}
                                  onContextMenu={(e) => openContextMenu(e, product.name, true, product.id, sub.id, product.code, undefined, true, product.description, cat.id)}
                                >
                                  <Package className="h-4 w-4 text-blue-400 shrink-0 mt-0.5 ml-2" />
                                  <span className={cn("flex-1 text-left leading-snug break-words", isProductSelected ? "whitespace-normal font-semibold" : "whitespace-normal")} title={product.name}>
                                    {product.name}
                                  </span>
                                  {product.specifications && product.specifications.length > 0 && (
                                    <span
                                      className={cn(
                                        "ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 flex items-center gap-1",
                                        isProductSelected
                                          ? "bg-white/20 text-white"
                                          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/40"
                                      )}
                                      title={`Standards: ${product.specifications.join(', ')}`}
                                    >
                                      <ShieldCheck className="h-3 w-3" />
                                      {product.specifications.length}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 space-y-3 text-left"
      onClick={() => setContextMenu(prev => ({ ...prev, visible: false }))}
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/product-master">Config</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Product Master</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Product Master</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {categories.length} CATEGORIES
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <button
                onClick={handleExportCSV}
                disabled={isExporting}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {isExporting ? 'Exporting...' : 'Export CSV'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Context Menu */}
      {contextMenu.visible && (
        <div
          className="fixed z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl p-1.5 min-w-[180px] text-sm"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={e => e.stopPropagation()}
        >
          {contextMenu.isProduct ? (
            <>
              <button className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300 transition-colors"
                onClick={() => { setViewMode('edit'); setContextMenu(prev => ({ ...prev, visible: false })); }}>
                <FolderEdit className="h-4 w-4 text-amber-500" /> Edit Product
              </button>
              <button className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 transition-colors"
                onClick={() => { setItemToDelete({ id: selected.id!, type: 'product', name: contextMenu.category! }); setDeleteConfirmOpen(true); setContextMenu(prev => ({ ...prev, visible: false })); }}>
                <FolderEdit className="h-4 w-4" /> Delete Product
              </button>
            </>
          ) : contextMenu.isSub ? (
            <>
              <button className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300 transition-colors"
                onClick={() => { setViewMode('addProduct'); setContextMenu(prev => ({ ...prev, visible: false })); }}>
                <PackagePlus className="h-4 w-4 text-blue-500" /> Add Product
              </button>
              <button className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300 transition-colors"
                onClick={() => { setViewMode('edit'); setContextMenu(prev => ({ ...prev, visible: false })); }}>
                <FolderEdit className="h-4 w-4 text-amber-500" /> Edit Sub Category
              </button>
              <button className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 transition-colors"
                onClick={() => { setItemToDelete({ id: selected.id!, type: 'sub', name: contextMenu.category! }); setDeleteConfirmOpen(true); setContextMenu(prev => ({ ...prev, visible: false })); }}>
                <FolderEdit className="h-4 w-4" /> Delete Sub Category
              </button>
            </>
          ) : (
            <>
              <button className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300 transition-colors"
                onClick={() => { setViewMode('createSub'); setContextMenu(prev => ({ ...prev, visible: false })); }}>
                <FolderPlus className="h-4 w-4 text-green-500" /> Add Sub Category
              </button>
              <button className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300 transition-colors"
                onClick={() => { setViewMode('edit'); setContextMenu(prev => ({ ...prev, visible: false })); }}>
                <FolderEdit className="h-4 w-4 text-amber-500" /> Edit Category
              </button>
              <button className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 transition-colors"
                onClick={() => { setItemToDelete({ id: selected.id!, type: 'category', name: contextMenu.category! }); setDeleteConfirmOpen(true); setContextMenu(prev => ({ ...prev, visible: false })); }}>
                <FolderEdit className="h-4 w-4" /> Delete Category
              </button>
            </>
          )}
        </div>
      )}

      {/* Main Container Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Manage Categories & Products
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search category or product..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
              />
            </div>

            {/* Create Action */}
            <button
              onClick={() => { setViewMode('newCategory'); }}
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> New Category
            </button>
          </div>
        </div>

        {/* Main Layout Split View */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Tree Panel */}
          <div className="w-full lg:w-[420px] shrink-0 bg-slate-50/50 dark:bg-slate-950/50 rounded-xl border border-slate-100 dark:border-slate-800/80 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Category Tree</h2>
                <p className="text-[10px] text-slate-400 italic">Right-click for options</p>
              </div>
            </div>
            {selected.name && (
              <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Selection:</span>
                  {selected.isProduct && selected.specifications && selected.specifications.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200/50">
                      <ShieldCheck className="h-3 w-3" />
                      {selected.specifications.length} Standard{selected.specifications.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <p className="font-semibold text-slate-800 dark:text-slate-100 break-words leading-tight">
                  {selected.name}
                </p>
                {selected.isProduct && selected.specifications && selected.specifications.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {selected.specifications.slice(0, 3).map((std, i) => (
                      <span key={i} className="text-[9px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded">
                        {std}
                      </span>
                    ))}
                    {selected.specifications.length > 3 && (
                      <span className="text-[9px] font-medium text-slate-400 px-1">
                        +{selected.specifications.length - 3} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
            <div className="space-y-0.5 max-h-[700px] overflow-y-auto overflow-x-hidden pr-1">
              {isInitialLoading ? (
                <div className="flex flex-col items-center justify-center py-10 space-y-3">
                  <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                  <p className="text-xs text-slate-500 font-medium animate-pulse">Loading categories...</p>
                </div>
              ) : (
                filteredCategories.length > 0 ? filteredCategories.map((cat, index) => renderCategory(cat, index)) : (
                  <div className="text-center py-4 text-xs text-slate-400">No matching categories found</div>
                )
              )}
            </div>
          </div>

          {(() => {
            const getProductCategoryInfo = () => {
              let catName = '';
              let subName = '';
              if (viewMode === 'edit' && selected.isProduct) {
                for (const cat of categories) {
                  const sub = cat.sub.find(s => s.id === selected.parentId || s.id === selected.subcategoryId);
                  if (sub) { catName = cat.name; subName = sub.name; break; }
                }
              } else if (viewMode === 'addProduct') {
                const cat = categories.find(c => c.id === selected.parentId || c.id === selected.categoryId);
                if (cat) catName = cat.name;
                subName = selected.name;
              }
              return { catName, subName };
            };
            const productCatInfo = getProductCategoryInfo();
            return (
              <div className="flex-1 bg-slate-50/50 dark:bg-slate-950/50 rounded-xl border border-slate-100 dark:border-slate-800/80 p-6 space-y-6">
                {viewMode === 'edit' && !selected.isSub && !selected.isProduct && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <FolderEdit className="h-5 w-5" style={{ color: primaryColor }} />
                      Edit Product Category
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Category Code <span className="text-[10px] text-slate-400 font-normal lowercase">(auto generated)</span>
                        </label>
                        <Input
                          disabled
                          placeholder="Auto Generated"
                          value={formData.code || 'Auto Generated'}
                          className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80 cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Initial <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="e.g. YA"
                          value={formData.initial}
                          onChange={(e) => handleInputChange('initial', e.target.value)}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.initial ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.initial && <p className="text-red-500 text-xs mt-1">{errors.initial}</p>}
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Name of the Category <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="Category name..."
                          value={formData.name}
                          onChange={(e) => handleInputChange('name', e.target.value)}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.name ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Description</label>
                        <Input
                          placeholder="Category description..."
                          value={formData.description}
                          onChange={(e) => handleInputChange('description', e.target.value)}
                          className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-white bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button variant="outline" className="h-9 px-6 font-semibold" onClick={() => setViewMode('edit')}>Cancel</Button>
                      <Button className="h-9 px-6 text-white font-bold" style={{ backgroundColor: primaryColor }} onClick={() => handleSubmit('Update')} disabled={isSubmitting}>
                        {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating...</> : 'Update'}
                      </Button>
                    </div>
                  </motion.div>
                )}

                {viewMode === 'edit' && selected.isSub && !selected.isProduct && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <FolderEdit className="h-5 w-5" style={{ color: primaryColor }} />
                      Edit Sub Category
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sub Category Code</label>
                        <Input
                          placeholder="e.g. PGP01-01"
                          value={formData.code}
                          onChange={(e) => handleInputChange('code', e.target.value)}
                          className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-white bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Name of the Sub Category <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="Sub category name..."
                          value={formData.name}
                          onChange={(e) => handleInputChange('name', e.target.value)}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.name ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button variant="outline" className="h-9 px-6 font-semibold" onClick={() => setViewMode('edit')}>Cancel</Button>
                      <Button className="h-9 px-6 text-white font-bold" style={{ backgroundColor: primaryColor }} onClick={() => handleSubmit('Update')} disabled={isSubmitting}>
                        {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating...</> : 'Update'}
                      </Button>
                    </div>
                  </motion.div>
                )}

                {viewMode === 'edit' && selected.isProduct && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <Package className="h-5 w-5 text-blue-500" />
                      Edit Product
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Product Code</label>
                        <Input disabled placeholder="e.g. PRD0001" value={formData.code} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Article No</label>
                        <Input disabled placeholder="e.g. YA01" value={formData.articleNo} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Product Category</label>
                        <Input disabled placeholder="e.g. YARN" value={productCatInfo.catName} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Product Sub Category</label>
                        <Input disabled placeholder="e.g. COTTON YARN" value={productCatInfo.subName} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Name Of The Product <span className="text-red-500">*</span></label>
                        <Input value={formData.name} onChange={(e) => handleInputChange('name', e.target.value)} className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.name ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")} />
                        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Short Name <span className="text-red-500">*</span></label>
                        <Input placeholder="e.g. YA01" value={formData.shortName} onChange={(e) => handleInputChange('shortName', e.target.value)} className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.shortName ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")} />
                        {errors.shortName && <p className="text-red-500 text-xs mt-1">{errors.shortName}</p>}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">UOM <span className="text-red-500">*</span></label>
                        <CustomSearchSelect
                          value={formData.uom}
                          onChange={(val) => handleInputChange('uom', val)}
                          options={uomOptions}
                          placeholder="Select UOM..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Packing Quantity UOM <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="e.g. Kgs"
                          value={formData.packingQuantityUom}
                          onChange={(e) => handleInputChange('packingQuantityUom', e.target.value)}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.packingQuantityUom ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.packingQuantityUom && <p className="text-red-500 text-xs mt-1">{errors.packingQuantityUom}</p>}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Packing Quantity <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="Enter quantity..."
                          value={formData.packingQuantity}
                          type="number"
                          min="0"
                          step="any"
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'Minus') {
                              e.preventDefault();
                            }
                          }}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val !== '' && Number(val) < 0) return;
                            handleInputChange('packingQuantity', val);
                          }}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.packingQuantity ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.packingQuantity && <p className="text-red-500 text-xs mt-1">{errors.packingQuantity}</p>}
                      </div>
                      <div className="space-y-1 flex items-center pt-5">
                        <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input type="checkbox" checked={formData.isStock} onChange={(e) => handleInputChange('isStock', e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary" />
                          Is Stock
                        </label>
                      </div>
                      <div className="space-y-1 sm:col-span-2 md:col-span-2">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Description <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter description..." value={formData.description} onChange={(e) => handleInputChange('description', e.target.value)} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-white bg-white" />
                      </div>

                      {/* Professional UI for p_quality_standard */}
                      <QualityStandardsField
                        value={formData.specifications}
                        onChange={(stds) => handleInputChange('specifications', stds)}
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button variant="outline" className="h-9 px-6 font-semibold" onClick={() => setViewMode('edit')}>Cancel</Button>
                      <Button className="h-9 px-6 text-white font-bold" style={{ backgroundColor: primaryColor }} onClick={() => handleSubmit('Update')} disabled={isSubmitting}>
                        {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating...</> : 'Update'}
                      </Button>
                    </div>
                  </motion.div>
                )}

                {viewMode === 'newCategory' && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <Plus className="h-5 w-5" style={{ color: primaryColor }} /> New Product Category
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Category Code <span className="text-[10px] text-slate-400 font-normal lowercase">(auto generated)</span>
                        </label>
                        <Input
                          disabled
                          placeholder="Auto Generated"
                          value="Auto Generated"
                          className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80 cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Initial <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="e.g. WV"
                          value={formData.initial}
                          onChange={(e) => handleInputChange('initial', e.target.value)}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.initial ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.initial && <p className="text-red-500 text-xs mt-1">{errors.initial}</p>}
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Name of the Category <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="Category name..."
                          value={formData.name}
                          onChange={(e) => handleInputChange('name', e.target.value)}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.name ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Description</label>
                        <Input
                          placeholder="Category description..."
                          value={formData.description}
                          onChange={(e) => handleInputChange('description', e.target.value)}
                          className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-white bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button variant="outline" className="h-9 px-6 font-semibold" onClick={() => setViewMode('edit')}>Cancel</Button>
                      <Button className="h-9 px-6 text-white font-bold" style={{ backgroundColor: primaryColor }} onClick={() => handleSubmit('Category creation')} disabled={isSubmitting}>
                        {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...</> : 'Create Category'}
                      </Button>
                    </div>
                  </motion.div>
                )}

                {viewMode === 'createSub' && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <FolderPlus className="h-5 w-5 text-green-500" /> Add Sub Category
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Category Group</label>
                        <Input defaultValue={selected.name} disabled className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sub Category Code</label>
                        <Input
                          placeholder="e.g. PGP01-01"
                          value={formData.code}
                          onChange={(e) => handleInputChange('code', e.target.value)}
                          className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-white bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Name of the Sub Category <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="Sub category name..."
                          value={formData.name}
                          onChange={(e) => handleInputChange('name', e.target.value)}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.name ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button variant="outline" className="h-9 px-6 font-semibold" onClick={() => setViewMode('edit')}>Cancel</Button>
                      <Button className="h-9 px-6 text-white font-bold" style={{ backgroundColor: primaryColor }} onClick={() => handleSubmit('Sub-category creation')} disabled={isSubmitting}>
                        {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...</> : 'Create Sub Category'}
                      </Button>
                    </div>
                  </motion.div>
                )}

                {viewMode === 'addProduct' && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <PackagePlus className="h-5 w-5 text-blue-500" /> Add Product
                    </h2>
                    <p className="text-xs text-slate-500">Adding product to: <strong className="text-slate-700 dark:text-slate-200">{selected.name}</strong></p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Product Code</label>
                        <Input disabled placeholder="e.g. PRD0001" value={formData.code} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Article No</label>
                        <Input disabled placeholder="e.g. YA01" value={formData.articleNo} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Product Category</label>
                        <Input disabled placeholder="e.g. YARN" value={productCatInfo.catName} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Product Sub Category</label>
                        <Input disabled placeholder="e.g. COTTON YARN" value={productCatInfo.subName} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 bg-slate-100 opacity-80" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Name Of The Product <span className="text-red-500">*</span></label>
                        <Input value={formData.name} onChange={(e) => handleInputChange('name', e.target.value)} className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.name ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")} />
                        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Short Name <span className="text-red-500">*</span></label>
                        <Input placeholder="e.g. YA01" value={formData.shortName} onChange={(e) => handleInputChange('shortName', e.target.value)} className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.shortName ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")} />
                        {errors.shortName && <p className="text-red-500 text-xs mt-1">{errors.shortName}</p>}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">UOM <span className="text-red-500">*</span></label>
                        <CustomSearchSelect
                          value={formData.uom}
                          onChange={(val) => handleInputChange('uom', val)}
                          options={uomOptions}
                          placeholder="Select UOM..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Packing Quantity UOM <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="e.g. Kgs"
                          value={formData.packingQuantityUom}
                          onChange={(e) => handleInputChange('packingQuantityUom', e.target.value)}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.packingQuantityUom ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.packingQuantityUom && <p className="text-red-500 text-xs mt-1">{errors.packingQuantityUom}</p>}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Packing Quantity <span className="text-red-500">*</span></label>
                        <Input
                          placeholder="Enter quantity..."
                          value={formData.packingQuantity}
                          type="number"
                          min="0"
                          step="any"
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'Minus') {
                              e.preventDefault();
                            }
                          }}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val !== '' && Number(val) < 0) return;
                            handleInputChange('packingQuantity', val);
                          }}
                          className={cn("h-10 dark:bg-slate-800 dark:text-white bg-white", errors.packingQuantity ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
                        />
                        {errors.packingQuantity && <p className="text-red-500 text-xs mt-1">{errors.packingQuantity}</p>}
                      </div>
                      <div className="space-y-1 flex items-center pt-5">
                        <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input type="checkbox" checked={formData.isStock} onChange={(e) => handleInputChange('isStock', e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary" />
                          Is Stock
                        </label>
                      </div>
                      <div className="space-y-1 sm:col-span-2 md:col-span-2">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Description <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter description..." value={formData.description} onChange={(e) => handleInputChange('description', e.target.value)} className="h-10 dark:bg-slate-800 dark:border-slate-700 dark:text-white bg-white" />
                      </div>

                      {/* Professional UI for p_quality_standard */}
                      <QualityStandardsField
                        value={formData.specifications}
                        onChange={(stds) => handleInputChange('specifications', stds)}
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button variant="outline" className="h-9 px-6 font-semibold" onClick={() => setViewMode('edit')}>Cancel</Button>
                      <Button className="h-9 px-6 text-white font-bold" style={{ backgroundColor: primaryColor }} onClick={() => handleSubmit('Product addition')} disabled={isSubmitting}>
                        {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Adding...</> : 'Add Product'}
                      </Button>
                    </div>
                  </motion.div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmationDeleteBox
        isOpen={deleteConfirmOpen}
        onClose={() => { setDeleteConfirmOpen(false); setItemToDelete(null); }}
        onConfirm={handleDelete}
        isDeleting={isDeleting}
        title={`Delete ${itemToDelete?.name}?`}
        description={`Are you sure you want to delete this ${itemToDelete?.type}? This action cannot be undone.`}
      />
    </motion.div>
  );
}
