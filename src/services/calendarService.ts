import { apiClient } from '@/lib/api-client';
import { CalendarEvent } from '@/components/CalendarView';

export interface CalendarFetchParams {
  type?: number; // 0 = All, 1 = Agency, 2 = Trading, 3 = Store
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
}

export const calendarService = {
  getShipmentSchedules: async (params: CalendarFetchParams): Promise<CalendarEvent[]> => {
    try {
      const response = await apiClient.post<any>('/api/calendar/shipment-schedule/', {
        type: params.type ?? 0,
        from_date: params.fromDate,
        to_date: params.toDate,
      });

      const dataPayload = response?.data || response;
      const events = Array.isArray(dataPayload) ? dataPayload : [];
      return events.map((event) => {
        let scheduleStatus: 'Approved' | 'Pending Supplier' | 'Shipped' = 'Approved';
        const rawStatus = String(event.status).toLowerCase();
        if (rawStatus.includes('completed') || rawStatus.includes('approved')) {
          scheduleStatus = 'Approved';
        } else if (rawStatus.includes('shipped')) {
          scheduleStatus = 'Shipped';
        } else {
          scheduleStatus = 'Pending Supplier';
        }

        return {
          id: `sch-${event.id || event.schedule_id || Math.random()}`,
          title: event.title || `Schedule #${event.id}`,
          date: event.start || event.end || params.fromDate,
          desc: `Shipment schedule for module: ${event.module || 'N/A'}. Status: ${event.status || 'N/A'}`,
          type: 'schedule',
          partner: event.module || 'Agency',
          items: 'Vessel schedule/booking',
          qty: 'N/A',
          scheduleStatus,
        };
      });
    } catch (error) {
      console.error('Failed to fetch shipment schedules:', error);
      throw error;
    }
  },

  getShipments: async (params: CalendarFetchParams): Promise<CalendarEvent[]> => {
    try {
      const response = await apiClient.post<any>('/api/calendar/shipment/', {
        type: params.type ?? 0,
        from_date: params.fromDate,
        to_date: params.toDate,
      });

      const dataPayload = response?.data || response;
      const events = Array.isArray(dataPayload) ? dataPayload : [];
      return events.map((event) => {
        let shipmentStatus: 'Departed' | 'In Transit' | 'Delayed' | 'Arrived' = 'In Transit';
        const rawStatus = String(event.status).toLowerCase();
        if (rawStatus.includes('completed') || rawStatus.includes('arrived')) {
          shipmentStatus = 'Arrived';
        } else if (rawStatus.includes('delay')) {
          shipmentStatus = 'Delayed';
        } else if (rawStatus.includes('depart')) {
          shipmentStatus = 'Departed';
        } else {
          shipmentStatus = 'In Transit';
        }

        return {
          id: `ship-${event.id || event.shipment_id || Math.random()}`,
          title: event.title || `Shipment #${event.id}`,
          date: event.start || event.end || params.fromDate,
          desc: `Shipment record under ${event.module || 'N/A'} - Status: ${event.status || 'N/A'}`,
          type: 'shipment',
          vessel: event.title?.split(' ')[0] || 'Vessel',
          origin: 'Origin Port',
          destination: 'Destination Port',
          shipmentStatus,
        };
      });
    } catch (error) {
      console.error('Failed to fetch shipments:', error);
      throw error;
    }
  },

  getDocumentation: async (params: CalendarFetchParams): Promise<CalendarEvent[]> => {
    try {
      const response = await apiClient.post<any>('/api/calendar/documentation/', {
        type: params.type ?? 0,
        from_date: params.fromDate,
        to_date: params.toDate,
      });

      const dataPayload = response?.data || response;
      const events = Array.isArray(dataPayload) ? dataPayload : [];
      return events.map((event) => {
        let docStatus: 'Approved' | 'Pending Signature' | 'Pending Approval' | 'Expired' = 'Pending Approval';
        const rawStatus = String(event.status).toLowerCase();
        if (rawStatus.includes('approved') || rawStatus.includes('completed')) {
          docStatus = 'Approved';
        } else if (rawStatus.includes('expired')) {
          docStatus = 'Expired';
        } else if (rawStatus.includes('sign')) {
          docStatus = 'Pending Signature';
        } else {
          docStatus = 'Pending Approval';
        }

        return {
          id: `doc-${event.id || event.shipment_id || Math.random()}`,
          title: event.title || `Docs Due: #${event.id}`,
          date: event.document_due_date || event.start || event.end || params.fromDate,
          desc: `Documentation due date for Shipment ID: ${event.shipment_id || 'N/A'} (${event.module || 'N/A'})`,
          type: 'document',
          docType: event.title?.toLowerCase().includes('lc') ? 'Letter of Credit' : 'Invoice',
          docStatus,
        };
      });
    } catch (error) {
      console.error('Failed to fetch documentation:', error);
      throw error;
    }
  },

  getTasks: async (fromDate: string, toDate: string): Promise<CalendarEvent[]> => {
    try {
      const response = await apiClient.get<any>('/api/work-management/calendar/', {
        params: {
          start_date: fromDate,
          end_date: toDate,
        },
      });

      const dataPayload = response?.data || response;
      const events = Array.isArray(dataPayload) ? dataPayload : [];
      return events.map((event) => {
        let priority: 'High' | 'Medium' | 'Low' = 'Medium';
        const rawPriority = String(event.priority).toUpperCase();
        if (rawPriority === 'HIGH' || rawPriority === 'CRITICAL') {
          priority = 'High';
        } else if (rawPriority === 'LOW') {
          priority = 'Low';
        }

        let taskStatus: 'To Do' | 'In Progress' | 'Completed' | 'Cancelled' = 'To Do';
        const rawStatus = String(event.status).toUpperCase();
        if (rawStatus === 'COMPLETED') {
          taskStatus = 'Completed';
        } else if (rawStatus === 'IN_PROGRESS' || rawStatus === 'IN PROGRESS') {
          taskStatus = 'In Progress';
        } else if (rawStatus === 'CANCELLED') {
          taskStatus = 'Cancelled';
        }

        return {
          id: String(event.id),
          title: event.title || `Task #${event.id}`,
          date: event.due_date || event.start_date || fromDate,
          desc: `Task Number: ${event.task_number || 'N/A'}. Priority: ${event.priority || 'N/A'}`,
          type: 'task',
          assignee: 'Assignee',
          priority,
          taskStatus,
        };
      });
    } catch (error) {
      console.error('Failed to fetch tasks for calendar:', error);
      throw error;
    }
  },
};
