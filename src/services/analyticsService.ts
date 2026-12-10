export interface SalesSummary {
  totalSales: number;
  netSales: number;
  grossSales: number;
  salesGrowth: number;
  avgOrderValue: number;
  totalInvoices: number;
  totalQuantitySold: number;
}

export const analyticsService = {
  getSalesSummary: async (): Promise<SalesSummary> => {
    return {
      totalSales: 12450000,
      netSales: 11827500,
      grossSales: 12780000,
      salesGrowth: 15.4,
      avgOrderValue: 5318,
      totalInvoices: 2341,
      totalQuantitySold: 48920
    };
  },

  getSalesTrend: async (): Promise<any[]> => {
    return [
      { name: 'Jan', sales: 850000, qty: 3200 },
      { name: 'Feb', sales: 920000, qty: 3500 },
      { name: 'Mar', sales: 1100000, qty: 4100 },
      { name: 'Apr', sales: 1050000, qty: 3900 },
      { name: 'May', sales: 1250000, qty: 4800 },
      { name: 'Jun', sales: 1400000, qty: 5200 },
      { name: 'Jul', sales: 1350000, qty: 5000 },
      { name: 'Aug', sales: 1300000, qty: 4900 },
      { name: 'Sep', sales: 1450000, qty: 5500 },
      { name: 'Oct', sales: 1500000, qty: 5700 },
      { name: 'Nov', sales: 1650000, qty: 6200 },
      { name: 'Dec', sales: 1800000, qty: 6800 }
    ];
  },

  getSalesByBranch: async (): Promise<any[]> => {
    return [
      { branch: 'Amsterdam HQ', sales: 4850000, profit: 970000 },
      { branch: 'Rotterdam Port Office', sales: 3200000, profit: 580000 },
      { branch: 'Utrecht Hub', sales: 2450000, profit: 460000 },
      { branch: 'Eindhoven Depot', sales: 1950000, profit: 340000 }
    ];
  },

  getSalesByProductCategory: async (): Promise<any[]> => {
    return [
      { name: 'Steel Products', value: 4200000 },
      { name: 'Electronics', value: 3100000 },
      { name: 'Chemicals', value: 2400000 },
      { name: 'Machinery', value: 1600000 },
      { name: 'Other Services', value: 1150000 }
    ];
  },

  getSalesByRegion: async (): Promise<any[]> => {
    return [
      { region: 'West Netherlands', value: 5500000 },
      { region: 'North Netherlands', value: 1800000 },
      { region: 'South Netherlands', value: 2900000 },
      { region: 'East Netherlands', value: 2250000 }
    ];
  },

  getTopProducts: async (): Promise<any[]> => {
    return [
      { id: 'PROD-001', name: 'Premium Steel Rods', qty: 15400, revenue: 3850000, profit: 770000, returnRate: 0.8, turnover: 12.4, status: 'Fast Moving' },
      { id: 'PROD-002', name: 'Industrial Power Drill 800W', qty: 4500, revenue: 1125000, profit: 337500, returnRate: 1.2, turnover: 8.5, status: 'Fast Moving' },
      { id: 'PROD-003', name: 'Aluminum Sheets 2mm', qty: 8900, revenue: 1780000, profit: 267000, returnRate: 0.5, turnover: 9.1, status: 'Fast Moving' },
      { id: 'PROD-004', name: 'Heavy Duty Copper Cable', qty: 2300, revenue: 920000, profit: 184000, returnRate: 0.2, turnover: 7.2, status: 'Fast Moving' },
      { id: 'PROD-005', name: 'Chemical Solvent Type B', qty: 6200, revenue: 744000, profit: 148800, returnRate: 2.1, turnover: 6.4, status: 'Fast Moving' },
      { id: 'PROD-006', name: 'Rubber Conveyor Belt', qty: 850, revenue: 425000, profit: 85000, returnRate: 1.4, turnover: 3.1, status: 'Slow Moving' },
      { id: 'PROD-007', name: 'Pneumatic Cylinder XL', qty: 420, revenue: 315000, profit: 63000, returnRate: 0.9, turnover: 2.8, status: 'Slow Moving' },
      { id: 'PROD-008', name: 'Carbon Fiber Plate 1m', qty: 120, revenue: 240000, profit: 48000, returnRate: 0.4, turnover: 1.9, status: 'Slow Moving' },
      { id: 'PROD-009', name: 'Warehouse Safety Helmet', qty: 2100, revenue: 105000, profit: 21000, returnRate: 1.5, turnover: 4.8, status: 'Slow Moving' },
      { id: 'PROD-010', name: 'Lead Pipe Joint 15mm', qty: 40, revenue: 8000, profit: 1600, returnRate: 4.2, turnover: 0.2, status: 'Dead Stock' }
    ];
  },

  getProductProfitability: async (): Promise<any[]> => {
    return [
      { name: 'Steel Rods', margin: 20 },
      { name: 'Power Drills', margin: 30 },
      { name: 'Aluminum Sheets', margin: 15 },
      { name: 'Copper Cables', margin: 20 },
      { name: 'Chemical Solvents', margin: 20 },
      { name: 'Conveyor Belts', margin: 20 },
      { name: 'Pneumatic Cylinders', margin: 20 },
      { name: 'Carbon Fiber', margin: 20 },
      { name: 'Safety Helmets', margin: 20 },
      { name: 'Lead Pipes', margin: 20 }
    ];
  },

  getCustomerGrowth: async (): Promise<any[]> => {
    return [
      { month: 'Jan', active: 450, new: 25, repeat: 425 },
      { month: 'Feb', active: 470, new: 30, repeat: 440 },
      { month: 'Mar', active: 510, new: 45, repeat: 465 },
      { month: 'Apr', active: 535, new: 35, repeat: 500 },
      { month: 'May', active: 580, new: 55, repeat: 525 },
      { month: 'Jun', active: 620, new: 50, repeat: 570 }
    ];
  },

  getCustomerSegments: async (): Promise<any[]> => {
    return [
      { segment: 'Platinum (₹10 Lakh+)', count: 42, revenue: 5800000 },
      { segment: 'Gold (₹5-10 Lakh)', count: 88, revenue: 3200000 },
      { segment: 'Silver (₹1-5 Lakh)', count: 195, revenue: 2450000 },
      { segment: 'Bronze (< ₹1 Lakh)', count: 295, revenue: 1000000 }
    ];
  },

  getProfitSummary: async (): Promise<any> => {
    return {
      grossProfit: 2490000,
      netProfit: 1618500,
      marginPercent: 20.0,
      costOfGoodsSold: 9960000
    };
  },

  getProfitTrend: async (): Promise<any[]> => {
    return [
      { month: 'Jan', revenue: 850000, profit: 170000, margin: 20.0 },
      { month: 'Feb', revenue: 920000, profit: 184000, margin: 20.0 },
      { month: 'Mar', revenue: 1100000, profit: 231000, margin: 21.0 },
      { month: 'Apr', revenue: 1050000, profit: 210000, margin: 20.0 },
      { month: 'May', revenue: 1250000, profit: 262500, margin: 21.0 },
      { month: 'Jun', revenue: 1400000, profit: 308000, margin: 22.0 }
    ];
  },

  getStockSummary: async (): Promise<any> => {
    return {
      currentValue: 4820000,
      availableStock: 35600,
      reservedStock: 4800,
      deadStockValue: 125000,
      reorderItemsCount: 14,
      expiringItemsCount: 3
    };
  },

  getStockAging: async (): Promise<any[]> => {
    return [
      { range: '0-30 Days', value: 2450000 },
      { range: '31-90 Days', value: 1420000 },
      { range: '91-180 Days', value: 680000 },
      { range: '180-365 Days', value: 210000 },
      { range: '365+ Days (Dead)', value: 60000 }
    ];
  },

  getCollectionsSummary: async (): Promise<any> => {
    return {
      totalCollected: 9450000,
      pendingReceivables: 1850000,
      overdueAmount: 480000,
      collectionEfficiency: 83.6,
      daysSalesOutstanding: 34
    };
  },

  getAgingBuckets: async (): Promise<any[]> => {
    return [
      { range: '0-30 Days (Current)', amount: 1120000 },
      { range: '31-60 Days (Warning)', amount: 450000 },
      { range: '61-90 Days (Risk)', amount: 200000 },
      { range: '90+ Days (Critical)', amount: 80000 }
    ];
  },

  getOutstandingCustomers: async (): Promise<any[]> => {
    return [
      { name: 'Apex Industrial Corp', outstanding: 340000, phone: '+31 6 1234 5678', limit: 500000, overdueDays: 45 },
      { name: 'Dutch Trading Co', outstanding: 280000, phone: '+31 6 4567 8901', limit: 300000, overdueDays: 32 },
      { name: 'Global Manufacturing Ltd', outstanding: 195000, phone: '+31 6 9876 5432', limit: 200000, overdueDays: 14 },
      { name: 'Vanguard Industrial', outstanding: 125000, phone: '+31 6 5678 1234', limit: 150000, overdueDays: 8 },
      { name: 'Synergy Systems', outstanding: 95000, phone: '+31 6 2222 4444', limit: 100000, overdueDays: 2 }
    ];
  },

  getEmployeePerformance: async (): Promise<any[]> => {
    return [
      { name: 'John Walker', target: 800000, sales: 940000, achievement: 117.5, collections: 820000, visits: 48, conversion: 24.5, attendance: 96, score: 94.2 },
      { name: 'Sarah Jenkins', target: 800000, sales: 880000, achievement: 110.0, collections: 790000, visits: 52, conversion: 22.0, attendance: 98, score: 90.6 },
      { name: 'Michael Brown', target: 600000, sales: 580000, achievement: 96.6, collections: 510000, visits: 38, conversion: 18.2, attendance: 92, score: 81.4 },
      { name: 'Jane Smith', target: 600000, sales: 540000, achievement: 90.0, collections: 480000, visits: 42, conversion: 15.5, attendance: 95, score: 79.5 },
      { name: 'David Miller', target: 500000, sales: 410000, achievement: 82.0, collections: 390000, visits: 30, conversion: 12.0, attendance: 90, score: 72.8 }
    ];
  },

  getBranchPerformance: async (): Promise<any[]> => {
    return [
      { branch: 'Amsterdam HQ', revenue: 4850000, profit: 970000, orders: 840, customers: 180, collections: 4500000, stockValue: 1850000 },
      { branch: 'Rotterdam Port Office', branchCode: 'BR-ROT', manager: 'Emma Watson', departments: [{ name: 'Logistics', revenue: 2100000 }, { name: 'Wholesale', revenue: 1100000 }], revenue: 3200000, profit: 580000, orders: 580, customers: 110, collections: 3000000, stockValue: 1420000 },
      { branch: 'Utrecht Hub', revenue: 2450000, profit: 460000, orders: 490, customers: 95, collections: 2200000, stockValue: 920000 },
      { branch: 'Eindhoven Depot', revenue: 1950000, profit: 340000, orders: 430, customers: 70, collections: 1750000, stockValue: 630000 }
    ];
  },

  getForecastAnalytics: async (): Promise<any> => {
    return {
      predictedSales: 14500000,
      forecastAccuracy: 94.8,
      expectedRevenue: 13800000,
      reorderSuggestionsCount: 8,
      data: [
        { month: 'Jan', actual: 850000, predicted: 850000 },
        { month: 'Feb', actual: 920000, predicted: 910000 },
        { month: 'Mar', actual: 1100000, predicted: 1080000 },
        { month: 'Apr', actual: 1050000, predicted: 1070000 },
        { month: 'May', actual: 1250000, predicted: 1230000 },
        { month: 'Jun', actual: 1400000, predicted: 1390000 },
        { month: 'Jul', actual: null, predicted: 1450000 },
        { month: 'Aug', actual: null, predicted: 1520000 },
        { month: 'Sep', actual: null, predicted: 1580000 }
      ]
    };
  }
};
