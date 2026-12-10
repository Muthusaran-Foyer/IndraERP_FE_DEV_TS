const fs = require('fs');

const filePath = 'd:/Ponkumar/Indra/indra_fe/src/views/marketing/AccountOverview.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add useParams import
content = content.replace(
    "import { useNavigate, NavLink } from 'react-router-dom';",
    "import { useNavigate, NavLink, useParams } from 'react-router-dom';"
);

// 2. Rename existing AccountOverview
content = content.replace(
    "export default function AccountOverview() {",
    "function CustomerOverviewContent({ account }: { account: any }) {"
);

// 3. Create the new AccountOverview wrapper and SupplierOverviewContent
const newCode = `

function SupplierOverviewContent({ account }: { account: any }) {
  const { primaryColor } = useStore();
  const navigate = useNavigate();

  return (
    <div className="flex-1 space-y-4 p-2 bg-slate-50/50 dark:bg-slate-950/50 w-full overflow-x-hidden min-h-screen">
      {/* Breadcrumbs */}
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Suppliers</BreadcrumbPage>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Supplier Overview</BreadcrumbPage>
            </BreadcrumbItem>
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
        <div className="flex items-center gap-3">
          <Button variant="outline" className="h-9 px-4 gap-2 border-slate-200">
            <Edit className="h-4 w-4" /> Edit Supplier
          </Button>
          <Button variant="outline" className="h-9 px-4 gap-2 border-slate-200">
            More Actions
          </Button>
        </div>
      </div>

      {/* Supplier Header Card */}
      <div className="bg-white border dark:bg-slate-900 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-6">

          <div className="flex items-start gap-5 lg:w-[35%]">
            {/* Logo */}
            <div className="w-20 h-20 shrink-0 rounded-lg bg-white border flex flex-col items-center justify-center p-2 shadow-sm text-red-600">
              <Building className="h-8 w-8 mb-1" />
              <div className="text-center font-bold text-xs leading-tight">Shree<br/>FABRICS</div>
            </div>

            {/* Main Info */}
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-slate-800">Shree Fabrics Pvt. Ltd.</h1>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold rounded">Active</span>
              </div>
              <p className="text-xs text-slate-500 font-medium pb-2">Textile Fabric Supplier</p>

              <div className="space-y-1.5 text-xs text-slate-600 font-medium">
                <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" /> Coimbatore, Tamil Nadu, India</div>
                <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" /> +91 422 234 5678</div>
                <div className="flex items-center gap-2 text-blue-600"><Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" /> info@shreefabrics.com</div>
                <div className="flex items-center gap-2 text-blue-600"><Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" /> www.shreefabrics.com</div>
              </div>
            </div>
          </div>

          <div className="hidden lg:block w-px bg-slate-200 my-2"></div>

          <div className="flex-1 flex gap-6 text-xs">
            <div className="space-y-4">
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Supplier Code</span><span className="font-medium">: SUP-IND-004</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Supplier Type</span><span className="font-medium">: Fabric Supplier</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">GST No</span><span className="font-medium">: 33AACCS1234L1ZQ</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">PAN No</span><span className="font-medium">: AACCS1234L</span></div>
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
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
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
          <div className="flex justify-between items-end">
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

        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Clock className="h-4 w-4 text-indigo-500 p-0.5 border border-indigo-200 bg-indigo-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Last Order Date</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">28 Jun 2026</h3>
              <span className="text-[10px] text-slate-500 font-medium">PO No: PO/26/0784</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Left Main Content - 3 columns */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          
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
                        <TableCell className="text-[11px] py-2 text-center"><StatusBadge status={row.status} /></TableCell>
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
                        <TableCell className="text-[11px] py-2 text-center"><StatusBadge status={row.status} /></TableCell>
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
                        <TableCell className="text-[11px] py-2 text-center"><StatusBadge status={row.status} /></TableCell>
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
                          <Cell key={\`cell-\${index}\`} fill={entry.color} />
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
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#64748b' }} tickFormatter={(val) => \`\${val}L\`} />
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
                      <span className={\`text-[9px] px-1.5 py-0.5 rounded font-medium \${task.color}\`}>{task.priority}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>

        {/* Right Sidebar - Timeline */}
        <div className="bg-white border rounded-xl shadow-sm p-4 flex flex-col h-[calc(100vh-250px)]">
          <div className="flex items-center justify-between mb-4 pb-2 border-b shrink-0">
            <h3 className="text-[13px] font-bold text-slate-800">Communication Timeline</h3>
            <span className="text-[11px] font-semibold text-blue-600 cursor-pointer">View All</span>
          </div>
          <div className="relative pl-3 border-l border-slate-200 space-y-6 flex-1 overflow-y-auto pr-1">
            {[
              { type: 'Phone Call', title: 'Discussed new fabric quality & rate revision.', by: 'NR Patnaik', time: 'Today, 11:15 AM', icon: PhoneCall },
              { type: 'Email Sent', title: 'Sent PO PO/26/0784 for approval.', by: 'NR Patnaik', time: 'Yesterday, 04:20 PM', icon: Mail },
              { type: 'WhatsApp', title: 'Shared fabric color chart for approval.', by: 'Shree Fabrics Team', time: '01 Jul 2026, 10:30 AM', icon: MessageCircle },
              { type: 'Email Received', title: 'Proforma Invoice received.', by: 'ramesh@shreefabrics.com', time: '30 Jun 2026, 03:40 PM', icon: Mail },
              { type: 'Phone Call', title: 'Follow up on pending shipment.', by: 'NR Patnaik', time: '29 Jun 2026, 12:05 PM', icon: PhoneCall },
              { type: 'Meeting', title: 'Monthly review meeting.', by: 'Shree Fabrics Team', time: '27 Jun 2026, 03:00 PM', icon: CalendarDays },
            ].map((event, i) => {
              const Icon = event.icon;
              return (
                <div key={i} className="relative">
                  <div className="absolute -left-[20px] top-0.5 bg-white p-0.5 rounded-full border border-slate-200">
                    <Icon className="h-3 w-3 text-blue-500" />
                  </div>
                  <div className="ml-2">
                    <div className="flex justify-between items-start mb-0.5">
                      <span className="text-[11px] font-bold text-slate-800">{event.type}</span>
                      <span className="text-[9px] text-slate-500 whitespace-nowrap">{event.time}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-tight mb-1">{event.title}</p>
                    <span className="text-[9px] text-slate-400 font-medium">By: {event.by}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AccountOverview() {
  const { id } = useParams();
  const { accounts } = useStore();
  const account = accounts.find(a => a.id === Number(id));

  // If no account is found, maybe show a loading or not found state.
  // For now, if we don't have an account but want to see the UI, we can default to Customer for safety
  if (account?.cust_supp === '2') {
    return <SupplierOverviewContent account={account} />;
  }
  
  return <CustomerOverviewContent account={account} />;
}
`;

content += newCode;
fs.writeFileSync(filePath, content);
console.log('Done replacing and appending to AccountOverview.tsx');
