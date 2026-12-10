import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, LayoutDashboard, Layers, Briefcase, Store as StoreIcon, UsersIcon, ShoppingCart, Calendar, BarChart3, FileText, TrendingUp, ShieldCheck, Settings, Mail, Pin, ListCheck, Search, Megaphone, ClipboardList, AlertTriangle, Bell, ClipboardCheck } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useFilteredNavigation } from '@/hooks/useFilteredNavigation';
import type { MenuItem } from '@/hooks/useFilteredNavigation';

export const menuItems: MenuItem[] = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
  { icon: Layers, label: 'Store & Trading Dashboard', path: '/store-trading-dashboard' },
  { icon: UsersIcon, label: 'Customer Overview', path: '/customer-overview' },
  { icon: Briefcase, label: 'Supplier Overview', path: '/supplier-overview' },
  {
    icon: Megaphone,
    label: 'Marketing',
    path: '/marketing',
    subItems: [
      { label: 'Marketing Dashboard', path: '/marketing/dashboard' },
      { label: 'Leads', path: '/marketing/leads' },
      { label: 'Accounts', path: '/marketing/accounts' },
      { label: 'Contacts', path: '/marketing/contacts' },
      { label: 'Opportunities', path: '/marketing/opportunities' },
      // { label: 'Campaign Management', path: '/marketing/campaigns' },
    ]
  },
  {
    icon: FileText,
    label: 'DATEV',
    path: '/datev',
    subItems: [
      { label: 'Invoice', path: '/datev/enquiry' },
    ]
  },
  {
    icon: Briefcase,
    label: 'Trading',
    path: '/trading',
    subItems: [
      { label: 'Enquiry', path: '/trading/enquiry' },
      { label: 'Request For Quotation (RFQ)', path: '/trading/rfq' },
      { label: 'Supplier offer list', path: '/trading/supplier-offer' },
      { label: 'Customer offer', path: '/trading/customer-offer' },
      { label: 'Customer order', path: '/trading/customer-order' },
      { label: 'Supplier price list', path: '/trading/price-list' },
      { label: 'Supplier PO', path: '/trading/supplier-po' },
      { label: 'Schedule', path: '/trading/schedule' },
      { label: 'Shipment Details', path: '/trading/shipment-details' },
      { label: 'Packing list', path: '/trading/packing-list' },
      { label: 'One-One Invoice', path: '/trading/invoice-one-one' },
      { label: 'Payment', path: '/trading/payment' },
    ]
  },
  {
    icon: StoreIcon,
    label: 'Store',
    path: '/store',
    subItems: [
      { label: 'Enquiry', path: '/store/enquiry' },
      { label: 'Request For Quotation (RFQ)', path: '/store/rfq' },
      { label: 'Supplier Offer', path: '/store/supplier-offer' },
      { label: 'Customer Offer', path: '/store/customer-offer' },
      { label: 'Customer Order', path: '/store/order' },
      { label: 'Purchase Order', path: '/store/purchase-order' },
      { label: 'Supplier Price List', path: '/store/price-list' },
      { label: 'Supplier Schedule', path: '/store/supplier-schedule' },
      { label: 'Schedule', path: '/store/schedule' },
      { label: 'Shipment', path: '/store/shipment' },
      { label: 'Packing List', path: '/store/packing-list' },
      { label: 'GI (Goods Issue)', path: '/store/gi' },
      { label: 'One-Many Invoice', path: '/store/invoice' },
      { label: 'Payment', path: '/store/payment' },
    ]
  },
  {
    icon: ClipboardCheck,
    label: 'Inspection',
    path: '/inspection',
    subItems: [
      { label: 'Dashboard', path: '/inspection/dashboard' },
      { label: 'Inspection List', path: '/inspection/list' },
    ]
  },
  {
    icon: TrendingUp,
    label: 'YEP',
    path: '/yep',
    subItems: [
      { label: 'Transfer', path: '/store/transfer' },
      { label: 'Store Reconciliation', path: '/store/reconciliation' },
      { label: 'Stock Adjustment', path: '/store/stock-adjustment' },
      { label: 'Store Debit Note', path: '/store/credit-note' },
      { label: 'YEP', path: '/store/yep' },
    ]
  },
  { icon: Mail, label: 'Mail', path: '/mail' },
  {
    icon: ClipboardList,
    label: 'Task Management',
    path: '/task-management',
    subItems: [
      { label: 'Task List', path: '/task-management/list' },
      { label: 'Task Status', path: '/task-management/status' },
      { label: 'Calendar', path: '/task-management/calendar' },
    ]
  },
  {
    icon: AlertTriangle,
    label: 'Complaints',
    path: '/complaints',
    subItems: [
      { label: 'Dashboard', path: '/complaints/dashboard' },
      { label: 'Complaints List', path: '/complaints/list' },
      { label: 'Register Complaint', path: '/complaints/create' },
    ]
  },
  {
    icon: Calendar,
    label: 'Calendars',
    path: '/calendars',
    subItems: [
      { label: 'Schedule Calendar', path: '/calendars/schedule' },
      { label: 'Shipment Calendar', path: '/calendars/shipment' },
      { label: 'Documents Calendar', path: '/calendars/documents' },
    ]
  },
  {
    icon: BarChart3,
    label: 'Reports & Analytics',
    path: '/reports'
  },
  {
    icon: ShieldCheck,
    label: 'Admin',
    path: '/admin',
    subItems: [
      { label: 'System Setup', path: '/admin/system-setup' },
      { label: 'Document Setup', path: '/admin/doc-setup' },
      { label: 'Roles and Privileges', path: '/admin/roles' },
      { label: 'User Master', path: '/admin/user-master' },
      { label: 'Print Template', path: '/admin/print-template' },
      { label: 'Lookup Management', path: '/admin/lookup-management' },
    ]
  },
  {
    icon: Bell,
    label: 'Notifications',
    path: '/admin/notifications',
    subItems: [
      { label: 'Notification Rule', path: '/admin/notification-rule' },
      { label: 'Notification Log', path: '/admin/notifications/notification-log' },
    ]
  },
  {
    icon: ShieldCheck,
    label: 'Approvals',
    path: '/admin/approvals',
    subItems: [
      { label: 'Approval Rule', path: '/admin/approval-rule' },
      { label: 'Approval Log', path: '/admin/approvals/approval-log' },
    ]
  },
  {
    icon: Settings,
    label: 'Config',
    path: '/config',
    subItems: [
      { label: 'Sales Organization', path: '/config/sales-org' },
      { label: 'Sales Target', path: '/config/sales-target' },
      // { label: 'Company Master', path: '/config/company-master' },
      { label: 'Product', path: '/config/product' },
      { label: 'Payment Terms', path: '/config/payment-terms' },
      { label: 'Store Master', path: '/config/store-master' },
      { label: 'Product Catalog', path: '/config/product-catalog' },
      { label: 'Reminders', path: '/config/reminders' },
      { label: 'Forwarder Tracker Container', path: '/config/forwarder-track-container' },
    ]
  },
];

export function Navigation({ collapsed = false, onNavigate }: { collapsed?: boolean, onNavigate?: () => void }) {
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);
  const location = useLocation();
  const filteredMenuItems = useFilteredNavigation(menuItems);

  React.useEffect(() => {
    // 1. First, search for a menu item whose subItems match the current path
    let activeItem = filteredMenuItems.find(item =>
      item.subItems?.some(sub => sub.path !== '/' && location.pathname.startsWith(sub.path))
    );

    // 2. If no subItems match, search for a menu item without subItems whose root path matches
    if (!activeItem) {
      activeItem = filteredMenuItems.find(item =>
        !item.subItems && item.path !== '/' && location.pathname.startsWith(item.path)
      );
    }

    if (activeItem && !expandedMenus.includes(activeItem.label)) {
      setExpandedMenus(prev => [...prev, activeItem.label]);
    }
  }, [location.pathname, filteredMenuItems]);

  const toggleMenu = (label: string) => {
    setExpandedMenus(prev =>
      prev.includes(label) ? prev.filter(m => m !== label) : [...prev, label]
    );
  };

  return (
    <nav className="space-y-1">
      {filteredMenuItems.map((item) => {
        const isExpanded = expandedMenus.includes(item.label);
        const hasSubItems = item.subItems && item.subItems.length > 0;
        const isActiveRoot = hasSubItems
          ? item.subItems!.some(sub => sub.path !== '/' && location.pathname.startsWith(sub.path))
          : (item.path !== '/' && location.pathname.startsWith(item.path));

        return (
          <div key={item.label} className="space-y-1">
            <div className="relative group">
              {hasSubItems ? (
                <button
                  onClick={() => toggleMenu(item.label)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 text-sm font-medium transition-all hover:bg-slate-100/80 dark:hover:bg-slate-800/80 group",
                    isActiveRoot ? "text-primary bg-slate-50 dark:bg-slate-800 border-r-4 border-primary" : "text-slate-600 dark:text-slate-400 border-r-4 border-transparent",
                    collapsed && "justify-center"
                  )}
                >
                  <item.icon className={cn("h-5 w-5 shrink-0", isActiveRoot && "text-primary")} />
                  {!collapsed && (
                    <>
                      <span className="flex-1 text-left truncate">{item.label}</span>
                      <ChevronDown className={cn(
                        "h-4 w-4 transition-transform duration-200 opacity-50",
                        isExpanded && "rotate-180"
                      )} />
                    </>
                  )}
                </button>
              ) : (
                <NavLink
                  to={item.path}
                  onClick={onNavigate}
                  className={({ isActive }) => cn(
                    "flex items-center gap-3 px-3 py-2 text-sm font-medium transition-all hover:bg-slate-100/80 dark:hover:bg-slate-800/80 group",
                    isActive ? "bg-slate-50 dark:bg-slate-800/60 text-primary border-r-4 border-primary" : "text-slate-600 dark:text-slate-400 border-r-4 border-transparent",
                    collapsed && "justify-center"
                  )}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              )}
            </div>

            <AnimatePresence initial={false}>
              {isExpanded && !collapsed && hasSubItems && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden space-y-1"
                >
                  {item.subItems?.map((subItem) => (
                    <NavLink
                      key={subItem.path}
                      to={subItem.path}
                      onClick={onNavigate}
                      className={({ isActive }) => cn(
                        "block w-full px-11 py-2 text-xs font-medium transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-800/50 hover:text-primary",
                        isActive ? "text-primary font-semibold" : "text-slate-500 dark:text-slate-400"
                      )}
                    >
                      {subItem.label}
                    </NavLink>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })
      }
    </nav >
  );
}
