import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { companyMasterService } from '@/services/config/companyMasterService';
import {
  Search,
  Plus,
  MapPin,
  Phone,
  Mail,
  Globe,
  MoreHorizontal,
  FileText,
  MessageCircle,
  PhoneCall,
  CalendarDays,
  ArrowUpRight,
  Package,
  FileSpreadsheet,
  IndianRupee,
  Clock,
  Edit,
  ArrowLeft
} from 'lucide-react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Skeleton } from '@/components/ui/skeleton';
import { useStore } from '@/store/useStore';
import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';

// --- Mock Data ---

const latestOrders = [
  { no: 'ORD/26/0812', date: '30 Jun 2026', amount: '18,75,000', status: 'Confirmed' },
  { no: 'ORD/26/0760', date: '18 Jun 2026', amount: '12,40,000', status: 'Confirmed' },
  { no: 'ORD/26/0615', date: '02 Jun 2026', amount: '9,80,000', status: 'Shipped' },
  { no: 'ORD/26/0499', date: '15 May 2026', amount: '14,60,000', status: 'Delivered' },
  { no: 'ORD/26/0382', date: '28 Apr 2026', amount: '8,75,000', status: 'Delivered' },
];

const recentShipments = [
  { no: 'SHP/26/0745', date: '28 Jun 2026', amount: '16,25,000', status: 'In Transit' },
  { no: 'SHP/26/0672', date: '14 Jun 2026', amount: '12,40,000', status: 'Delivered' },
  { no: 'SHP/26/0518', date: '31 May 2026', amount: '9,50,000', status: 'Delivered' },
  { no: 'SHP/26/0411', date: '12 May 2026', amount: '13,80,000', status: 'Delivered' },
  { no: 'SHP/26/0299', date: '25 Apr 2026', amount: '8,10,000', status: 'Delivered' },
];

const recentInvoices = [
  { no: 'INV/26/0712', date: '29 Jun 2026', amount: '17,95,000', status: 'Paid' },
  { no: 'INV/26/0641', date: '13 Jun 2026', amount: '12,10,000', status: 'Paid' },
  { no: 'INV/26/0488', date: '30 May 2026', amount: '9,20,000', status: 'Part Paid' },
  { no: 'INV/26/0382', date: '11 May 2026', amount: '13,40,000', status: 'Paid' },
  { no: 'INV/26/0267', date: '24 Apr 2026', amount: '7,95,000', status: 'Paid' },
];

const topProducts = [
  { product: 'Cotton Yarn 40s', qty: '245,000', amount: '2,85,40,000' },
  { product: 'Polyester Fabric', qty: '198,500', amount: '2,25,60,000' },
  { product: 'Viscose Fabric', qty: '172,000', amount: '1,95,30,000' },
  { product: 'Grey Fabric', qty: '156,000', amount: '1,60,20,000' },
  { product: 'Dyed Fabric', qty: '120,000', amount: '1,10,50,000' },
];

const timeline = [
  { type: 'Phone Call', title: 'Spoke with Mr. S. Kumar regarding new fabric requirement.', by: 'NR Patnaik', time: 'Today, 10:30 AM', icon: PhoneCall },
  { type: 'Email Sent', title: 'Sent Proforma Invoice INV/26/0712', by: 'System', time: 'Yesterday, 04:15 PM', icon: Mail },
  { type: 'WhatsApp', title: 'Shared new collection catalog.', by: 'Sales Team', time: '01 Jul 2026, 11:20 AM', icon: MessageCircle },
  { type: 'Email Received', title: 'Received PO for 10,000 meters fabric.', by: 'info@indratextiles.com', time: '30 Jun 2026, 03:40 PM', icon: Mail },
  { type: 'Phone Call', title: 'Discussed payment terms.', by: 'NR Patnaik', time: '29 Jun 2026, 12:10 PM', icon: PhoneCall },
  { type: 'Meeting', title: 'Product review meeting.', by: 'Sales Team', time: '26 Jun 2026, 03:00 PM', icon: CalendarDays },
];

const pieData = [
  { name: 'Paid', value: 96520000, color: '#10b981' },
  { name: 'Part Paid', value: 3585000, color: '#f59e0b' },
  { name: 'Overdue', value: 2540000, color: '#ef4444' },
];

const trendData = [
  { name: 'Jul', orders: 0.8, payments: 0.6 },
  { name: 'Aug', orders: 1.1, payments: 0.8 },
  { name: 'Sep', orders: 1.4, payments: 1.0 },
  { name: 'Oct', orders: 1.0, payments: 1.1 },
  { name: 'Nov', orders: 0.9, payments: 1.0 },
  { name: 'Dec', orders: 1.1, payments: 1.2 },
  { name: 'Jan', orders: 1.0, payments: 0.9 },
  { name: 'Feb', orders: 1.3, payments: 1.1 },
  { name: 'Mar', orders: 1.6, payments: 1.4 },
  { name: 'Apr', orders: 1.7, payments: 1.6 },
  { name: 'May', orders: 1.5, payments: 1.4 },
  { name: 'Jun', orders: 1.4, payments: 1.3 },
];

const StatusBadge = ({ status }: { status: string }) => {
  let bg = "bg-slate-100 text-slate-700 border-slate-200";
  if (status === "Confirmed" || status === "Paid" || status === "Delivered") bg = "bg-emerald-50 text-emerald-600 border-emerald-200";
  if (status === "Shipped" || status === "In Transit") bg = "bg-blue-50 text-blue-600 border-blue-200";
  if (status === "Part Paid") bg = "bg-amber-50 text-amber-600 border-amber-200";

  return (
    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${bg}`}>
      {status}
    </span>
  );
};

function CustomerOverviewContent({ account, hideHeader }: { account: any, hideHeader?: boolean }) {
  const { primaryColor } = useStore();
  const navigate = useNavigate();

  return (
    <div className="flex-1 space-y-4 p-2 bg-slate-50/50 dark:bg-slate-950/50 w-full overflow-x-hidden min-h-screen">
      {/* Breadcrumbs */}
      {!hideHeader && (
        <>
          <div>
            <Breadcrumb>
              <BreadcrumbList className="dark:text-slate-400">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/company-master">Config</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/company-master">Company Master</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbPage className="dark:text-slate-300">Customer Overview</BreadcrumbPage>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4 mt-2">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" className="h-9 w-9 text-slate-500 hover:text-slate-700" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Customer Overview</h1>
                <p className="text-muted-foreground text-sm">View detailed insights, orders, and interactions for this customer.</p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Customer Header Card */}
      <div className="bg-white border dark:bg-slate-900 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-6">

          <div className="flex items-start gap-5 lg:w-[35%]">
            {/* Logo */}
            <div className="w-20 h-20 shrink-0 rounded-lg bg-white border flex flex-col items-center justify-center p-2 shadow-sm">
              <div className="text-center font-bold text-blue-800 text-xl leading-tight">
                {account?.com_displayname?.substring(0, 5) || 'Indra'}
              </div>
              <div className="text-blue-600 text-xs">Textiles</div>
            </div>

            {/* Main Info */}
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-slate-800">{account?.com_name || 'N/A'}</h1>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold rounded">Active</span>
              </div>
              <p className="text-xs text-slate-500 font-medium pb-2">Textile Trading Company</p>

              <div className="space-y-1.5 text-xs text-slate-600 font-medium">
                <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {[account?.com_city, account?.com_state, account?.com_country === 101 ? 'India' : account?.com_country].filter(Boolean).join(', ')}</div>
                <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {account?.com_phone || 'N/A'}</div>
                <div className="flex items-center gap-2 text-blue-600"><Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {account?.com_email || 'N/A'}</div>
                <div className="flex items-center gap-2 text-blue-600"><Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {account?.com_web || 'N/A'}</div>
              </div>
            </div>
          </div>

          <div className="hidden lg:block w-px bg-slate-200 my-2"></div>

          <div className="flex-1 flex gap-6 text-xs">
            <div className="space-y-4">
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Customer Code</span><span className="font-medium">: {account?.com_code || 'N/A'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Customer Type</span><span className="font-medium">: {account?.com_type || 'Trading'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">UST ID</span><span className="font-medium">: {account?.com_ustid || 'N/A'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">TAX NO.</span><span className="font-medium">: {account?.tax_no || 'N/A'}</span></div>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Primary Contact</span><span className="font-medium">: Mr. S. Kumar</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Designation</span><span className="font-medium">: Managing Director</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Phone</span><span className="font-medium">: +91 98422 33445</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Email</span><span className="font-medium text-blue-600">: skumar@indratextiles.com</span></div>
            </div>
          </div>

        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <FileText className="h-4 w-4 text-blue-500 p-0.5 border border-blue-200 bg-blue-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Total Orders (YTD)</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">128</h3>
              <span className="text-[10px] text-slate-500 font-medium">₹ 12,45,80,000</span>
            </div>
            <span className="text-[10px] text-emerald-500 font-bold flex items-center"><ArrowUpRight className="h-3 w-3" /> 18.6%</span>
          </div>
        </div>

        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Package className="h-4 w-4 text-amber-500 p-0.5 border border-amber-200 bg-amber-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Shipments (YTD)</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">117</h3>
              <span className="text-[10px] text-slate-500 font-medium">₹ 11,23,40,000</span>
            </div>
            <span className="text-[10px] text-emerald-500 font-bold flex items-center"><ArrowUpRight className="h-3 w-3" /> 16.2%</span>
          </div>
        </div>

        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <FileSpreadsheet className="h-4 w-4 text-purple-500 p-0.5 border border-purple-200 bg-purple-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Invoices (YTD)</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">113</h3>
              <span className="text-[10px] text-slate-500 font-medium">₹ 10,98,75,000</span>
            </div>
            <span className="text-[10px] text-emerald-500 font-bold flex items-center"><ArrowUpRight className="h-3 w-3" /> 15.8%</span>
          </div>
        </div>

        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <IndianRupee className="h-4 w-4 text-emerald-500 p-0.5 border border-emerald-200 bg-emerald-50 rounded-full" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Payments Received (YTD)</span>
          </div>
          <div className="flex justify-between flex-col items-start">
            <h3 className="text-base font-bold leading-none">₹ 9,65,20,000</h3>
            <span className="text-[10px] text-emerald-500 font-bold flex items-center"><ArrowUpRight className="h-3 w-3" /> 17.3%</span>
          </div>
        </div>

        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <FileText className="h-4 w-4 text-red-500 p-0.5 border border-red-200 bg-red-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Outstanding Amount</span>
          </div>
          <div className="flex flex-col">
            <h3 className="text-base font-bold leading-none">₹ 1,33,55,000</h3>
            <span className="text-[10px] text-red-500 font-medium mt-1">Overdue: ₹ 25,40,000</span>
          </div>
        </div>

      </div>

      {/* Main Layout Grid */}
      <div className="flex flex-col gap-4">

        <div className="space-y-4">

          {/* Tables Row 1 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Latest Orders */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-3 border-b">
                <h3 className="font-bold text-sm">Latest Orders</h3>
                <a href="#" className="text-xs text-blue-600 font-medium">View All</a>
              </div>
              <div className="flex-1 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-b">
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500">Order No</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500">Order Date</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right">Amount (₹)</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right pr-4">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {latestOrders.map((o, i) => (
                      <TableRow key={i} className="border-b-0 text-xs hover:bg-slate-50">
                        <TableCell className="py-2.5 text-blue-600 font-medium">{o.no}</TableCell>
                        <TableCell className="py-2.5">{o.date}</TableCell>
                        <TableCell className="py-2.5 text-right">{o.amount}</TableCell>
                        <TableCell className="py-2.5 text-right pr-4"><StatusBadge status={o.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Recent Shipments */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-3 border-b">
                <h3 className="font-bold text-sm">Recent Shipments</h3>
                <a href="#" className="text-xs text-blue-600 font-medium">View All</a>
              </div>
              <div className="flex-1 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-b">
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500">Shipment No</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500">Ship Date</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right">Amount (₹)</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right pr-4">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentShipments.map((o, i) => (
                      <TableRow key={i} className="border-b-0 text-xs hover:bg-slate-50">
                        <TableCell className="py-2.5 text-blue-600 font-medium">{o.no}</TableCell>
                        <TableCell className="py-2.5">{o.date}</TableCell>
                        <TableCell className="py-2.5 text-right">{o.amount}</TableCell>
                        <TableCell className="py-2.5 text-right pr-4"><StatusBadge status={o.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Recent Invoices */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-3 border-b">
                <h3 className="font-bold text-sm">Recent Invoices</h3>
                <a href="#" className="text-xs text-blue-600 font-medium">View All</a>
              </div>
              <div className="flex-1 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-b">
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500">Invoice No</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500">Invoice Date</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right">Amount (₹)</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right pr-4">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentInvoices.map((o, i) => (
                      <TableRow key={i} className="border-b-0 text-xs hover:bg-slate-50">
                        <TableCell className="py-2.5 text-blue-600 font-medium">{o.no}</TableCell>
                        <TableCell className="py-2.5">{o.date}</TableCell>
                        <TableCell className="py-2.5 text-right">{o.amount}</TableCell>
                        <TableCell className="py-2.5 text-right pr-4"><StatusBadge status={o.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            {/* Payments Overview Pie */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-3 border-b">
                <h3 className="font-bold text-sm">Payments Overview</h3>
                <a href="#" className="text-xs text-blue-600 font-medium">View All</a>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-center gap-4">
                <div className="flex gap-4 items-center">
                  <div className="w-[100px] h-[100px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={30}
                          outerRadius={45}
                          paddingAngle={2}
                          dataKey="value"
                          stroke="none"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val: number) => `₹ ${val.toLocaleString()}`} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 space-y-2">
                    {pieData.map(d => (
                      <div key={d.name} className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: d.color }}></div>
                          <span className="font-medium text-slate-700">{d.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 w-[70px] text-right">
                          ₹ {(d.value / 10000000).toFixed(2)}Cr ({Math.round(d.value / 102645000 * 100)}%)
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 mt-1 border-t flex justify-between items-center text-xs bg-slate-50 p-2 rounded">
                  <span className="font-bold text-slate-700">Total Receivables</span>
                  <span className="font-bold text-sm">₹ 11,26,45,000</span>
                </div>
              </div>
            </div>

            {/* Business Trend Line Chart */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-3 border-b">
                <h3 className="font-bold text-sm">Business Trend <span className="font-normal text-slate-500">(Last 12 Months)</span></h3>
                <a href="#" className="text-xs text-blue-600 font-medium">View Report</a>
              </div>
              <div className="p-3 flex-1 h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(val) => `${val}Cr`} />
                    <Tooltip formatter={(val: number) => [`${val} Cr`, '']} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
                    <Line type="monotone" dataKey="orders" name="Orders" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                    <Line type="monotone" dataKey="payments" name="Payments" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Products Table */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-3 border-b">
                <h3 className="font-bold text-sm">Top Products</h3>
                <a href="#" className="text-xs text-blue-600 font-medium">View All</a>
              </div>
              <div className="flex-1 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-b">
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500">Product</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right">Qty Sold</TableHead>
                      <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right pr-4">Amount (₹)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topProducts.map((p, i) => (
                      <TableRow key={i} className="border-b-0 text-xs hover:bg-slate-50">
                        <TableCell className="py-2.5 font-medium text-slate-700">{p.product}</TableCell>
                        <TableCell className="py-2.5 text-right">{p.qty}</TableCell>
                        <TableCell className="py-2.5 text-right pr-4">{p.amount}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

          </div>

          {/* Footer block: Notes and Open Tasks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-3 border-b">
                <h3 className="font-bold text-sm">Notes</h3>
                <a href="#" className="text-xs text-blue-600 font-medium">View All</a>
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <div className="space-y-3 text-xs text-slate-600 leading-relaxed flex-1">
                  <p>Preferred payment terms: <span className="font-medium text-slate-800">30 Days Credit</span></p>
                  <p>Special pricing applicable for bulk orders above 20,000 meters.</p>
                  <p className="font-bold text-slate-800">Quality standards: As per ISO 9001:2015</p>
                </div>
                <div className="pt-3 text-[10px] text-slate-400 mt-2 border-t border-slate-100">
                  Last updated by NR Patnaik on 02 Jul 2026, 05:30 PM
                </div>
              </div>
            </div>

            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-3 border-b">
                <h3 className="font-bold text-sm">Open Tasks</h3>
                <a href="#" className="text-xs text-blue-600 font-medium">View All</a>
              </div>
              <div className="p-4 space-y-4">
                <div className="flex items-start justify-between gap-2 text-xs">
                  <div className="flex items-start gap-2">
                    <div className="mt-0.5 w-3 h-3 border border-slate-300 rounded-sm shrink-0 flex items-center justify-center"></div>
                    <span className="text-slate-700 font-medium">Follow up for outstanding payment</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[10px] text-slate-500">Due: 10 Jul 2026</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-600 border border-red-200">High</span>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-2 text-xs">
                  <div className="flex items-start gap-2">
                    <div className="mt-0.5 w-3 h-3 border border-slate-300 rounded-sm shrink-0 flex items-center justify-center"></div>
                    <span className="text-slate-700 font-medium">Confirm receipt of shipment SHP/26/0745</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[10px] text-slate-500">Due: 06 Jul 2026</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200">Medium</span>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-2 text-xs">
                  <div className="flex items-start gap-2">
                    <div className="mt-0.5 w-3 h-3 border border-slate-300 rounded-sm shrink-0 flex items-center justify-center"></div>
                    <span className="text-slate-700 font-medium">Share new price list for Q3</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[10px] text-slate-500">Due: 08 Jul 2026</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200">Medium</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Timeline moved to bottom row */}
        <div className="w-full">
          <div className="bg-white border rounded-xl shadow-sm overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between p-3 border-b">
              <h3 className="font-bold text-sm">Communication Timeline</h3>
              <a href="#" className="text-xs text-blue-600 font-medium">View All</a>
            </div>
            <div className="p-5 pt-6 space-y-4 flex-1">
              {timeline.map((item, idx) => {
                const Icon = item.icon;
                let iconColor = "text-blue-500 bg-blue-50 border-blue-200";
                if (item.type.includes('Email')) iconColor = "text-emerald-500 bg-emerald-50 border-emerald-200";
                if (item.type.includes('WhatsApp')) iconColor = "text-green-500 bg-green-50 border-green-200";
                if (item.type.includes('Meeting')) iconColor = "text-indigo-500 bg-indigo-50 border-indigo-200";

                return (
                  <div key={idx} className="relative pl-8">
                    {/* Line */}
                    {idx !== timeline.length - 1 && (
                      <div className="absolute left-[13px] top-6 bottom-[-32px] w-px bg-slate-200"></div>
                    )}
                    {/* Icon marker */}
                    <div className={`absolute left-0 top-0 w-7 h-7 rounded-full border flex items-center justify-center z-10 bg-white ${iconColor}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    {/* Content */}
                    <div className="-mt-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-slate-800">{item.type}</span>
                        <span className="text-[10px] text-slate-500 font-medium">{item.time}</span>
                      </div>
                      <p className="text-xs text-slate-600 mb-1.5 leading-relaxed font-medium">
                        {item.title}
                      </p>
                      <p className="text-[10px] font-medium text-slate-400">
                        By: {item.by}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

function SupplierOverviewContent({ account, hideHeader }: { account: any, hideHeader?: boolean }) {
  const { primaryColor } = useStore();
  const navigate = useNavigate();

  return (
    <div className="flex-1 space-y-4 p-2 bg-slate-50/50 dark:bg-slate-950/50 w-full overflow-x-hidden min-h-screen">
      {/* Breadcrumbs */}
      {!hideHeader && (
        <>
          <div>
            <Breadcrumb>
              <BreadcrumbList className="dark:text-slate-400">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/company-master">Config</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/company-master">Company Master</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbPage className="dark:text-slate-300">Supplier Overview</BreadcrumbPage>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4 mt-2">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" className="h-9 w-9 text-slate-500 hover:text-slate-700" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Supplier Overview</h1>
                <p className="text-muted-foreground text-sm">View detailed insights, orders, and interactions for this supplier.</p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Supplier Header Card */}
      <div className="bg-white border dark:bg-slate-900 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-6">

          <div className="flex items-start gap-5 lg:w-[35%]">
            {/* Logo */}
            <div className="w-20 h-20 shrink-0 rounded-lg bg-white border flex flex-col items-center justify-center p-2 shadow-sm text-red-600">
              <div className="text-center font-bold text-xs leading-tight">
                {account?.com_displayname?.substring(0, 8) || 'Supplier'}
              </div>
            </div>

            {/* Main Info */}
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-slate-800">{account?.com_name || 'N/A'}</h1>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold rounded">Active</span>
              </div>
              <p className="text-xs text-slate-500 font-medium pb-2">Textile Supplier</p>

              <div className="space-y-1.5 text-xs text-slate-600 font-medium">
                <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {[account?.com_city, account?.com_state, account?.com_country === 101 ? 'India' : account?.com_country].filter(Boolean).join(', ')}</div>
                <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {account?.com_phone || 'N/A'}</div>
                <div className="flex items-center gap-2 text-blue-600"><Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {account?.com_email || 'N/A'}</div>
                <div className="flex items-center gap-2 text-blue-600"><Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {account?.com_web || 'N/A'}</div>
              </div>
            </div>
          </div>

          <div className="hidden lg:block w-px bg-slate-200 my-2"></div>

          <div className="flex-1 flex gap-6 text-xs">
            <div className="space-y-4">
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Supplier Code</span><span className="font-medium">: {account?.com_code || 'N/A'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Supplier Type</span><span className="font-medium">: {account?.com_type || 'Fabric Supplier'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">UST ID</span><span className="font-medium">: {account?.com_ustid || 'N/A'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">TAX NO.</span><span className="font-medium">: {account?.tax_no || 'N/A'}</span></div>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Primary Contact</span><span className="font-medium">: Mr. Ramesh Kumar</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Designation</span><span className="font-medium">: Sales Manager</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Phone</span><span className="font-medium">: +91 98422 99887</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Email</span><span className="font-medium text-blue-600">: ramesh@shreefabrics.com</span></div>
            </div>
          </div>

        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <FileText className="h-4 w-4 text-blue-500 p-0.5 border border-blue-200 bg-blue-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Total POs (YTD)</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">156</h3>
              <span className="text-[10px] text-slate-500 font-medium">₹ 18,75,40,000</span>
            </div>
            <span className="text-[10px] text-emerald-500 font-bold flex items-center"><ArrowUpRight className="h-3 w-3" /> 14.8%</span>
          </div>
        </div>

        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Package className="h-4 w-4 text-amber-500 p-0.5 border border-amber-200 bg-amber-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Shipments (YTD)</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">142</h3>
              <span className="text-[10px] text-slate-500 font-medium">₹ 16,45,20,000</span>
            </div>
            <span className="text-[10px] text-emerald-500 font-bold flex items-center"><ArrowUpRight className="h-3 w-3" /> 15.6%</span>
          </div>
        </div>

        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <FileSpreadsheet className="h-4 w-4 text-purple-500 p-0.5 border border-purple-200 bg-purple-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Invoices (YTD)</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">139</h3>
              <span className="text-[10px] text-slate-500 font-medium">₹ 15,90,25,000</span>
            </div>
            <span className="text-[10px] text-emerald-500 font-bold flex items-center"><ArrowUpRight className="h-3 w-3" /> 16.1%</span>
          </div>
        </div>

        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <IndianRupee className="h-4 w-4 text-emerald-500 p-0.5 border border-emerald-200 bg-emerald-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Payments Made (YTD)</span>
          </div>
          <div className="flex justify-between flex-col align-start">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">₹ 15,50,80,000</h3>
            </div>
            <span className="text-[10px] text-emerald-500 font-bold flex items-center"><ArrowUpRight className="h-3 w-3" /> 17.3%</span>
          </div>
        </div>

        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <FileText className="h-4 w-4 text-rose-500 p-0.5 border border-rose-200 bg-rose-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Outstanding Amount</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">₹ 39,45,000</h3>
              <span className="text-[10px] text-rose-500 font-medium">Overdue: ₹ 8,20,000</span>
            </div>
          </div>
        </div>

      </div>

      <div className="flex flex-col gap-4">
        {/* Left Main Content - 3 columns */}
        <div className="flex flex-col gap-4">

          {/* Tables Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

            {/* Purchase Orders */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-[13px] font-bold text-slate-800">Recent Purchase Orders</h3>
                <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View All</span>
              </div>
              <div className="p-0 flex-1">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="text-[10px] h-8">PO No</TableHead>
                      <TableHead className="text-[10px] h-8">PO Date</TableHead>
                      <TableHead className="text-[10px] h-8 text-right">Amount (₹)</TableHead>
                      <TableHead className="text-[10px] h-8 text-center">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      { no: 'PO/26/0784', date: '28 Jun 2026', amount: '18,75,000', status: 'Confirmed' },
                      { no: 'PO/26/0756', date: '20 Jun 2026', amount: '12,40,000', status: 'Confirmed' },
                      { no: 'PO/26/0721', date: '10 Jun 2026', amount: '9,80,000', status: 'Shipped' },
                      { no: 'PO/26/0699', date: '28 May 2026', amount: '14,60,000', status: 'Delivered' },
                      { no: 'PO/26/0567', date: '15 May 2026', amount: '8,75,000', status: 'Delivered' }
                    ].map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-[11px] py-2 font-medium text-blue-600">{row.no}</TableCell>
                        <TableCell className="text-[11px] py-2 text-slate-600">{row.date}</TableCell>
                        <TableCell className="text-[11px] py-2 text-right">{row.amount}</TableCell>
                        <TableCell className="text-[11px] py-2 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${row.status === "Confirmed" || row.status === "Paid" || row.status === "Delivered" ? "bg-emerald-50 text-emerald-600 border-emerald-200" : (row.status === "Shipped" || row.status === "In Transit" ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-amber-50 text-amber-600 border-amber-200")}`}>{row.status}</span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Recent Shipments */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-[13px] font-bold text-slate-800">Recent Shipments</h3>
                <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View All</span>
              </div>
              <div className="p-0 flex-1">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="text-[10px] h-8">Shipment No</TableHead>
                      <TableHead className="text-[10px] h-8">Ship Date</TableHead>
                      <TableHead className="text-[10px] h-8 text-right">Amount (₹)</TableHead>
                      <TableHead className="text-[10px] h-8 text-center">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      { no: 'SHP/26/0651', date: '27 Jun 2026', amount: '18,75,000', status: 'In Transit' },
                      { no: 'SHP/26/0612', date: '19 Jun 2026', amount: '12,40,000', status: 'Delivered' },
                      { no: 'SHP/26/0575', date: '09 Jun 2026', amount: '9,80,000', status: 'Delivered' },
                      { no: 'SHP/26/0540', date: '26 May 2026', amount: '14,60,000', status: 'Delivered' },
                      { no: 'SHP/26/0478', date: '14 May 2026', amount: '8,75,000', status: 'Delivered' }
                    ].map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-[11px] py-2 font-medium text-blue-600">{row.no}</TableCell>
                        <TableCell className="text-[11px] py-2 text-slate-600">{row.date}</TableCell>
                        <TableCell className="text-[11px] py-2 text-right">{row.amount}</TableCell>
                        <TableCell className="text-[11px] py-2 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${row.status === "Confirmed" || row.status === "Paid" || row.status === "Delivered" ? "bg-emerald-50 text-emerald-600 border-emerald-200" : (row.status === "Shipped" || row.status === "In Transit" ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-amber-50 text-amber-600 border-amber-200")}`}>{row.status}</span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Recent Invoices */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-[13px] font-bold text-slate-800">Recent Invoices</h3>
                <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View All</span>
              </div>
              <div className="p-0 flex-1">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="text-[10px] h-8">Invoice No</TableHead>
                      <TableHead className="text-[10px] h-8">Invoice Date</TableHead>
                      <TableHead className="text-[10px] h-8 text-right">Amount (₹)</TableHead>
                      <TableHead className="text-[10px] h-8 text-center">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      { no: 'INV/26/0633', date: '25 Jun 2026', amount: '18,15,000', status: 'Paid' },
                      { no: 'INV/26/0595', date: '18 Jun 2026', amount: '12,10,000', status: 'Paid' },
                      { no: 'INV/26/0554', date: '08 Jun 2026', amount: '9,75,000', status: 'Paid' },
                      { no: 'INV/26/0510', date: '25 May 2026', amount: '14,20,000', status: 'Part Paid' },
                      { no: 'INV/26/0448', date: '13 May 2026', amount: '8,50,000', status: 'Paid' }
                    ].map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-[11px] py-2 font-medium text-blue-600">{row.no}</TableCell>
                        <TableCell className="text-[11px] py-2 text-slate-600">{row.date}</TableCell>
                        <TableCell className="text-[11px] py-2 text-right">{row.amount}</TableCell>
                        <TableCell className="text-[11px] py-2 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${row.status === "Confirmed" || row.status === "Paid" || row.status === "Delivered" ? "bg-emerald-50 text-emerald-600 border-emerald-200" : (row.status === "Shipped" || row.status === "In Transit" ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-amber-50 text-amber-600 border-amber-200")}`}>{row.status}</span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[300px]">
            {/* Payments Overview */}
            <div className="bg-white border rounded-xl shadow-sm flex flex-col h-full">
              <div className="flex items-center justify-between p-4 pb-2 border-b">
                <h3 className="text-[13px] font-bold text-slate-800">Payments Overview</h3>
                <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View All</span>
              </div>
              <div className="flex-1 flex p-2">
                <div className="w-[120px] relative flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Paid', value: 86, color: '#10b981' },
                          { name: 'Part Paid', value: 9, color: '#f59e0b' },
                          { name: 'Overdue', value: 5, color: '#ef4444' }
                        ]}
                        innerRadius={30}
                        outerRadius={50}
                        paddingAngle={2}
                        dataKey="value"
                        stroke="none"
                      >
                        {[
                          { name: 'Paid', value: 86, color: '#10b981' },
                          { name: 'Part Paid', value: 9, color: '#f59e0b' },
                          { name: 'Overdue', value: 5, color: '#ef4444' }
                        ].map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 flex flex-col justify-center gap-3 pl-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded bg-emerald-500"></div><span className="text-[11px] text-slate-600">Paid</span></div>
                    <span className="text-[11px] font-medium text-slate-800">₹ 15,50,80,000 (86%)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded bg-amber-500"></div><span className="text-[11px] text-slate-600">Part Paid</span></div>
                    <span className="text-[11px] font-medium text-slate-800">₹ 1,74,95,000 (9%)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded bg-red-500"></div><span className="text-[11px] text-slate-600">Overdue</span></div>
                    <span className="text-[11px] font-medium text-slate-800">₹ 39,45,000 (5%)</span>
                  </div>
                </div>
              </div>
              <div className="p-3 border-t bg-slate-50 flex items-center justify-between rounded-b-xl">
                <span className="text-[11px] font-semibold text-slate-600">Total Payments Made</span>
                <span className="text-sm font-bold text-slate-800">₹ 15,50,80,000</span>
              </div>
            </div>

            {/* Business Trend */}
            <div className="bg-white border rounded-xl shadow-sm flex flex-col h-full">
              <div className="flex items-center justify-between p-4 pb-2 border-b">
                <h3 className="text-[13px] font-bold text-slate-800">Business Trend (Last 12 Months)</h3>
                <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View Report</span>
              </div>
              <div className="flex-1 p-2 pt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[
                    { name: 'Jul', po: 10, payment: 8 },
                    { name: 'Aug', po: 12, payment: 9 },
                    { name: 'Sep', po: 15, payment: 12 },
                    { name: 'Oct', po: 11, payment: 10 },
                    { name: 'Nov', po: 14, payment: 11 },
                    { name: 'Dec', po: 12, payment: 10 },
                    { name: 'Jan', po: 16, payment: 12 },
                    { name: 'Feb', po: 18, payment: 14 },
                    { name: 'Mar', po: 17, payment: 13 },
                    { name: 'Apr', po: 19, payment: 15 },
                    { name: 'May', po: 18, payment: 16 },
                    { name: 'Jun', po: 20, payment: 17 },
                  ]} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#64748b' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#64748b' }} tickFormatter={(val) => `${val}L`} />
                    <Tooltip
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      labelStyle={{ fontWeight: 'bold', color: '#1e293b', marginBottom: '4px' }}
                      itemStyle={{ fontSize: '11px', padding: '2px 0' }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
                    <Line type="monotone" dataKey="po" name="PO Amount" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3, fill: '#3b82f6', strokeWidth: 0 }} activeDot={{ r: 5 }} />
                    <Line type="monotone" dataKey="payment" name="Payment Amount" stroke="#10b981" strokeWidth={2} dot={{ r: 3, fill: '#10b981', strokeWidth: 0 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Supplied Items */}
            <div className="bg-white border rounded-xl shadow-sm overflow-hidden flex flex-col h-full">
              <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-[13px] font-bold text-slate-800">Top Supplied Items</h3>
                <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View All</span>
              </div>
              <div className="p-0 flex-1 overflow-y-auto">
                <Table>
                  <TableHeader className="bg-slate-50 sticky top-0">
                    <TableRow>
                      <TableHead className="text-[10px] h-8">Item</TableHead>
                      <TableHead className="text-[10px] h-8 text-right">Qty Supplied</TableHead>
                      <TableHead className="text-[10px] h-8 text-right">Amount (₹)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      { product: 'Cotton Yarn 40s', qty: '1,25,000 Kgs', amount: '2,85,40,000' },
                      { product: 'Grey Fabric', qty: '98,500 Mtrs', amount: '2,25,60,000' },
                      { product: 'Polyester Fabric', qty: '85,200 Mtrs', amount: '1,95,30,000' },
                      { product: 'Viscose Fabric', qty: '72,400 Mtrs', amount: '1,60,20,000' },
                      { product: 'Dyed Fabric', qty: '54,600 Mtrs', amount: '1,10,50,000' },
                    ].map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-[11px] py-2 font-medium text-slate-700">{row.product}</TableCell>
                        <TableCell className="text-[11px] py-2 text-slate-600 text-right">{row.qty}</TableCell>
                        <TableCell className="text-[11px] py-2 text-right font-medium text-slate-800">{row.amount}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>

          {/* Bottom Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

            {/* Supplier Notes */}
            <div className="bg-white border rounded-xl shadow-sm p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[13px] font-bold text-slate-800">Supplier Notes</h3>
                <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View All</span>
              </div>
              <ul className="space-y-3 text-[11px] text-slate-700 list-disc pl-4">
                <li>Preferred supplier for cotton & blended fabrics.</li>
                <li>Quality rating: A (Excellent)</li>
                <li>Average lead time: 7 - 10 days</li>
                <li>Payment terms: 30 Days Credit</li>
              </ul>
              <div className="mt-4 text-[9px] text-slate-400">
                Last updated by NR Patnaik on 02 Jul 2026, 05:25 PM
              </div>
            </div>

            {/* Open Tasks */}
            <div className="bg-white border rounded-xl shadow-sm p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[13px] font-bold text-slate-800">Open Tasks</h3>
                <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View All</span>
              </div>
              <div className="space-y-3">
                {[
                  { text: 'Confirm delivery of SHP/26/0651', due: '03 Jul 2026', priority: 'High', color: 'text-red-600 bg-red-50' },
                  { text: 'Follow up on overdue amount', due: '05 Jul 2026', priority: 'High', color: 'text-red-600 bg-red-50' },
                  { text: 'Approve quality report for Grey Fabric batch', due: '07 Jul 2026', priority: 'Medium', color: 'text-amber-600 bg-amber-50' },
                ].map((task, i) => (
                  <div key={i} className="flex items-start gap-2 border-b pb-2 last:border-0 last:pb-0">
                    <input type="checkbox" className="mt-1 h-3 w-3 rounded border-slate-300" />
                    <div className="flex-1">
                      <p className="text-[11px] text-slate-700">{task.text}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[9px] text-slate-400">Due: {task.due}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${task.color}`}>{task.priority}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>

        {/* Timeline moved to bottom row */}
        <div className="w-full">
          <div className="bg-white border rounded-xl shadow-sm p-4 flex flex-col h-full">
            <div className="flex items-center justify-between mb-4 pb-2 border-b shrink-0">
              <h3 className="text-[13px] font-bold text-slate-800">Communication Timeline</h3>
              <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View All</span>
            </div>
            <div className="p-5 pt-6 space-y-4 flex-1">
              {timeline.map((item, idx) => {
                const Icon = item.icon;
                let iconColor = "text-blue-500 bg-blue-50 border-blue-200";
                if (item.type.includes('Email')) iconColor = "text-emerald-500 bg-emerald-50 border-emerald-200";
                if (item.type.includes('WhatsApp')) iconColor = "text-green-500 bg-green-50 border-green-200";
                if (item.type.includes('Meeting')) iconColor = "text-indigo-500 bg-indigo-50 border-indigo-200";

                return (
                  <div key={idx} className="relative pl-8">
                    {/* Line */}
                    {idx !== timeline.length - 1 && (
                      <div className="absolute left-[13px] top-6 bottom-[-32px] w-px bg-slate-200"></div>
                    )}
                    {/* Icon marker */}
                    <div className={`absolute left-0 top-0 w-7 h-7 rounded-full border flex items-center justify-center z-10 bg-white ${iconColor}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    {/* Content */}
                    <div className="-mt-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-slate-800">{item.type}</span>
                        <span className="text-[10px] text-slate-500 font-medium">{item.time}</span>
                      </div>
                      <p className="text-xs text-slate-600 mb-1.5 leading-relaxed font-medium">
                        {item.title}
                      </p>
                      <p className="text-[10px] font-medium text-slate-400">
                        By: {item.by}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CombinedOverviewContent({ account }: { account: any }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = React.useState<'customer' | 'supplier'>('customer');

  return (
    <div className="flex-1 space-y-4 p-2 bg-slate-50/50 dark:bg-slate-950/50 w-full overflow-x-hidden min-h-screen">
      {/* Breadcrumbs */}
      <div>
        <Breadcrumb>
          <BreadcrumbList className="dark:text-slate-400">
            <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/company-master">Config</NavLink>} /></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/company-master">Company Master</NavLink>} /></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage className="dark:text-slate-300">Combined Overview</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4 mt-2">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" className="h-9 w-9 text-slate-500 hover:text-slate-700" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Account Overview</h1>
            <p className="text-muted-foreground text-sm">View detailed insights for this customer & supplier.</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg w-fit mb-4">
        <button
          onClick={() => setActiveTab('customer')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'customer' ? 'bg-white dark:bg-slate-950 text-blue-600 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-300'}`}
        >
          Customer Dashboard
        </button>
        <button
          onClick={() => setActiveTab('supplier')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'supplier' ? 'bg-white dark:bg-slate-950 text-blue-600 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-300'}`}
        >
          Supplier Dashboard
        </button>
      </div>

      <div className="-mx-2 -mt-4">
        {activeTab === 'customer' ? (
          <CustomerOverviewContent account={account} hideHeader={true} />
        ) : (
          <SupplierOverviewContent account={account} hideHeader={true} />
        )}
      </div>
    </div>
  );
}

function AccountOverviewSkeleton() {
  return (
    <div className="flex-1 space-y-4 p-2 bg-slate-50/50 dark:bg-slate-950/50 w-full overflow-x-hidden min-h-screen">
      {/* Breadcrumbs */}
      <Skeleton className="h-4 w-64 mb-4 mt-2" />

      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4 mt-2">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-md" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72" />
          </div>
        </div>
      </div>

      {/* Profile Card */}
      <div className="bg-white border dark:bg-slate-900 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex items-start gap-5 lg:w-[35%]">
            <Skeleton className="w-20 h-20 shrink-0 rounded-lg" />
            <div className="space-y-2 w-full">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <div className="space-y-2 mt-4">
                <Skeleton className="h-3 w-5/6" />
                <Skeleton className="h-3 w-4/6" />
                <Skeleton className="h-3 w-5/6" />
              </div>
            </div>
          </div>
          <div className="hidden lg:block w-px bg-slate-200 my-2"></div>
          <div className="flex-1 flex gap-6">
            <div className="space-y-4 w-1/2 pt-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
            </div>
            <div className="space-y-4 w-1/2 pt-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>

      {/* Tables/Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <Skeleton className="h-[400px] w-full rounded-xl" />
        </div>
        <div className="lg:col-span-1">
          <Skeleton className="h-[400px] w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function CompanyMasterOverviewPage() {
  const { id } = useParams();

  const { data: account, isLoading } = useQuery({
    queryKey: ['account', id],
    queryFn: async () => {
      if (!id) return null;
      const response = await companyMasterService.getCompanyById(id);
      const data = response?.data || response;
      return data?.results?.[0] || (Array.isArray(data) ? data[0] : data) || null;
    },
    enabled: !!id
  });

  if (isLoading) {
    return <AccountOverviewSkeleton />;
  }

  if (Number(account?.cust_supp) === 2) {
    return <CombinedOverviewContent account={account} />;
  }

  if (Number(account?.cust_supp) === 1) {
    return <SupplierOverviewContent account={account} />;
  }

  return <CustomerOverviewContent account={account} />;
}
