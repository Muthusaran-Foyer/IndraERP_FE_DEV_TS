import React, { useState, useMemo, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CustomMultiSearchSelect } from '@/components/ui/CustomMultiSearchSelect';
import { Badge } from '@/components/ui/badge';
import {
  Scale,
  Award,
  Building2,
  Package,
  FileText,
  Info,
  AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { tradingSupplierOfferService } from '@/services/trading/tradingSupplierOfferService';
import { getCurrencySymbol } from '@/utils/currencyUtils';

interface CustomerOfferOption {
  label: string;
  value: string;
}

interface SupplierColumn {
  id: string;
  name: string;
  code: string;
}

interface ProductMatrixRow {
  id: string;
  productName: string;
  articleCode: string;
  uom: string;
  supplierPrices: Record<string, number>;
  supplierCurrencies: Record<string, string>;
}

interface CustomerOfferData {
  offerCode: string;
  customerName: string;
  suppliers: SupplierColumn[];
  products: ProductMatrixRow[];
}

interface TradingSupplierComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  offerOptions?: CustomerOfferOption[];
  initialOfferId?: string;
  onApplyPrice?: (productId: string, supplierId: string, price: number) => void;
}

export const TradingSupplierComparisonModal: React.FC<TradingSupplierComparisonModalProps> = ({
  isOpen,
  onClose,
  offerOptions = [],
  initialOfferId = '',
  onApplyPrice,
}) => {
  const [selectedOfferCodes, setSelectedOfferCodes] = useState<string[]>(
    initialOfferId ? [initialOfferId] : []
  );
  const [fetchedOptions, setFetchedOptions] = useState<CustomerOfferOption[]>([]);
  const [rawOffersMap, setRawOffersMap] = useState<Record<string, any>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      tradingSupplierOfferService.getSupplierOffersAdditional().then((res: any) => {
        const list = res?.results || res?.data?.results || res?.data || (Array.isArray(res) ? res : []);
        if (Array.isArray(list) && list.length > 0) {
          const options = list.map((item: any) => {
            const suppName = item.com_id?.com_displayname || item.com_id?.com_name || item.supplier_name || '-';
            const code = item.offer_code || `TRO-${item.id}`;
            const offerNo = item.offer_no ? ` (#${item.offer_no})` : '';
            return {
              label: `${code} - ${suppName}${offerNo}`,
              value: String(item.id),
            };
          });
          setFetchedOptions(options);

          const map: Record<string, any> = {};
          list.forEach((item: any) => {
            map[String(item.id)] = item;
            if (item.offer_code) map[item.offer_code] = item;
          });
          setRawOffersMap(map);

          if (selectedOfferCodes.length === 0) {
            setSelectedOfferCodes(options.map(o => o.value));
          }
        } else {
          setFetchedOptions([]);
          setRawOffersMap({});
          setSelectedOfferCodes([]);
        }
        setIsLoading(false);
      }).catch((err) => {
        console.error("Failed to load trading supplier offers for comparison modal", err);
        setIsLoading(false);
      });
    }
  }, [isOpen]);

  const activeOptions = fetchedOptions.length > 0 ? fetchedOptions : offerOptions;

  const currentOfferData: CustomerOfferData = useMemo(() => {
    const selectedRaws = selectedOfferCodes
      .map(code => rawOffersMap[code])
      .filter(Boolean);

    if (selectedRaws.length === 0) {
      return {
        offerCode: '-',
        customerName: '-',
        suppliers: [],
        products: [],
      };
    }

    const suppliersMap = new Map<string, SupplierColumn>();
    const productsMap = new Map<string, ProductMatrixRow>();
    const customerNames = new Set<string>();

    selectedRaws.forEach(raw => {
      const suppId = String(raw.com_id?.id || (typeof raw.com_id === 'number' || typeof raw.com_id === 'string' ? raw.com_id : '') || `sup-${raw.id}`);
      const suppName = raw.com_id?.com_displayname || raw.com_id?.com_name || raw.supplier_name || `Supplier ${raw.id}`;
      const suppCode = raw.com_id?.com_code || `SUP-${raw.id}`;

      if (raw.cust_id?.com_displayname || raw.cust_id?.com_name) {
        customerNames.add(raw.cust_id?.com_displayname || raw.cust_id?.com_name);
      }

      if (!suppliersMap.has(suppId)) {
        suppliersMap.set(suppId, {
          id: suppId,
          name: suppName,
          code: suppCode,
        });
      }

      const lineItems = raw.OFFER_ID_inTblOffersMasterTrading || raw.OFFER_ID_inTblOffersMaster || raw.items || [];
      lineItems.forEach((item: any, idx: number) => {
        const pObj = item.product_id || {};
        const pName = pObj.p_name || pObj.p_short_name || item.product_name || item.category_name || `Item #${idx + 1}`;
        const pArtCode = pObj.p_article_no || pObj.p_code || item.product_short_name || `ART-${item.id || idx + 1}`;
        const uom = pObj.p_packing_quantity_uom || item.uom || 'PCS';
        const priceNum = parseFloat(item.price) || 0;
        const curSym = getCurrencySymbol(item.currency || item.currency_code || item.currency_id || raw.currency || raw.currency_id);

        const prodKey = pArtCode || pName;

        if (!productsMap.has(prodKey)) {
          productsMap.set(prodKey, {
            id: String(item.id || idx),
            productName: pName,
            articleCode: pArtCode,
            uom: uom,
            supplierPrices: {
              [suppId]: priceNum,
            },
            supplierCurrencies: {
              [suppId]: curSym,
            },
          });
        } else {
          const existing = productsMap.get(prodKey)!;
          existing.supplierPrices[suppId] = priceNum;
          if (!existing.supplierCurrencies) existing.supplierCurrencies = {};
          existing.supplierCurrencies[suppId] = curSym;
        }
      });
    });

    const offerCodesStr = selectedRaws.map(r => r.offer_code || `TRO-${r.id}`).join(', ');
    const custNamesStr = customerNames.size > 0 ? Array.from(customerNames).join(', ') : '-';

    return {
      offerCode: offerCodesStr,
      customerName: custNamesStr,
      suppliers: Array.from(suppliersMap.values()),
      products: Array.from(productsMap.values()),
    };
  }, [selectedOfferCodes, rawOffersMap]);

  const rowsWithLowest = useMemo(() => {
    return currentOfferData.products.map((prod) => {
      const prices = Object.values(prod.supplierPrices);
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      return {
        ...prod,
        minPrice,
      };
    });
  }, [currentOfferData]);

  const handleApply = (productId: string, supplierId: string, price: number, sym: string = '$') => {
    if (onApplyPrice) {
      onApplyPrice(productId, supplierId, price);
    }
    toast.success(`Applied price ${sym}${price.toFixed(2)} for ${productId}`);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[96vw] xl:max-w-[92vw] 2xl:max-w-[88vw] w-full p-0 overflow-hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl flex flex-col h-[92vh] max-h-[92vh]">
        {/* Modal Header */}
        <DialogHeader className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex flex-row items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                Trading Supplier Price Matrix Comparison
                <Badge variant="secondary" className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  Trading Module
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Select one or more Trading Supplier Offers to compare supplier prices side-by-side.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Body Section */}
        <div className="p-4 sm:p-5 flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
          {/* Top Control Bar: Multi-Select Supplier Offer Dropdown Selector & Compact KPIs */}
          <div className="bg-gradient-to-r from-slate-50 to-indigo-50/40 dark:from-slate-800/40 dark:to-indigo-950/20 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shrink-0">
            <div className="w-full md:w-[460px] space-y-1 text-left">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-indigo-600" /> Select Trading Supplier Offers
              </label>
              <CustomMultiSearchSelect
                options={activeOptions}
                value={selectedOfferCodes}
                onChange={(vals) => setSelectedOfferCodes(vals)}
                placeholder="Select Trading Supplier Offers..."
              />
            </div>

            {/* Summary KPIs - Compact Row */}
            <div className="flex items-center gap-2.5 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-2 md:pt-0 border-slate-200 dark:border-slate-700">
              <div className="text-left px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xs">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Customer</span>
                <span className="text-xs font-extrabold text-slate-800 dark:text-white truncate max-w-[160px] block">
                  {currentOfferData.customerName}
                </span>
              </div>
              <div className="text-left px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xs">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Total Products</span>
                <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 block">
                  {currentOfferData.products.length} Items
                </span>
              </div>
              <div className="text-left px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 shadow-xs">
                <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                  <Building2 className="h-3 w-3" /> Suppliers Quoted
                </span>
                <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 block">
                  {currentOfferData.suppliers.length} Suppliers
                </span>
              </div>
            </div>
          </div>

          {/* Matrix Comparison Table Wrapper */}
          {isLoading ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 font-semibold">
              Loading trading offer matrix data...
            </div>
          ) : rowsWithLowest.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center border border-dashed rounded-xl bg-slate-50/50 dark:bg-slate-900/50 text-slate-500">
              <AlertCircle className="h-8 w-8 text-slate-400 mb-2 opacity-60" />
              <p className="text-sm font-semibold">No Offer Products Selected</p>
              <p className="text-xs text-slate-400">Select one or more trading supplier offers from the multi-select dropdown above to view the comparison matrix.</p>
            </div>
          ) : (
            <div className="flex-1 min-h-0 rounded-xl border border-slate-200 dark:border-slate-800 overflow-auto bg-white dark:bg-slate-900 shadow-xs relative">
              <table className="w-full text-left text-xs border-collapse min-w-[650px]">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20 shadow-xs">
                  <tr>
                    <th className="px-3 py-2.5 min-w-[200px] max-w-[280px] bg-slate-100 dark:bg-slate-800 sticky left-0 z-30 shadow-xs border-r border-slate-200/80 dark:border-slate-700 text-xs">
                      Product / Article
                    </th>
                    <th className="px-2 py-2.5 w-16 text-center bg-slate-100 dark:bg-slate-800 text-xs">
                      UOM
                    </th>
                    {currentOfferData.suppliers.map((supplier) => (
                      <th
                        key={supplier.id}
                        className="px-2 py-2.5 text-center min-w-[125px] sm:min-w-[135px] max-w-[160px] border-l border-slate-200/80 dark:border-slate-800"
                      >
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="font-extrabold text-slate-900 dark:text-white tracking-normal text-xs truncate max-w-full" title={supplier.name}>
                            {supplier.name}
                          </span>
                          <span className="text-[9px] text-slate-400 font-mono font-normal truncate max-w-full">
                            {supplier.code}
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                  {rowsWithLowest.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      {/* Product Name & Article Code */}
                      <td className="px-3 py-2.5 bg-white dark:bg-slate-900 sticky left-0 z-10 border-r border-slate-200/80 dark:border-slate-800 max-w-[280px]">
                        <div className="flex items-start gap-2">
                          <Package className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 dark:text-white text-xs leading-tight line-clamp-2" title={product.productName}>
                              {product.productName}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                              {product.articleCode}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* UOM */}
                      <td className="px-2 py-2.5 text-center font-semibold text-slate-500 font-mono text-xs">
                        {product.uom}
                      </td>

                      {/* Supplier Price Columns */}
                      {currentOfferData.suppliers.map((supplier) => {
                        const price = product.supplierPrices[supplier.id];
                        const sym = product.supplierCurrencies?.[supplier.id] || '$';
                        const isLowest = price !== undefined && price === product.minPrice;

                        return (
                          <td
                            key={supplier.id}
                            className={`px-2 py-2.5 text-center border-l border-slate-100 dark:border-slate-800/80 transition-all ${
                              isLowest
                                ? 'bg-emerald-100/70 dark:bg-emerald-950/60 font-black text-emerald-900 dark:text-emerald-200'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {price !== undefined ? (
                              <div className="flex flex-col items-center justify-center gap-0.5">
                                <span
                                  className={`font-mono text-xs ${
                                    isLowest
                                      ? 'text-emerald-700 dark:text-emerald-300 font-black text-xs sm:text-sm'
                                      : 'font-bold'
                                  }`}
                                >
                                  {sym}{price.toFixed(2)}
                                </span>
                                {isLowest && (
                                  <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[8px] font-black px-1.5 py-0 rounded-full flex items-center gap-0.5 uppercase tracking-wider shadow-xs">
                                    <Award className="h-2.5 w-2.5" /> Lowest
                                  </Badge>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600 text-xs">-</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Note Banner */}
          <div className="flex items-center gap-2 p-2.5 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl border border-blue-100 dark:border-blue-900/40 text-blue-700 dark:text-blue-300 text-[11px] shrink-0">
            <Info className="h-3.5 w-3.5 shrink-0 text-blue-600" />
            <span>
              <strong>Trading Product-Supplier Matrix View:</strong> Displays Trading Supplier Offers from <code>/api/tradingapp/tbloffersmastertrading/additional/</code> side-by-side. Lowest unit price per product row is highlighted in green.
            </span>
          </div>
        </div>

        {/* Modal Footer */}
        <DialogFooter className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 shrink-0 flex flex-row justify-between items-center">
          <div className="text-xs text-slate-500 font-medium">
            Selected Offers: <span className="font-bold text-slate-800 dark:text-slate-200">{selectedOfferCodes.length > 0 ? `${selectedOfferCodes.length} offer(s) selected` : 'None'}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 px-6 font-semibold h-8 text-xs rounded-xl"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
