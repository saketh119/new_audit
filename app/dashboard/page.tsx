import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Package, Users, Warehouse, FileText, TrendingUp, AlertCircle } from "lucide-react"

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Fetch dashboard stats
  const [productsResult, unbilledResult, staffUsageResult, warehouseDueResult] = await Promise.all([
    supabase.from("products").select("*", { count: "exact", head: true }),
    supabase.from("unbilled_stock").select("*", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("staff_usage").select("*", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("warehouse_due").select("*", { count: "exact", head: true }).eq("status", "pending"),
  ])

  const stats = [
    {
      title: "Total Products",
      value: productsResult.count || 0,
      icon: Package,
      description: "Active products in inventory",
      color: "bg-blue-500",
    },
    {
      title: "Unbilled Stock",
      value: unbilledResult.count || 0,
      icon: FileText,
      description: "Pending billing items",
      color: "bg-orange-500",
    },
    {
      title: "Staff Usage Requests",
      value: staffUsageResult.count || 0,
      icon: Users,
      description: "Awaiting approval",
      color: "bg-purple-500",
    },
    {
      title: "Warehouse Due",
      value: warehouseDueResult.count || 0,
      icon: Warehouse,
      description: "Expected deliveries",
      color: "bg-green-500",
    },
  ]

  const { data: allProducts } = await supabase.from("products").select("*")

  const lowStockProducts = allProducts?.filter((p) => p.current_stock <= p.min_stock_level).slice(0, 5) || []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-600 mt-1">Welcome back! Here's your stock overview.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">{stat.title}</CardTitle>
                <div className={cn("rounded-lg p-2", stat.color)}>
                  <Icon className="h-4 w-4 text-white" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-slate-900">{stat.value}</div>
                <p className="text-xs text-slate-600 mt-1">{stat.description}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Low Stock Alert */}
      {lowStockProducts && lowStockProducts.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-600" />
              <CardTitle>Low Stock Alert</CardTitle>
            </div>
            <CardDescription>Products running low on stock</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {lowStockProducts.map((product) => (
                <div key={product.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="font-medium text-slate-900">{product.name}</p>
                    <p className="text-sm text-slate-600">
                      Category: {product.category || "N/A"} • Unit: {product.unit}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-orange-600">
                      {product.current_stock} {product.unit}
                    </p>
                    <p className="text-xs text-slate-600">Min: {product.min_stock_level}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common tasks and operations</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <a
              href="/dashboard/unbilled-stock"
              className="flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors hover:bg-slate-50"
            >
              <Package className="h-6 w-6 text-blue-600" />
              <span className="text-sm font-medium">Add Unbilled Stock</span>
            </a>
            <a
              href="/dashboard/staff-usage"
              className="flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors hover:bg-slate-50"
            >
              <Users className="h-6 w-6 text-purple-600" />
              <span className="text-sm font-medium">Staff Usage Request</span>
            </a>
            <a
              href="/dashboard/bills"
              className="flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors hover:bg-slate-50"
            >
              <FileText className="h-6 w-6 text-green-600" />
              <span className="text-sm font-medium">Create Bill</span>
            </a>
            <a
              href="/dashboard/products"
              className="flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors hover:bg-slate-50"
            >
              <TrendingUp className="h-6 w-6 text-orange-600" />
              <span className="text-sm font-medium">Manage Products</span>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ")
}
