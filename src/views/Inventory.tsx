import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Plus, 
  Search, 
  Filter, 
  MoreHorizontal,
  ArrowUpDown,
  Download
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';

const inventoryItems = [
  { id: 'SKU-001', name: 'Industrial Lathe', category: 'Machinery', stock: 12, price: '$4,200', status: 'In Stock' },
  { id: 'SKU-002', name: 'CNC Milling Machine', category: 'Machinery', stock: 5, price: '$12,500', status: 'Low Stock' },
  { id: 'SKU-003', name: 'Hydraulic Press', category: 'Hydraulics', stock: 0, price: '$2,800', status: 'Out of Stock' },
  { id: 'SKU-004', name: 'Arc Welder Proto', category: 'Welding', stock: 25, price: '$850', status: 'In Stock' },
  { id: 'SKU-005', name: 'Pressure Gauge v4', category: 'Sensors', stock: 142, price: '$45', status: 'In Stock' },
  { id: 'SKU-006', name: 'Safety Helmet G2', category: 'Safety', stock: 89, price: '$32', status: 'In Stock' },
  { id: 'SKU-007', name: 'Glove Set (XL)', category: 'Safety', stock: 4, price: '$15', status: 'Low Stock' },
];

export default function Inventory() {
  const [searchQuery, setSearchQuery] = useState('');
  const { primaryColor } = useStore();

  const filteredItems = (inventoryItems || []).filter(item => 
    (item.name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) || 
    (item.id?.toLowerCase() || '').includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/" />}>Indra</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Inventory</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">Inventory Management</h1>
          <Button className="gap-2" style={{ backgroundColor: primaryColor }}>
            <Plus className="h-4 w-4" /> Add Item
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Products & Assets</CardTitle>
          <CardDescription>Manage your stock levels and product categories</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by SKU or Name..."
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Button variant="outline" className="gap-2">
              <Filter className="h-4 w-4" /> Filter
            </Button>
            <Button variant="outline" className="gap-2">
              <Download className="h-4 w-4" /> Export
            </Button>
          </div>

          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">SKU <ArrowUpDown className="inline ml-1 h-3 w-3" /></th>
                  <th className="px-4 py-3 text-left font-medium">Name</th>
                  <th className="px-4 py-3 text-left font-medium">Category</th>
                  <th className="px-4 py-3 text-left font-medium text-right">Stock</th>
                  <th className="px-4 py-3 text-left font-medium text-right">Price</th>
                  <th className="px-4 py-3 text-left font-medium text-center">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs">{item.id}</td>
                    <td className="px-4 py-3 font-medium">{item.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{item.category}</td>
                    <td className="px-4 py-3 text-right">{item.stock}</td>
                    <td className="px-4 py-3 text-right">{item.price}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                        item.status === 'In Stock' && "bg-green-100 text-green-700",
                        item.status === 'Low Stock' && "bg-orange-100 text-orange-700",
                        item.status === 'Out of Stock' && "bg-red-100 text-red-700",
                      )}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          }
                        />
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>View Details</DropdownMenuItem>
                          <DropdownMenuItem>Edit Item</DropdownMenuItem>
                          <DropdownMenuItem>Adjust Stock</DropdownMenuItem>
                          <DropdownMenuItem className="text-red-600">Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                      No items found matching your search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
