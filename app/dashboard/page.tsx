import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatINR, formatINRCompact } from "@/lib/currency"
import { 
  Package, 
  TrendingUp, 
  TrendingDown, 
  AlertCircle, 
  CheckCircle2, 
  DollarSign,
  ShoppingCart,
  AlertTriangle,
  ArrowRight,
  Activity
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"

export const revalidate = 60 // Revalidate every 60 seconds

interface BusinessHealth {
  stock_health: {
    total_products: number
    low_stock_count: number
    out_of_stock_count: number
    overstocked_count: number
    total_inventory_value: number
    health_score: 'healthy' | 'warning' | 'critical'
  }
  finance_health: {
    monthly_revenue: number
    monthly_expenses: number
    monthly_profit: number
    profit_margin: number
    pending_bills: number
    unbilled_stock_value: number
    health_score: 'healthy' | 'warning' | 'critical'
  }
  recommendations: Array<{
    type: 'critical' | 'warning' | 'info'
    category: 'stock' | 'finance' | 'operations'
    title: string
    message: string
    action: string
    link: string
  }>
  last_updated: string
}

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Fetch business health data
  const { data: healthData, error } = await supabase.rpc('get_business_health_dashboard')
  const health: BusinessHealth = healthData || {
    stock_health: { total_products: 0, low_stock_count: 0, out_of_stock_count: 0, overstocked_count: 0, total_inventory_value: 0, health_score: 'healthy' },
    finance_health: { monthly_revenue: 0, monthly_expenses: 0, monthly_profit: 0, profit_margin: 0, pending_bills: 0, unbilled_stock_value: 0, health_score: 'healthy' },
    recommendations: [],
    last_updated: new Date().toISOString()
  }

  const getHealthColor = (score: string) => {
    switch (score) {
      case 'critical': return 'text-red-600 bg-red-50'
      case 'warning': return 'text-orange-600 bg-orange-50'
      case 'healthy': return 'text-green-600 bg-green-50'
      default: return 'text-slate-600 bg-slate-50'
    }
  }

  const getHealthIcon = (score: string) => {
    switch (score) {
      case 'critical': return AlertCircle
      case 'warning': return AlertTriangle
      case 'healthy': return CheckCircle2
      default: return Activity
    }
  }

  const getRecommendationColor = (type: string) => {
    switch (type) {
      case 'critical': return 'border-red-200 bg-red-50'
      case 'warning': return 'border-orange-200 bg-orange-50'
      case 'info': return 'border-blue-200 bg-blue-50'
      default: return 'border-slate-200 bg-slate-50'
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Business Health Dashboard</h1>
          <p className="text-slate-600 mt-1">Real-time insights into stock and financial performance</p>
        </div>
        <div className="text-xs text-slate-500">
          Last updated: {new Date(health.last_updated).toLocaleTimeString('en-IN')}
        </div>
      </div>

      {/* Health Overview Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Stock Health */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5 text-blue-600" />
                Stock Health
              </CardTitle>
              <Badge className={getHealthColor(health.stock_health.health_score)}>
                {health.stock_health.health_score.toUpperCase()}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600">Total Products</p>
                <p className="text-2xl font-bold text-slate-900">{health.stock_health.total_products}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Inventory Value</p>
                <p className="text-2xl font-bold text-slate-900">{formatINRCompact(health.stock_health.total_inventory_value)}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t">
              <div className="text-center">
                <p className="text-xs text-slate-500">Out of Stock</p>
                <p className="text-lg font-semibold text-red-600">{health.stock_health.out_of_stock_count}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-slate-500">Low Stock</p>
                <p className="text-lg font-semibold text-orange-600">{health.stock_health.low_stock_count}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-slate-500">Overstocked</p>
                <p className="text-lg font-semibold text-blue-600">{health.stock_health.overstocked_count}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Finance Health */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-green-600" />
                Finance Health (30 Days)
              </CardTitle>
              <Badge className={getHealthColor(health.finance_health.health_score)}>
                {health.finance_health.health_score.toUpperCase()}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600 flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" /> Revenue
                </p>
                <p className="text-2xl font-bold text-green-600">{formatINRCompact(health.finance_health.monthly_revenue)}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600 flex items-center gap-1">
                  <TrendingDown className="h-3 w-3" /> Expenses
                </p>
                <p className="text-2xl font-bold text-red-600">{formatINRCompact(health.finance_health.monthly_expenses)}</p>
              </div>
            </div>
            <div className="pt-2 border-t">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-slate-600">Net Profit</p>
                <p className={cn("text-xl font-bold", health.finance_health.monthly_profit >= 0 ? "text-green-600" : "text-red-600")}>
                  {formatINR(health.finance_health.monthly_profit)}
                </p>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-600">Profit Margin</p>
                <p className={cn("text-lg font-semibold", health.finance_health.profit_margin >= 10 ? "text-green-600" : "text-orange-600")}>
                  {health.finance_health.profit_margin.toFixed(1)}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Pending Bills</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{formatINRCompact(health.finance_health.pending_bills)}</div>
            <p className="text-xs text-slate-500 mt-1">To be collected</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Unbilled Stock</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{formatINRCompact(health.finance_health.unbilled_stock_value)}</div>
            <p className="text-xs text-slate-500 mt-1">Ready to bill</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Stock Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {health.stock_health.out_of_stock_count + health.stock_health.low_stock_count}
            </div>
            <p className="text-xs text-slate-500 mt-1">Requires attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Health Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              {(() => {
                const Icon = getHealthIcon(health.stock_health.health_score === 'critical' || health.finance_health.health_score === 'critical' ? 'critical' : health.stock_health.health_score === 'warning' || health.finance_health.health_score === 'warning' ? 'warning' : 'healthy')
                return <Icon className="h-6 w-6" />
              })()}
              <div className="text-2xl font-bold capitalize">
                {health.stock_health.health_score === 'critical' || health.finance_health.health_score === 'critical' ? 'Critical' : health.stock_health.health_score === 'warning' || health.finance_health.health_score === 'warning' ? 'Warning' : 'Healthy'}
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-1">Overall status</p>
          </CardContent>
        </Card>
      </div>

      {/* Action Recommendations */}
      {health.recommendations && health.recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-blue-600" />
              Recommended Actions
            </CardTitle>
            <CardDescription>
              Data-driven recommendations to improve business performance (Read-only dashboard - use specific modules for actions)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {health.recommendations.map((rec, index) => (
                <div 
                  key={index}
                  className={cn("rounded-lg border-2 p-4", getRecommendationColor(rec.type))}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-xs">
                          {rec.category.toUpperCase()}
                        </Badge>
                        <Badge variant={rec.type === 'critical' ? 'destructive' : 'default'} className="text-xs">
                          {rec.type.toUpperCase()}
                        </Badge>
                      </div>
                      <h4 className="font-semibold text-slate-900 mb-1">{rec.title}</h4>
                      <p className="text-sm text-slate-700 mb-2">{rec.message}</p>
                      <p className="text-sm font-medium text-slate-800">→ {rec.action}</p>
                    </div>
                    <Link href={rec.link}>
                      <Button variant="outline" size="sm" className="flex items-center gap-1">
                        View
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Links */}
      <Card>
        <CardHeader>
          <CardTitle>Module Access</CardTitle>
          <CardDescription>Navigate to specific modules for data entry and operations</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <Link href="/dashboard/products" className="flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors hover:bg-slate-50">
              <Package className="h-6 w-6 text-blue-600" />
              <span className="text-sm font-medium">Products</span>
            </Link>
            <Link href="/dashboard/unbilled-stock" className="flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors hover:bg-slate-50">
              <ShoppingCart className="h-6 w-6 text-purple-600" />
              <span className="text-sm font-medium">Unbilled Stock</span>
            </Link>
            <Link href="/dashboard/bills" className="flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors hover:bg-slate-50">
              <TrendingUp className="h-6 w-6 text-green-600" />
              <span className="text-sm font-medium">Bills</span>
            </Link>
            <Link href="/dashboard/store-expenses" className="flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors hover:bg-slate-50">
              <TrendingDown className="h-6 w-6 text-red-600" />
              <span className="text-sm font-medium">Store Expenses</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function Button({ children, variant = "default", size = "default", className = "", ...props }: any) {
  return (
    <button 
      className={cn(
        "inline-flex items-center justify-center rounded-md font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
        variant === "outline" ? "border border-slate-300 bg-white hover:bg-slate-50" : "bg-blue-600 text-white hover:bg-blue-700",
        size === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2",
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
