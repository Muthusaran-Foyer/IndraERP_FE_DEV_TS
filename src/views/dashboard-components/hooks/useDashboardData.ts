import { useState, useEffect } from 'react';
import { apiClient } from '@/lib/api-client';

export interface DashboardPayload {
  business_type: string;
  start_date: string;
  end_date: string;
}

export function useDashboardData(payload: DashboardPayload) {
  const [data, setData] = useState<any>({
    kpiData: null,
    revenueTrend: null,
    departmentPerformance: null,
    topSalesmen: null,
    topCustomers: null,
    productTrend: null,
    countryRevenue: null,
    quickInsights: null,
    exceptionMetrics: null,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTrigger, setReloadTrigger] = useState<number>(0);

  const refetch = () => setReloadTrigger(prev => prev + 1);

  useEffect(() => {
    let isMounted = true;

    const fetchAll = async () => {
      setLoading(true);
      setError(null);

      try {
        const basePath = '/api/work-management/executive-dashboard';
        const normalizedPayload = {
          ...payload,
          business_type: payload.business_type === 'stores' ? 'store' : payload.business_type
        };
        
        // Fetch all 7 endpoints concurrently
        const [
          summaryRes,
          revenueRes,
          deptRes,
          performersRes,
          productRes,
          insightsRes,
          exceptionRes
        ] = await Promise.all([
          apiClient.post<any>(`${basePath}/summary-cards/`, normalizedPayload),
          apiClient.post<any>(`${basePath}/revenue-trend/`, normalizedPayload),
          apiClient.post<any>(`${basePath}/department-performance/`, normalizedPayload),
          apiClient.post<any>(`${basePath}/top-performers/`, normalizedPayload),
          apiClient.post<any>(`${basePath}/product-country-analytics/`, normalizedPayload),
          apiClient.post<any>(`${basePath}/quick-insights/`, normalizedPayload),
          apiClient.post<any>(`${basePath}/exception-monitoring/`, normalizedPayload),
        ]);

        if (!isMounted) return;

        // --- 1. Summary Cards (KPIs) ---
        const summaryData = summaryRes.data?.data || {};
        const mappedKpiData: any[] = [];
        if (summaryData.total_revenue) {
          mappedKpiData.push({
            id: 'revenue',
            title: 'Total Revenue',
            value: summaryData.total_revenue.formatted_value,
            growth: summaryData.total_revenue.change_vs_ly_pct,
            comparison: summaryData.total_revenue.compare_label,
            status: summaryData.total_revenue.change_vs_ly_pct >= 0 ? 'success' : 'danger',
            icon: 'revenue',
            trend: summaryData.total_revenue.trend_sparkline
          });
        }
        if (summaryData.total_orders) {
          mappedKpiData.push({
            id: 'orders',
            title: summaryData.total_orders.label || 'Total Orders',
            value: summaryData.total_orders.formatted_value,
            subValue: summaryData.total_orders.badge_text,
            status: 'info',
            icon: 'orders',
            trend: summaryData.total_orders.trend_sparkline
          });
        }
        if (summaryData.total_invoices) {
          mappedKpiData.push({
            id: 'invoices',
            title: summaryData.total_invoices.label || 'Total Invoices',
            value: summaryData.total_invoices.formatted_value,
            subValue: summaryData.total_invoices.badge_text,
            status: 'warning',
            icon: 'invoice',
            trend: summaryData.total_invoices.trend_sparkline
          });
        }
        if (summaryData.total_shipments) {
          mappedKpiData.push({
            id: 'shipments',
            title: 'Total Shipments',
            value: summaryData.total_shipments.formatted_value,
            growth: summaryData.total_shipments.change_vs_ly_pct,
            comparison: summaryData.total_shipments.compare_label,
            status: 'success',
            icon: 'shipments',
            trend: summaryData.total_shipments.trend_sparkline
          });
        }
        if (summaryData.top_customer) {
          mappedKpiData.push({
            id: 'customer',
            title: 'Top Customer',
            value: summaryData.top_customer.customer_name,
            subValue: summaryData.top_customer.formatted_value,
            status: 'info',
            icon: 'customer',
            trend: summaryData.top_customer.trend_sparkline
          });
        }
        if (summaryData.top_salesman) {
          mappedKpiData.push({
            id: 'salesman',
            title: 'Top Salesman',
            value: summaryData.top_salesman.salesman_name,
            subValue: summaryData.top_salesman.formatted_value,
            status: 'warning',
            icon: 'salesman',
            trend: summaryData.top_salesman.trend_sparkline
          });
        }

        // --- 2. Revenue Trend & Currency ---
        const revData = revenueRes.data?.data || {};
        const mappedRevenueTrend = {
          months: revData.revenue_trend_monthly?.months || [],
          series: (revData.revenue_trend_monthly?.currencies || []).map((c: any) => ({
            name: c.currency,
            data: c.data
          })),
          totalFormatted: revData.revenue_by_currency?.total_converted_formatted || '€0.00',
          currencyBreakdown: (revData.revenue_by_currency?.breakdown || []).map((c: any) => ({
            currency: c.currency,
            revenue: c.formatted_value,
            rawRevenue: c.raw_value,
            share: c.percentage
          }))
        };

        // --- 3. Department Performance ---
        const dept = deptRes.data?.data || {};
        const categories = dept.categories || [];
        const series = dept.series || [];
        const actualSeries = series.find((s: any) => s.name === 'Actual')?.data || [];
        const targetSeries = series.find((s: any) => s.name === 'Target')?.data || [];
        const mappedDeptPerformance = categories.map((cat: string, i: number) => ({
          name: cat,
          current: actualSeries[i] || 0,
          last: targetSeries[i] || 0
        }));

        // --- 4. Top Performers ---
        const perfData = performersRes.data?.data || {};
        const mappedTopSalesmen = (perfData.top_5_salesman || []).map((s: any) => ({
          name: s.salesman_name,
          revenueFormatted: s.revenue_formatted,
          revenueRaw: s.revenue_raw,
          share: s.share_pct
        }));
        const mappedTopCustomers = (perfData.top_5_customers || []).map((c: any) => ({
          name: c.customer_name,
          revenueFormatted: c.revenue_formatted,
          revenueRaw: c.revenue_raw
        }));

        // --- 5. Product & Country Analytics ---
        const prodCountry = productRes.data?.data || {};
        const mappedProductTrend = {
          months: prodCountry.product_revenue_trend_monthly?.months || [],
          series: (prodCountry.product_revenue_trend_monthly?.products || []).map((p: any) => ({
            name: p.product_name,
            data: p.data
          })),
          topProducts: (prodCountry.top_products || []).length > 0
            ? prodCountry.top_products.map((p: any) => ({
                name: p.product_name,
                revenueRaw: p.revenue_raw,
                revenueFormatted: p.revenue_formatted,
                share: p.share_pct
              }))
            : (() => {
                const products = prodCountry.product_revenue_trend_monthly?.products || [];
                const totals = products.map((p: any) => (p.data || []).reduce((a: number, b: number) => a + Number(b || 0), 0));
                const grandTotal = totals.reduce((a: number, b: number) => a + b, 0);
                return products.map((p: any, idx: number) => {
                  const total = totals[idx];
                  return {
                    name: p.product_name,
                    revenueRaw: total,
                    revenueFormatted: '€' + Number(total || 0).toFixed(2) + 'M',
                    share: grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0
                  };
                });
              })()
        };
        const mappedCountryRevenue = (prodCountry.revenue_by_country || []).map((c: any) => ({
          country: c.country,
          revenue: c.revenue_formatted,
          rawRevenue: c.revenue_raw
        }));

        // --- 6. Quick Insights ---
        const insights = insightsRes.data?.data || [];
        // Optional: Map 'type' to explicit colors if needed by the UI, though UI can do it based on type.
        const mappedInsights = insights.map((i: any) => ({
          ...i,
          color: i.type === 'positive' ? 'green' : i.type === 'critical' ? 'red' : 'blue'
        }));

        // --- 7. Exception Monitoring ---
        const exceptionData = exceptionRes.data?.data || {};
        const debitNoteApi = exceptionData.debit_note_not_raised || {};
        const shippedApi = exceptionData.invoiced_but_shipment_not_generated || {};
        
        const mappedExceptionMetrics = {
          months: debitNoteApi.trend?.months || [],
          debitNote: {
            totalPending: debitNoteApi.summary_kpis?.total_pending_count || 0,
            pendingAmount: debitNoteApi.summary_kpis?.pending_amount_formatted || '€0',
            avgAging: `${debitNoteApi.summary_kpis?.avg_aging_days || 0} Days`,
            over30Days: debitNoteApi.summary_kpis?.over_30_days_count || 0,
            trend: debitNoteApi.trend?.values || [],
            topCustomers: (debitNoteApi.top_5_customers || []).map((c: any) => ({
              name: c.customer_name,
              amount: c.pending_amount_formatted
            }))
          },
          shipped: {
            pendingShipments: shippedApi.summary_kpis?.pending_shipments_count || 0,
            pendingValue: shippedApi.summary_kpis?.pending_value_formatted || '€0',
            avgDelay: `${shippedApi.summary_kpis?.avg_delay_days || 0} Days`,
            over30Days: shippedApi.summary_kpis?.over_30_days_count || 0,
            trendShipped: shippedApi.shipment_vs_invoice_trend?.shipped_count || [],
            trendInvoiced: shippedApi.shipment_vs_invoice_trend?.invoiced_count || [],
            topCountries: (shippedApi.top_5_countries || []).map((c: any) => ({
              name: c.country,
              amount: c.pending_value_formatted
            }))
          }
        };

        setData({
          kpiData: mappedKpiData,
          revenueTrend: mappedRevenueTrend,
          departmentPerformance: mappedDeptPerformance,
          topSalesmen: mappedTopSalesmen,
          topCustomers: mappedTopCustomers,
          productTrend: mappedProductTrend,
          countryRevenue: mappedCountryRevenue,
          quickInsights: mappedInsights,
          exceptionMetrics: mappedExceptionMetrics,
        });

      } catch (err: any) {
        if (isMounted) {
          setError(err.message || 'Failed to fetch dashboard data');
          console.error(err);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchAll();

    return () => {
      isMounted = false;
    };
  }, [payload.business_type, payload.start_date, payload.end_date, reloadTrigger]);

  return { data, loading, error, refetch };
}
