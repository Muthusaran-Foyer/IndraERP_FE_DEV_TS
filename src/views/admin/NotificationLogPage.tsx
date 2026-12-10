import { useState, useMemo, useEffect } from 'react';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Search, Download, Printer } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useNotificationLogsQuery } from '@/hooks/useNotificationLogsQuery';

export default function NotificationLogPage() {
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
    const [entriesPerPage, setEntriesPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const { primaryColor } = useStore();

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchQuery(searchQuery);
        }, 400);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    const { data: response, isLoading } = useNotificationLogsQuery(currentPage, debouncedSearchQuery, entriesPerPage);

    const logsList = response?.results || [];
    const totalRecords = response?.count || 0;

    const formatDateTime = (dateStr?: string) => {
        if (!dateStr) return '-';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return dateStr;
        }
    };

    const getWorkflowDisplayName = (workflowObj: any) => {
        if (!workflowObj) return '-';
        if (typeof workflowObj === 'string' || typeof workflowObj === 'number') {
            return `Rule #${workflowObj}`;
        }
        return workflowObj.workflow_name || workflowObj.workflow_code || `Rule #${workflowObj.id}`;
    };

    const handleExport = () => {
        const headers = ['Log ID', 'Recipient', 'Subject', 'Rule', 'Status', 'Error Message', 'Sent At'];
        const csvContent = [
            headers.join(','),
            ...logsList.map((item: any) => [
                `"${item.log_code || (item.id ? `LOG-${String(item.id).padStart(4, '0')}` : item.id)}"`,
                `"${item.recipient || ''}"`,
                `"${item.subject || ''}"`,
                `"${getWorkflowDisplayName(item.workflow)}"`,
                `"${item.status || ''}"`,
                `"${item.error_message || ''}"`,
                `"${item.sent_at || ''}"`
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `notification_logs_export_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('Notification logs exported successfully');
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
      <html>
        <head>
          <title>Notification Logs List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Notification Logs List</h2>
          <table>
            <thead>
              <tr>
                <th>Log ID</th>
                <th>Recipient</th>
                <th>Subject</th>
                <th>Rule</th>
                <th>Status</th>
                <th>Error Message</th>
                <th>Sent At</th>
              </tr>
            </thead>
            <tbody>
              ${logsList.map((item: any) => `
                <tr>
                  <td>${item.log_code || (item.id ? 'LOG-' + String(item.id).padStart(4, '0') : item.id)}</td>
                  <td>${item.recipient || ''}</td>
                  <td>${item.subject || ''}</td>
                  <td>${getWorkflowDisplayName(item.workflow)}</td>
                  <td>${item.status || ''}</td>
                  <td>${item.error_message || ''}</td>
                  <td>${formatDateTime(item.sent_at)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() {
                window.close();
              };
            };
          </script>
        </body>
      </html>
    `);
        printWindow.document.close();
    };

    const columns: ColumnConfig<any>[] = useMemo(() => [
        {
            key: 'log_code',
            header: 'Log ID',
            className: "w-28 text-xs font-mono text-left",
            render: (item: any) => (
                <span className="font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700">
                    {item.log_code || (item.id ? `LOG-${String(item.id).padStart(4, '0')}` : '-')}
                </span>
            )
        },
        {
            key: 'recipient',
            header: 'Recipient',
            className: "text-left font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 min-w-[180px]",
            render: (item: any) => <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">{item.recipient}</span>
        },
        {
            key: 'subject',
            header: 'Subject',
            className: "text-left min-w-[200px]",
            render: (item: any) => <span className="text-sm text-slate-800 dark:text-slate-200 font-semibold">{item.subject || '-'}</span>
        },
        {
            key: 'workflow',
            header: 'Rule',
            className: "text-left min-w-[180px]",
            render: (item: any) => (
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {getWorkflowDisplayName(item.workflow)}
                </span>
            )
        },
        {
            key: 'status',
            header: 'Status',
            className: "w-32 text-left",
            render: (item: any) => {
                const statusStr = String(item.status || '').toUpperCase();
                const isSuccess = statusStr === 'SENT' || statusStr === 'SUCCESS' || statusStr === 'DELIVERED';
                const isFailed = statusStr === 'FAILED' || statusStr === 'ERROR';
                return (
                    <span className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
                        isSuccess
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400"
                            : isFailed
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400"
                                : "bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400"
                    )}>
                        {item.status || 'PENDING'}
                    </span>
                );
            }
        },
        {
            key: 'error_message',
            header: 'Error Message',
            className: "text-left min-w-[180px] text-xs font-mono text-rose-600 dark:text-rose-400 truncate max-w-[250px]",
            render: (item: any) => <span title={item.error_message || ''}>{item.error_message || '-'}</span>
        },
        {
            key: 'sent_at',
            header: 'Sent At',
            className: "w-44 text-left text-xs text-slate-500 dark:text-slate-400 font-medium",
            render: (item: any) => <span>{formatDateTime(item.sent_at)}</span>
        }
    ], []);

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-[1600px] mx-auto p-2 space-y-3 text-left"
        >
            {/* Breadcrumb Navigation */}
            <Breadcrumb>
                <BreadcrumbList className="dark:text-slate-400">
                    <BreadcrumbItem>
                        <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                        <BreadcrumbLink render={<NavLink to="/admin/system-setup">Admin</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                        <BreadcrumbLink render={<NavLink to="/admin/notification-rule">Notifications</NavLink>} />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbPage className="dark:text-slate-300">Notification Log</BreadcrumbPage>
                </BreadcrumbList>
            </Breadcrumb>

            {/* Header bar controls card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Notification Logs</h2>
                        <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
                            {totalRecords} LOGS RECORDED
                        </div>
                    </div>

                    <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
                        <div className="flex items-center gap-4 lg:self-end">
                            <button
                                onClick={handlePrint}
                                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer bg-transparent border-0"
                            >
                                <Printer className="h-3.5 w-3.5" /> Print
                            </button>
                            <button
                                onClick={handleExport}
                                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer bg-transparent border-0"
                            >
                                <Download className="h-3.5 w-3.5" /> Export CSV
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Grid Container */}
            <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

                {/* Upper table toolbar */}
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full xl:w-auto">
                        {/* Live Search */}
                        <div className="relative w-full sm:w-[320px]">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                            <Input
                                placeholder="Search notification log..."
                                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>
                </div>

                {/* Table data structure */}
                <div className="relative">
                    {isLoading && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm rounded-xl">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                        </div>
                    )}
                    <ReusableTable
                        columns={columns}
                        data={logsList}
                        page={currentPage}
                        pageSize={entriesPerPage}
                        totalRecords={totalRecords}
                        onChangePage={(p) => setCurrentPage(p)}
                        onChangePageSize={(s) => {
                            setEntriesPerPage(s);
                            setCurrentPage(1);
                        }}
                        showRowsPerPage={false}
                    />
                </div>
            </div>
        </motion.div>
    );
}
