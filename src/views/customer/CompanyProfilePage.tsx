import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Home, ShoppingCart, FileText, Calendar, Truck, Ship, Phone, BarChart
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  BarChart as ReBarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { useStore } from '@/store/useStore';
import { NavLink, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';

const navItems = [
  { icon: Home, label: 'GENERAL', color: 'text-blue-500', bgColor: 'bg-blue-50 dark:bg-blue-900/20' },
  { icon: ShoppingCart, label: 'ORDERS', color: 'text-rose-500', bgColor: 'bg-rose-50 dark:bg-rose-900/20' },
  { icon: FileText, label: 'INVOICES', color: 'text-amber-500', bgColor: 'bg-amber-50 dark:bg-amber-900/20' },
  { icon: Calendar, label: 'SCHEDULE', color: 'text-teal-500', bgColor: 'bg-teal-50 dark:bg-teal-900/20' },
  { icon: Truck, label: 'SHIPMENTS', color: 'text-purple-500', bgColor: 'bg-purple-50 dark:bg-purple-900/20' },
  { icon: Ship, label: 'COMPANY COMM.', color: 'text-indigo-500', bgColor: 'bg-indigo-50 dark:bg-indigo-900/20' },
  { icon: Phone, label: 'REPORTS', color: 'text-emerald-500', bgColor: 'bg-emerald-50 dark:bg-emerald-900/20' },
];

// Company lookup (matches companyData in CompanyMasterPage)
const allCompanies = [
  { code: 'L00068', name: 'Techtextil 2019 Jovital' },
  { code: 'L00067', name: 'TECHTEXTIL 2019 - JH: CHILTERN GLOBAL' },
  { code: 'L00066', name: 'CONCORDIA' },
  { code: 'L00065', name: 'BOWI-STYL' },
  { code: 'L00062', name: 'TECHTEXTIL 2019 - JH: Rökona-Textilwerk GmbH' },
  { code: 'L00061', name: 'Knittex bvba' },
  { code: 'L00060', name: 'B N International' },
  { code: 'L00059', name: 'TECHTEXTIL 2019 - JH: LEEDSAFE NZ' },
  { code: 'L00058', name: 'TECHTEXTIL 2019 - JH: Sage Zander Ltd' },
  { code: 'L00057', name: 'ETRATEX Consulting' },
];

export default function CompanyProfilePage() {
  const { primaryColor } = useStore();
  const { code } = useParams<{ code: string }>();
  const company = code ? allCompanies.find(c => c.code === code) : null;
  const companyName = company?.name ?? 'Customer Overviews';
  const companyCode = company?.code ?? null;
  const [activeTab, setActiveTab] = useState('GENERAL');
  const [activeInvoiceTab, setActiveInvoiceTab] = useState('ONE-ONE');
  const [activeShipmentTab, setActiveShipmentTab] = useState('TRADING');
  const [activeReportTab, setActiveReportTab] = useState('PENDING SHIPMENTS');
  const [reportType, setReportType] = useState('');
  const [reportCompany, setReportCompany] = useState('');
  const [reportProduct, setReportProduct] = useState('');
  const [reportFromDate, setReportFromDate] = useState('');
  const [reportToDate, setReportToDate] = useState('');

  const customerSalesData = [
    { name: 'Jan', Gtav2025: 0, Gtav2026: 0 },
    { name: 'Feb', Gtav2025: 0, Gtav2026: 0 },
    { name: 'Mar', Gtav2025: 0, Gtav2026: 0 },
    { name: 'Apr', Gtav2025: 0, Gtav2026: 0 },
  ];

  const productWiseSalesData = [
    { name: 'Yarn', value: 0 },
    { name: 'Fabric', value: 0 },
    { name: 'Finished', value: 0 },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 p-6"
    >
      {/* Breadcrumb */}
      <div className="text-left mb-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/config/company-master">Company Master</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{companyName}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Company Header */}
      <div className="bg-white dark:bg-slate-900 px-6 py-4 rounded-lg border dark:border-slate-800 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
              {companyName}
            </h1>
            {companyCode && (
              <p className="text-xs font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                Code: <span className="font-bold" style={{ color: primaryColor }}>{companyCode}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-6 rounded-lg border dark:border-slate-800 shadow-sm">
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-4 mb-12">
          {navItems.map((item) => (
            <button
              key={item.label}
              onClick={() => setActiveTab(item.label)}
              className={cn(
                "flex flex-col items-center justify-center p-4 rounded transition-all group",
                activeTab === item.label ? "bg-slate-50 dark:bg-slate-800" : "hover:bg-slate-50 dark:hover:bg-slate-800"
              )}
            >
              <div className={cn("p-3 mb-2 rounded transition-all duration-300 group-hover:scale-110 group-hover:brightness-90 group-hover:shadow-lg",
                item.bgColor
              )}>
                <item.icon className={cn("h-6 w-6 transition-colors duration-300",
                  item.color
                )} />
              </div>
              <span className={cn("text-[10px] font-bold transition-colors duration-300",
                activeTab === item.label ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white"
              )}>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="space-y-6">
          {activeTab === 'INVOICES' && (
            <div className="flex gap-2 mb-4 bg-slate-100 dark:bg-slate-800 p-1 rounded-sm w-fit">
              <Button
                variant={activeInvoiceTab === 'ONE-ONE' ? 'default' : 'ghost'}
                onClick={() => setActiveInvoiceTab('ONE-ONE')}
                className="text-xs font-bold rounded-sm h-8"
              >
                Invoice(One-One)
              </Button>
              <Button
                variant={activeInvoiceTab === 'ONE-MANY' ? 'default' : 'ghost'}
                onClick={() => setActiveInvoiceTab('ONE-MANY')}
                className="text-xs font-bold rounded-sm h-8"
              >
                Invoice(One-Many)
              </Button>
            </div>
          )}

          {activeTab === 'SHIPMENTS' && (
            <div className="flex gap-2 mb-4 bg-slate-100 dark:bg-slate-800 p-1 rounded-sm w-fit">
              {['TRADING', 'STORE'].map((tab) => (
                <Button
                  key={tab}
                  variant={activeShipmentTab === tab ? 'default' : 'ghost'}
                  onClick={() => setActiveShipmentTab(tab)}
                  className="text-xs font-bold rounded-sm h-8"
                >
                  Shipment({tab})
                </Button>
              ))}
            </div>
          )}

          <div className="border dark:border-slate-800 rounded-md">
            {activeTab === 'ORDERS' ? (
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800">
                  <TableRow>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Order Code</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Order Date</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Order Type</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Customer PO Num</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Customer PO Date</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Sales Person</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400" colSpan={7}>No data available</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            ) : activeTab === 'INVOICES' ? (
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800">
                  <TableRow>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Code</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Invoice Date</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">{activeInvoiceTab === 'ONE-ONE' ? 'Shipment Code' : 'Customer Name'}</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Sales Person</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Total Value</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400" colSpan={6}>No data available</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            ) : activeTab === 'SCHEDULE' ? (
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800">
                  <TableRow>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Code</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Schedule Date</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Shipment Status</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Order No</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Customer PO Num</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Sales Person</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Total Value</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400" colSpan={8}>No data available</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            ) : activeTab === 'SHIPMENTS' ? (
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800">
                  <TableRow>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Code</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Shipment Date</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Customer PO Num</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Delivery From</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Delivery To</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400" colSpan={6}>No data available</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            ) : activeTab === 'COMPANY COMM.' ? (
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800">
                  <TableRow>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Date Comm</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Type</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Subject</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Conversation</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">File Name</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400" colSpan={5}>No data available</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            ) : activeTab === 'REPORTS' ? (
              <div className="space-y-6 p-4">
                <div className="flex flex-wrap gap-4 items-end mb-4 p-4 border dark:border-slate-800 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Type</label>
                    <Select onValueChange={setReportType}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Select Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="t1">Type 1</SelectItem>
                        <SelectItem value="t2">Type 2</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Company</label>
                    <Select onValueChange={setReportCompany}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Select Company" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="c1">Alpha Corp</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Product</label>
                    <Select onValueChange={setReportProduct}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Select Product" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="p1">Yarn</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">From Date</label>
                    <input type="date" className="h-10 w-[150px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" onChange={(e) => setReportFromDate(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">To Date</label>
                    <input type="date" className="h-10 w-[150px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" onChange={(e) => setReportToDate(e.target.value)} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="border dark:border-slate-800 p-4 rounded-lg">
                    <h3 className="text-sm font-bold dark:text-white mb-4">Customer Sales(€)</h3>
                    <ResponsiveContainer width="100%" height={250}>
                      <ReBarChart data={customerSalesData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" fontSize={12} />
                        <YAxis fontSize={12} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Gtav2025" fill="#3b82f6" />
                        <Bar dataKey="Gtav2026" fill="#ef4444" />
                      </ReBarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="border dark:border-slate-800 p-4 rounded-lg">
                    <h3 className="text-sm font-bold dark:text-white mb-4">Product Wise Sales-Current Year(€)</h3>
                    <ResponsiveContainer width="100%" height={250}>
                      <ReBarChart data={productWiseSalesData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" fontSize={12} />
                        <YAxis fontSize={12} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#22c55e" />
                      </ReBarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="flex gap-2 mb-4 bg-slate-100 dark:bg-slate-800 p-1 rounded-sm w-fit">
                  <Button
                    variant={activeReportTab === 'PENDING SHIPMENTS' ? 'default' : 'ghost'}
                    onClick={() => setActiveReportTab('PENDING SHIPMENTS')}
                    className="text-xs font-bold rounded-sm h-8"
                  >
                    Pending Shipments
                  </Button>
                  <Button
                    variant={activeReportTab === 'PENDING INVOICES' ? 'default' : 'ghost'}
                    onClick={() => setActiveReportTab('PENDING INVOICES')}
                    className="text-xs font-bold rounded-sm h-8"
                  >
                    Pending Invoices
                  </Button>
                </div>

                <Table>
                  <TableHeader className="bg-slate-50 dark:bg-slate-800">
                    <TableRow>
                      <TableHead className="text-[10px] font-bold dark:text-slate-300">Code</TableHead>
                      <TableHead className="text-[10px] font-bold dark:text-slate-300">Schedule Date</TableHead>
                      <TableHead className="text-[10px] font-bold dark:text-slate-300">Shipment Status</TableHead>
                      <TableHead className="text-[10px] font-bold dark:text-slate-300">Order No</TableHead>
                      <TableHead className="text-[10px] font-bold dark:text-slate-300">Customer PO Num</TableHead>
                      <TableHead className="text-[10px] font-bold dark:text-slate-300">Sales Person</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="text-xs text-slate-500 dark:text-slate-400" colSpan={6}>No data available</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-800">
                  <TableRow>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">First Name</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Last Name</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Last Invoice Date</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Last Communication Date</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Last Communication Subject</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Job Title</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Phone</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Fax</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Mobile</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Email</TableHead>
                    <TableHead className="text-[10px] font-bold dark:text-slate-300">Remark</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400" colSpan={11}>No data available</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

