import React, { useState } from 'react';
import { Outlet, NavLink, useLocation, Navigate } from 'react-router-dom';
import { 
  Search, 
  BookOpen, 
  CalendarDays, 
  Clock, 
  Truck, 
  AlertTriangle, 
  Receipt, 
  Hourglass, 
  FileCheck, 
  Boxes, 
  Warehouse, 
  Newspaper,
  TrendingUp,
  LineChart,
  PackageOpen,
  Users,
  DollarSign,
  HandCoins,
  UserCheck,
  MapPin,
  Sparkles,
  BarChart3,
  ChevronDown,
  Layers
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'motion/react';

interface ReportMenuItem {
  label: string;
  path: string;
  icon: React.ElementType;
  description: string;
}

interface ReportCategory {
  title: string;
  items: ReportMenuItem[];
}

const reportCategories: ReportCategory[] = [
  {
    title: "Reports",
    items: [
      { label: "Booking Details", path: "/reports/booking", icon: BookOpen, description: "Detailed booking and order details" },
      { label: "All Schedule Details", path: "/reports/all-schedule", icon: CalendarDays, description: "Overview of all customer and product schedules" },
      { label: "Pending Order Schedule", path: "/reports/pending-schedule", icon: Clock, description: "Track pending orders yet to be scheduled" },
      { label: "Shipment Details", path: "/reports/shipment", icon: Truck, description: "Record of generated shipments and status" },
      { label: "Pending Shipment Details", path: "/reports/shipment-pending", icon: AlertTriangle, description: "Schedules with pending shipments" },
      { label: "Commission Receipt", path: "/reports/commission-receipt", icon: Receipt, description: "Earned and received commissions summary" },
      { label: "Pending Commission", path: "/reports/commission-pending", icon: Hourglass, description: "Commissions awaiting approval or payment" },
      { label: "Supplier PO Status", path: "/reports/po-status", icon: FileCheck, description: "Supplier purchase orders tracking" },
      { label: "Stock Summary", path: "/reports/stock-summary", icon: Boxes, description: "Warehouse inventory stock summaries" },
      { label: "Check Stock Qty", path: "/reports/stock-qty", icon: Warehouse, description: "Check product quantites and variants" },
      { label: "Article Reports", path: "/reports/article-reports", icon: Newspaper, description: "Details of yarn and article bookings" },
      { label: "Stock Adjustment Report", path: "/reports/stock-adjustment", icon: Boxes, description: "Review inventory adjustments and corrections" },
      { label: "Shipment & Order Status Tracker", path: "/reports/shipment-order-tracker", icon: Truck, description: "Track active vessel transit, documents, and pending orders" },
      { label: "Supplier Open Order Status", path: "/reports/supplier-open-order-status", icon: FileCheck, description: "Track pending and open supplier purchase orders" },
      { label: "Customer Open Order Status", path: "/reports/customer-open-order-status", icon: Users, description: "Track active open customer sales orders" }
    ]
  },
  {
    title: "Analytics",
    items: [
      { label: "Executive Dashboard", path: "/reports/executive", icon: TrendingUp, description: "High-level management analytics" },
      { label: "Sales Analytics", path: "/reports/sales", icon: LineChart, description: "Sales performance and revenue trends" },
      { label: "Product Analytics", path: "/reports/product", icon: PackageOpen, description: "Product lifecycle and top sellers" },
      { label: "Customer Analytics", path: "/reports/customer", icon: Users, description: "Customer ordering and behavior reports" },
      { label: "Profitability Analytics", path: "/reports/profitability", icon: DollarSign, description: "Margin analysis and cost-benefit reports" },
      { label: "Inventory Analytics", path: "/reports/inventory", icon: Layers, description: "Stock turn rates and inventory valuation" },
      { label: "Collection Analytics", path: "/reports/collection", icon: HandCoins, description: "Receivables and collection efficiency" },
      { label: "Employee Performance", path: "/reports/employee", icon: UserCheck, description: "Team goals and conversion statistics" },
      // { label: "Branch Analytics", path: "/reports/branch", icon: MapPin, description: "Geographical and branch performance" },
      { label: "Forecast Analytics (AI)", path: "/reports/forecast", icon: Sparkles, description: "Machine learning sales projections" }
    ]
  }
];

export default function ReportsLayout() {
  const { primaryColor } = useStore();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Get active item name for breadcrumb/title
  const currentItem = reportCategories
    .flatMap(cat => cat.items)
    .find(item => location.pathname === item.path);

  // Filter items based on query
  const filteredCategories = reportCategories.map(category => {
    const filteredItems = category.items.filter(item => 
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return {
      ...category,
      items: filteredItems
    };
  }).filter(category => category.items.length > 0);

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-auto lg:h-[calc(100vh-12.5rem)] w-full overflow-visible lg:overflow-hidden">
      <style dangerouslySetInnerHTML={{__html: `
        .reports-scrollbar::-webkit-scrollbar {
          width: 5px;
          height: 5px;
        }
        .reports-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .reports-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 9999px;
        }
        .dark .reports-scrollbar::-webkit-scrollbar-thumb {
          background: #475569;
        }
        .reports-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
        .dark .reports-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #64748b;
        }
      `}} />

      {/* Left side Card Navigation for Desktop */}
      <aside className="hidden lg:flex flex-col w-[290px] xl:w-[330px] shrink-0 select-none h-full">
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-xs h-full flex flex-col overflow-hidden">
          {/* Header Panel */}
          <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800 select-none">
            <div 
              className="h-9 w-9 rounded-lg flex items-center justify-center text-white"
              style={{ backgroundColor: primaryColor }}
            >
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">Reports &amp; Analytics</h2>
              <p className="text-[10px] text-slate-450 dark:text-slate-500 font-bold uppercase tracking-wider">Navigation Panel</p>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative mb-4 shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input 
              placeholder="Search reports..."
              className="pl-9 h-9 bg-slate-50 dark:bg-slate-800 border-0 text-xs focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Scrollable Submenu Items */}
          <div className="flex-1 overflow-y-auto reports-scrollbar -mx-2 px-2">
            <div className="space-y-5 pb-4">
              {filteredCategories.map((category) => (
                <div key={category.title} className="space-y-1.5 text-left">
                  <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2 select-none">
                    {category.title}
                  </h3>
                  <div className="space-y-0.5">
                    {category.items.map((item) => {
                      const isActive = location.pathname === item.path;
                      
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          className={cn(
                            "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all group relative border-l-2",
                            isActive 
                              ? "bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white" 
                              : "text-slate-650 dark:text-slate-400 hover:bg-slate-50/50 dark:hover:bg-slate-850/50 hover:text-slate-900 dark:hover:text-white border-transparent"
                          )}
                          style={isActive ? { borderLeftColor: primaryColor } : undefined}
                        >
                          <item.icon 
                            className={cn(
                              "h-4 w-4 shrink-0 transition-colors",
                              isActive ? "" : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300"
                            )}
                            style={isActive ? { color: primaryColor } : undefined}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="truncate leading-none">{item.label}</p>
                            <p className="text-[9px] text-slate-400 dark:text-slate-500 font-normal truncate mt-1 leading-none">{item.description}</p>
                          </div>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              ))}
              {filteredCategories.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400 select-none">
                  No matching reports found
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Accordion Selector */}
      <div className="lg:hidden w-full select-none shrink-0 mb-2">
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="w-full flex items-center justify-between p-4 text-xs font-extrabold uppercase text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors border-0 outline-hidden"
          >
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4.5 w-4.5" style={{ color: primaryColor }} />
              <span>{currentItem ? currentItem.label : 'Select Report / Analytics'}</span>
            </div>
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-250", mobileMenuOpen && "rotate-180")} />
          </button>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: "auto" }}
                exit={{ height: 0 }}
                className="overflow-hidden border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60"
              >
                <div className="p-3 max-h-[300px] overflow-y-auto space-y-4">
                  {reportCategories.map((category) => (
                    <div key={category.title} className="space-y-1 text-left">
                      <h4 className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">
                        {category.title}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                        {category.items.map((item) => {
                          const isActive = location.pathname === item.path;
                          return (
                            <NavLink
                              key={item.path}
                              to={item.path}
                              onClick={() => setMobileMenuOpen(false)}
                              className={cn(
                                "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all border-l-2",
                                isActive 
                                  ? "bg-white dark:bg-slate-855 text-slate-900 dark:text-white" 
                                  : "text-slate-655 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-slate-855/40 border-transparent"
                              )}
                              style={isActive ? { borderLeftColor: primaryColor } : undefined}
                            >
                              <item.icon 
                                className="h-3.5 w-3.5 shrink-0" 
                                style={isActive ? { color: primaryColor } : undefined}
                              />
                              <span className="truncate">{item.label}</span>
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 h-auto lg:h-full overflow-visible lg:overflow-y-auto lg:pr-2 reports-scrollbar">
        <Outlet />
      </div>
    </div>
  );
}
