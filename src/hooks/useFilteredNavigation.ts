import React from 'react';
import { useAuthStore } from '@/store/useAuthStore';

export interface SubMenuItem {
  label: string;
  path: string;
}

export interface MenuItem {
  icon: React.ElementType;
  label: string;
  path: string;
  subItems?: SubMenuItem[];
}

const PERMISSION_MAP: Record<string, string> = {
  // Marketing
  '/marketing': 'marketing',
  '/marketing/dashboard': 'marketing.marketingdashboard',
  '/marketing/leads': 'marketing.leads',
  '/marketing/accounts': 'marketing.accounts',
  '/marketing/contacts': 'marketing.contacts',
  '/marketing/opportunities': 'marketing.opportunities',
  '/marketing/campaigns': 'marketing.campaignmanagement',

  // DATEV
  '/datev': 'datev',
  '/datev/enquiry': 'datev.enquiry',

  // Trading
  '/trading': 'trading',
  '/trading/enquiry': 'trading.enquiry',
  '/trading/rfq': 'trading.rfq',
  '/trading/customer-offer': 'trading.customeroffer',
  '/trading/customer-order': 'trading.customerorder',
  '/trading/supplier-offer': 'trading.supplierofferlist',
  '/trading/price-list': 'trading.supplierpricelist',
  '/trading/supplier-po': 'trading.supplierpo',
  '/trading/packing-list': 'trading.packinglist',
  '/trading/schedule': 'trading.tradingschedule',
  '/trading/shipment-details': 'trading.tradingshipmentdetails',
  '/trading/invoice-one-one': 'trading.tradingoneoneinvoice',
  '/trading/payment': 'trading.payment',

  // Store
  '/store': 'store',
  '/store/enquiry': 'store.storeenquiry',
  '/store/rfq': 'store.rfq',
  '/store/customer-offer': 'store.customeroffer',
  '/store/supplier-offer': 'store.supplieroffer',
  '/store/price-list': 'store.supplierpricelist',
  '/store/order': 'store.order',
  '/store/purchase-order': 'store.purchaseorder',
  '/store/schedule': 'store.schedule',
  '/store/yep': 'store.yep',
  '/store/reconciliation': 'store.storereconciliation',
  '/store/stock-adjustment': 'store.stockadjustment',
  '/store/credit-note': 'store.storedebitnote',
  '/store/supplier-schedule': 'store.supplierschedule',
  '/store/shipment': 'store.storeshipment',
  '/store/packing-list': 'store.packinglist',
  '/store/gi': 'store.gi',
  '/store/transfer': 'store.transfer',
  '/store/invoice': 'store.onemanyinvoice',
  '/store/payment': 'store.storepayment',

  // YEP
  '/yep': 'store.yep',

  // Mail
  '/mail': 'mail',

  // Dashboard
  '/dashboard': 'dashboard',
  '/store-trading-dashboard': 'dashboard',

  // Inspection
  '/inspection': 'inspection',
  '/inspection/dashboard': 'inspection.dashboard',
  '/inspection/list': 'inspection.list',
  '/inspection/create': 'inspection.create',

  // Task Management
  '/task-management': 'taskmanagement',
  '/task-management/list': 'taskmanagement.tasklist',
  '/task-management/calendar': 'taskmanagement.calendar',
  '/task-management/status': 'taskmanagement.status',

  // Task Status
  '/task-status': 'taskstatus',

  // Complaints
  '/complaints': 'complaints',

  // Assignment
  '/assignment': 'assignment',

  // Calendars
  '/calendars': 'calendars',
  '/calendars/schedule': 'calendars.schedulecalendar',
  '/calendars/shipment': 'calendars.shipmentcalendar',
  '/calendars/documents': 'calendars.documentcalendar',

  // Admin
  '/admin': 'admin',
  '/admin/system-setup': 'admin.systemsetup',
  '/admin/doc-setup': 'admin.documentsetup',
  '/admin/doc-setup/edit': 'admin.documentsetup',
  '/admin/roles': 'admin.rolesandprivileges',
  '/admin/user-master': 'admin.usermaster',
  '/admin/print-template': 'admin.printtemplate',
  '/admin/notification-rule': 'admin.notificationrule',
  '/admin/approval-rule': 'admin.approvalrule',
  '/admin/notifications': 'admin.notifications',
  '/admin/notifications/notification-name': 'admin.notificationname',
  '/admin/notifications/notification-event': 'admin.notificationevent',
  '/admin/notifications/notification-rule': 'admin.notificationrule',
  '/admin/notifications/notification-rule/create': 'admin.notificationrule',
  '/admin/notifications/notification-rule/edit': 'admin.notificationrule',
  '/admin/notifications/notification-recipient': 'admin.notificationrecipient',
  '/admin/notifications/notification-condition': 'admin.notificationcondition',
  '/admin/notifications/notification-log': 'admin.notificationlog',
  '/admin/approvals': 'admin.approvals',
  '/admin/approvals/approval-name': 'admin.approvalname',
  '/admin/approvals/approval-event': 'admin.approvalevent',
  '/admin/approvals/approval-rule': 'admin.approvalrule',
  '/admin/approvals/approval-rule/create': 'admin.approvalrule',
  '/admin/approvals/approval-rule/edit': 'admin.approvalrule',
  '/admin/approvals/approval-approver': 'admin.approvalapprover',
  '/admin/approvals/approval-condition': 'admin.approvalcondition',
  '/admin/approvals/approval-log': 'admin.approvallog',
  '/admin/lookup-management': 'admin.lookupmanagement',

  // Config
  '/config': 'config',
  '/config/sales-org': 'config.salesorganization',
  '/config/sales-target': 'config.salestarget',
  '/config/company-master': 'config.companymaster',
  '/config/product': 'config.product',
  '/config/payment-terms': 'config.paymentterms',
  '/config/store-master': 'config.storemaster',
  '/config/product-catalog': 'config.productcatalog',
  '/config/reminders': 'config.reminders',
  '/config/forwarder-track-container': 'config.forwardertrackcontainer',
};


export function useFilteredNavigation(items: MenuItem[]): MenuItem[] {
  const user = useAuthStore((state) => state.user);
  const userPermissions: string[] = user?.permissions || [];
  const roleName = user?.role_detail?.name?.toLowerCase() || (typeof user?.role === 'string' ? user?.role.toLowerCase() : '');
  const username = user?.username?.toLowerCase() || '';
  const displayName = user?.display_name?.toLowerCase() || '';
  const isAdmin =
    roleName === 'admin' ||
    roleName === 'useradmin' ||
    username === 'admin' ||
    displayName === 'admin' ||
    Boolean(user?.is_superuser) ||
    Boolean(user?.is_staff);

  return React.useMemo(() => {
    if (isAdmin) {
      return items;
    }

    return items
      .map((item) => {
        const topPermission = PERMISSION_MAP[item.path];
        const hasTopAccess = !topPermission || userPermissions.some(p => p === topPermission || p.startsWith(`${topPermission}.`));

        // If the item has sub-items, filter them
        if (item.subItems && item.subItems.length > 0) {
          const filteredSubItems = item.subItems.filter((subItem) => {
            const subPermission = PERMISSION_MAP[subItem.path];
            if (!subPermission) return true;
            if (hasTopAccess) return true;
            return userPermissions.some(p => p === subPermission || p.startsWith(`${subPermission}.`));
          });

          // Show the parent menu item only if it has at least one visible sub-item
          if (filteredSubItems.length > 0) {
            return {
              ...item,
              subItems: filteredSubItems,
            };
          }
          return null;
        }

        // For items without sub-items, check its own permission
        return hasTopAccess ? item : null;
      })
      .filter((item): item is MenuItem => item !== null);
  }, [items, userPermissions, isAdmin]);
}