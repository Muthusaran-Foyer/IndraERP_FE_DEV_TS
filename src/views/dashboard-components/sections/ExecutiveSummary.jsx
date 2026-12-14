import React, { useState } from 'react';
import Chart from 'react-apexcharts';

import { LayoutDashboard, MoreHorizontal, TrendingUp, BarChart2, Package, FileText, User, AlertCircle, AlertTriangle, Clock, Calendar } from 'lucide-react';
import KPICard from '../components/KPICard';
import ChartCard from '../components/ChartCard';
import CYvsLY from './CYvsLY';

const chartColors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
const CURRENCY_HEX_MAP = {
  EUR: '#3B82F6', // Blue
  USD: '#10B981', // Green
  GBP: '#F59E0B', // Amber
  INR: '#EF4444', // Red
  AED: '#8B5CF6', // Purple
  CAD: '#06B6D4',
  AUD: '#EC4899',
  JPY: '#14B8A6',
  CHF: '#F97316',
  CNY: '#6366F1'
};

const DYNAMIC_PALETTE = [
  '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
  '#06B6D4', '#EC4899', '#14B8A6', '#F97316', '#6366F1',
  '#E11D48', '#84CC16', '#0EA5E9', '#A855F7', '#D97706'
];

const CURRENCY_COLORS = DYNAMIC_PALETTE;

const getCurrencyColor = (currName, idx = 0) => {
  if (currName && CURRENCY_HEX_MAP[currName]) return CURRENCY_HEX_MAP[currName];
  return DYNAMIC_PALETTE[idx % DYNAMIC_PALETTE.length];
};

const getCurrencySymbol = (code) => {
  const map = {
    EUR: '€',
    USD: '$',
    GBP: '£',
    INR: '₹',
    AED: 'AED ',
    CAD: 'CA$',
    AUD: 'A$',
    JPY: '¥',
    CHF: 'CHF ',
    CNY: '¥',
    SGD: 'SG$'
  };
  return map[code] || (code ? `${code} ` : '');
};

function barLabel(item, context) {
  if ((item.value ?? 0) > 10) {
    return 'High';
  }
  return context.bar.height < 30 ? null : `${item.value?.toFixed(1)}M`;
}

export default function ExecutiveSummary({ data, activeFilter }) {
  const { startDate, endDate } = activeFilter || {};

  const getFinancialYearText = (startStr) => {
    const now = new Date();
    const defaultFyStart = now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
    if (!startStr) return `Financial Year: ${defaultFyStart} - ${defaultFyStart + 1}`;
    try {
      const [sY, sM] = startStr.split('-').map(Number);
      if (!Number.isFinite(sY) || !Number.isFinite(sM)) {
        return `Financial Year: ${defaultFyStart} - ${defaultFyStart + 1}`;
      }
      const fyStart = sM >= 4 ? sY : sY - 1;
      const fyEnd = fyStart + 1;
      return `Financial Year: ${fyStart} - ${fyEnd}`;
    } catch {
      return `Financial Year: ${defaultFyStart} - ${defaultFyStart + 1}`;
    }
  };

  const financialYearText = getFinancialYearText(startDate);

  const {
    kpiData = [],
    revenueTrend = { months: [], series: [], currencyBreakdown: [] },
    departmentPerformance = [],
    topSalesmen = [],
    topCustomers = [],
    productTrend = { months: [], series: [] },
    countryRevenue = [],
    quickInsights = [],
    exceptionMetrics = {}
  } = data || {};

  // Quarterly Performance: Q4 (Jan - Mar), Q1 (Apr - Jun), Q2 (Jul - Sep), Q3 (Oct - Dec)
  const quarterlyTotals = [0, 0, 0, 0];
  (revenueTrend.series || []).forEach((curr) => {
    (curr.data || []).forEach((val, idx) => {
      const num = Number(val || 0);
      const qIdx = Math.floor(idx / 3);
      if (qIdx >= 0 && qIdx < 4) {
        quarterlyTotals[qIdx] += num;
      }
    });
  });

  const quarterlySeries = [
    {
      name: 'Quarterly Revenue',
      data: quarterlyTotals.map((val) => Number(val.toFixed(2)))
    }
  ];

  const quarterlyOpts = {
    chart: { type: 'bar', toolbar: { show: false }, fontFamily: 'Inter' },
    plotOptions: {
      bar: {
        borderRadius: 6,
        columnWidth: '45%',
        distributed: true,
        dataLabels: { position: 'top' }
      }
    },
    colors: ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6'],
    dataLabels: {
      enabled: true,
      formatter: (val) => `€${Number(val).toFixed(0)}M`,
      offsetY: -20,
      style: { fontSize: '11px', fontWeight: 700, colors: ['#334155'] }
    },
    xaxis: {
      categories: ['Q4 (Jan - Mar)', 'Q1 (Apr - Jun)', 'Q2 (Jul - Sep)', 'Q3 (Oct - Dec)'],
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        hideOverlappingLabels: false,
        style: { fontSize: '11px', fontWeight: 600, colors: '#64748B' }
      }
    },
    yaxis: {
      forceNiceScale: true,
      labels: {
        style: { fontSize: '11px', colors: '#64748B' },
        formatter: (v) => `€${Math.round(v)}M`
      }
    },
    legend: { show: false },
    grid: {
      borderColor: '#F1F5F9',
      strokeDashArray: 4
    },
    tooltip: {
      theme: 'light',
      y: {
        formatter: (val) => `€${Number(val).toFixed(2)}M`
      }
    }
  };

  // All series returned dynamically by backend (EUR, USD, GBP, INR + any newly added currencies)
  const seriesToDisplay = revenueTrend.series || [];
  const isSingleCurrency = seriesToDisplay.length === 1;
  const singleCurrName = isSingleCurrency ? seriesToDisplay[0].name : null;

  const revenueTrendOpts = {
    chart: { type: 'line', toolbar: { show: false }, fontFamily: 'Inter' },
    stroke: {
      width: 2.5,
      curve: 'smooth'
    },
    colors: seriesToDisplay.map((s, idx) => getCurrencyColor(s.name, idx)),
    markers: { size: 3.5, strokeWidth: 0, hover: { size: 6 } },
    xaxis: { categories: revenueTrend.months, axisBorder: { show: false }, axisTicks: { show: false } },
    yaxis: seriesToDisplay.map((s, idx) => ({
      seriesName: s.name,
      show: idx === 0,
      min: 0,
      forceNiceScale: true,
      labels: {
        show: idx === 0,
        style: { fontSize: '11px', colors: '#64748B' },
        formatter: (v) => {
          if (v == null || isNaN(v)) return '0';
          const val = Number(v);
          if (val === 0) return '0';
          if (isSingleCurrency) {
            const prefix = getCurrencySymbol(singleCurrName);
            if (Math.abs(val) >= 1) return `${prefix}${val.toFixed(val >= 10 ? 0 : 1)}M`;
            if (Math.abs(val) >= 0.001) return `${prefix}${(val * 1000).toFixed(0)}K`;
            return `${prefix}${val.toFixed(1)}`;
          }
          if (Math.abs(val) >= 1) return `${val.toFixed(val >= 10 ? 0 : 1)}M`;
          if (Math.abs(val) >= 0.001) return `${(val * 1000).toFixed(0)}K`;
          return `${val.toFixed(1)}`;
        }
      }
    })),
    legend: {
      position: 'top',
      horizontalAlign: 'right',
      markers: { radius: 12 },
      itemMargin: { horizontal: 5, vertical: 5 }
    },
    grid: { borderColor: '#F1F5F9', strokeDashArray: 0, xaxis: { lines: { show: false } }, yaxis: { lines: { show: true } } },
    tooltip: {
      y: {
        formatter: (v, { seriesIndex, w }) => {
          const seriesName = w?.globals?.seriesNames?.[seriesIndex] || seriesToDisplay?.[seriesIndex]?.name;
          const sym = getCurrencySymbol(seriesName);
          const valNum = Number(v || 0);
          const rawAmt = valNum * 1000000;
          if (rawAmt >= 1000000) return `${sym}${(rawAmt / 1000000).toFixed(2)}M`;
          if (rawAmt >= 1000) return `${sym}${(rawAmt / 1000).toFixed(1)}K`;
          if (rawAmt > 0) return `${sym}${rawAmt.toFixed(0)}`;
          return `${sym}0.00`;
        }
      }
    }
  };

  // Currency Donut
  const donutOpts = {
    chart: { type: 'donut', fontFamily: 'Inter' },
    labels: revenueTrend.currencyBreakdown.map(c => c.currency),
    colors: revenueTrend.currencyBreakdown.map((c, idx) => getCurrencyColor(c.currency, idx)),
    legend: { show: false },
    dataLabels: { enabled: false },
    plotOptions: {
      pie: {
        donut: {
          size: '65%',
          labels: {
            show: true,
            total: {
              show: true,
              label: 'Total',
              formatter: () => revenueTrend.totalFormatted || '\u20AC0.00',
              style: { fontSize: '14px', fontWeight: 500, color: '#64748B' }
            },
            value: {
              show: true,
              fontSize: '24px',
              fontWeight: 700,
              color: '#1E293B',
              offsetY: -4,
              formatter: () => revenueTrend.totalFormatted || '\u20AC0.00'
            }
          }
        }
      }
    },
    stroke: { show: false },
    tooltip: {
      y: {
        formatter: (val, { seriesIndex }) => {
          const item = revenueTrend.currencyBreakdown?.[seriesIndex];
          if (!item) return `${val}`;
          const shareStr = item.rawRevenue > 0 && item.share < 0.1 ? '<0.1%' : `${item.share?.toFixed(1)}%`;
          return `${item.revenue} (${shareStr})`;
        }
      }
    },
  };

  // Product Revenue Trend (Stacked Area with Smooth Gradient)
  const productTrendOpts = {
    chart: {
      type: 'area',
      stacked: true,
      toolbar: { show: false },
      fontFamily: 'Inter',
      zoom: { enabled: false }
    },
    stroke: {
      curve: 'smooth',
      width: 2
    },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.55,
        opacityTo: 0.08,
        stops: [0, 90, 100]
      }
    },
    colors: ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4'],
    markers: {
      size: 3,
      strokeWidth: 0,
      hover: { size: 6 }
    },
    xaxis: {
      categories: productTrend.months,
      axisBorder: { show: false },
      axisTicks: { show: false }
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: {
        formatter: (v) => {
          if (v == null || isNaN(v)) return '0M';
          return `${Number(v).toFixed(v >= 10 ? 0 : 1)}M`;
        }
      }
    },
    legend: {
      position: 'top',
      horizontalAlign: 'left',
      markers: { radius: 12 },
      itemMargin: { horizontal: 6, vertical: 4 }
    },
    grid: {
      borderColor: '#F1F5F9',
      strokeDashArray: 0,
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } }
    },
    tooltip: {
      shared: true,
      intersect: false,
      y: {
        formatter: (v) => `\u20AC${Number(v || 0).toFixed(2)}M`
      }
    }
  };

  return (
    <section id="executive-summary" className="dashboard-section w-full max-w-full overflow-hidden">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        {kpiData.map((kpi, index) => (
          <KPICard
            key={kpi.id || index}
            title={kpi.title}
            value={kpi.value}
            growth={kpi.growth}
            comparison={kpi.comparison}
            pending={kpi.pending}
            shipments={kpi.shipments}
            subValue={kpi.subValue}
            icon={kpi.icon}
            trend={kpi.trend}
          />
        ))}
      </div>

      <div className="charts-grid-2">
        <ChartCard
          title="Revenue Trend (Monthly)"
          actions={<MoreHorizontal size={20} className="text-muted" />}
        >
          <div className="revenue-trend-chart">
            <Chart options={revenueTrendOpts} series={seriesToDisplay} type="line" height={300} />
          </div>
        </ChartCard>
        <CYvsLY departmentData={departmentPerformance} activeFilter={activeFilter} />
        <ChartCard title="Revenue By Currency" actions={<MoreHorizontal size={20} className="text-muted" />}>
          <div className="currency-donut-wrapper">
            <div className="currency-donut-chart">
              <Chart options={donutOpts} series={revenueTrend.currencyBreakdown.map(c => c.rawRevenue)} type="donut" height={280} />
            </div>
            <div className="currency-legend">
              {revenueTrend.currencyBreakdown.map((item, index) => (
                <div key={item.currency} className="currency-legend-item">
                  <div className="currency-legend-left">
                    <span className="currency-dot" style={{ backgroundColor: getCurrencyColor(item.currency, index) }}></span>
                    <span className="currency-code">{item.currency}</span>
                  </div>
                  <div className="currency-legend-right">
                    <span
                      className="currency-share"
                      title={
                        item.rawRevenue > 0 && item.share < 0.1
                          ? `Live recorded revenue: ${item.revenue} (${(item.share || 0).toFixed(3)}% of total volume)`
                          : undefined
                      }
                      style={item.rawRevenue > 0 && item.share < 0.1 ? { color: '#059669', fontWeight: 600 } : {}}
                    >
                      {item.rawRevenue > 0 && item.share < 0.1 ? '<0.1%' : `${item.share?.toFixed(1)}%`}
                    </span>
                    <span className="currency-value">{item.revenue}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>
        <ChartCard title="Top 5 Salesman (By Revenue)" actions={<MoreHorizontal size={20} className="text-muted" />}>
          <div className="top-list-container">
            <div className="top-list-header">
              <span>Salesman</span>
              <span>Revenue (EUR)</span>
            </div>
            {(() => {
              const maxSalesmanRev = Math.max(...topSalesmen.map((s) => Number(s.revenueRaw || 0)), 0);
              return topSalesmen.map((item) => {
                const widthPct = item.share != null
                  ? Math.min(100, Math.max(0, Number(item.share) || 0))
                  : (maxSalesmanRev > 0 ? Math.min(100, (Number(item.revenueRaw || 0) / maxSalesmanRev) * 100) : 0);
                return (
                  <div key={item.name} className="top-list-item">
                    <span className="top-list-name">{item.name}</span>
                    <div className="top-list-bar-group">
                      <div className="top-list-bar-bg">
                        <div className="top-list-bar blue" style={{ width: `${widthPct}%` }}></div>
                      </div>
                      <span className="top-list-value">{item.revenueFormatted}</span>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </ChartCard>

        <ChartCard title="Top 5 Customers (By Revenue)" actions={<MoreHorizontal size={20} className="text-muted" />}>
          <div className="top-list-container">
            <div className="top-list-header">
              <span>Customer</span>
              <span>Revenue (EUR)</span>
            </div>
            {(() => {
              const maxCustomerRev = Math.max(...topCustomers.map((c) => Number(c.revenueRaw || 0)), 0);
              return topCustomers.map((item) => {
                const widthPct = item.share != null
                  ? Math.min(100, Math.max(0, Number(item.share) || 0))
                  : (maxCustomerRev > 0 ? Math.min(100, (Number(item.revenueRaw || 0) / maxCustomerRev) * 100) : 0);
                return (
                  <div key={item.name} className="top-list-item">
                    <span className="top-list-name">{item.name}</span>
                    <div className="top-list-bar-group">
                      <div className="top-list-bar-bg">
                        <div className="top-list-bar green" style={{ width: `${widthPct}%` }}></div>
                      </div>
                      <span className="top-list-value">{item.revenueFormatted}</span>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </ChartCard>

        <ChartCard title="Top Products (By Revenue)" actions={<MoreHorizontal size={20} className="text-muted" />}>
          <div className="top-list-container">
            <div className="top-list-header">
              <span>Product</span>
              <span>Revenue (EUR)</span>
            </div>
            {(productTrend.topProducts || []).slice(0, 5).map((item, idx) => {
              const barColors = ['purple', 'blue', 'green', 'amber', 'rose'];
              const colorClass = barColors[idx % barColors.length];
              return (
                <div key={item.name || idx} className="top-list-item">
                  <span className="top-list-name" title={item.name}>{item.name}</span>
                  <div className="top-list-bar-group">
                    <div className="top-list-bar-bg">
                      <div className={`top-list-bar ${colorClass}`} style={{ width: `${Math.min(100, item.share || 0)}%` }}></div>
                    </div>
                    <span className="top-list-value">{item.revenueFormatted}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </ChartCard>

        <ChartCard title="Quarterly Performance" actions={<MoreHorizontal size={20} className="text-muted" />}>
          <div className="quarterly-chart-wrapper flex flex-col justify-between">
            <Chart
              options={quarterlyOpts}
              series={quarterlySeries}
              type="bar"
              height={280}
            />
            <div className="flex items-center justify-center pt-1 pb-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800/80 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs">
                <Calendar size={13} className="text-slate-400 dark:text-slate-500" />
                {financialYearText}
              </span>
            </div>
          </div>
        </ChartCard>

        <ChartCard title="Revenue By Country" actions={<MoreHorizontal size={20} className="text-muted" />}>
          <div className="country-revenue-container only-table">
            <div className="country-list-block">
              <div className="country-list-header">
                <span>Country</span>
                <span>Revenue (EUR)</span>
              </div>
              {countryRevenue.map((item) => (
                <div key={item.country} className="country-list-row">
                  <span>{item.country}</span>
                  <span className="font-bold">{item.revenue}</span>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>
      </div>
    </section>
  );
}
