"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
  Activity,
  Clock,
  RefreshCw,
  Info
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { PartialPaymentsDashboard } from "@/components/partial-payments-dashboard"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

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

interface DashboardClientProps {
  initialHealth: BusinessHealth
  userName: string
}

export function DashboardClient({ initialHealth, userName }: DashboardClientProps) {
  const [health, setHealth] = useState<BusinessHealth>(initialHealth)
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d'>('30d')
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date(initialHealth.last_updated))
  const [isRefreshing, setIsRefreshing] = useState(false)

  // Auto-refresh last updated time
  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdated(new Date(health.last_updated))
    }, 10000)
    return () => clearInterval(interval)
  }, [health.last_updated])

  const getTimeAgo = (date: Date) => {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000)
    if (seconds < 60) return 'just now'
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  }

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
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

  const getTrendIcon = (positive: boolean) => {
    return positive ? (
      <TrendingUp className="h-4 w-4 text-emerald-600" />
    ) : (
      <TrendingDown className="h-4 w-4 text-red-600" />
    )
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    // Simulate refresh - in production, fetch new data
    setTimeout(() => {
      setIsRefreshing(false)
      setLastUpdated(new Date())
    }, 1000)
  }

  return (
    <div className="space-y-6">
      {/* Page Header with Personalization */}
      <div className="page-header">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="page-title flex items-center gap-2">
              {getGreeting()}, {userName.split(' ')[0] || userName.split('@')[0]} 👋
            </h1>
            <p className="page-description">Real-time insights into stock and financial performance</p>
          </div>
          <div className="flex items-center gap-4">
            {/* Date Range Selector */}
            <div className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 p-1">
              {(['today', '7d', '30d'] as const).map((range) => (
                <button
                  key={range}
                  onClick={() => setDateRange(range)}
                  className={cn(
                    "px-4 py-2 text-sm font-medium rounded-md transition-all",
                    dateRange === range
                      ? "bg-cyan-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  )}
                >
                  {range === 'today' ? 'Today' : range === '7d' ? 'Last 7 days' : 'Last 30 days'}
                </button>
              ))}
            </div>
            {/* Last Updated with Animation */}
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Clock className="h-3 w-3" />
              <span className="font-medium">Updated {getTimeAgo(lastUpdated)}</span>
              <button
                onClick={handleRefresh}
                className={cn(
                  "p-1 rounded hover:bg-slate-100 transition-all",
                  isRefreshing && "animate-spin"
                )}
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Health Overview Cards - Clickable with Hover Effects */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Stock Health */}
        <Link href="/dashboard/products">
          <Card className="indicator-card indicator-card-info group cursor-pointer transition-all hover:shadow-lg hover:-translate-y-1">
            <CardHeader className="pb-5">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <Package className="h-5 w-5 text-blue-600 group-hover:scale-110 transition-transform" />
                  Stock Health
                </CardTitle>
                <Badge className={getHealthColor(health.stock_health.health_score)}>
                  {health.stock_health.health_score.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-8">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="group/metric">
                        <p className="metric-label flex items-center gap-1">
                          Total Products
                          <Info className="h-3 w-3 text-slate-400" />
                        </p>
                        <p className="metric-value text-4xl">{health.stock_health.total_products}</p>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-xs">Total number of products in inventory</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="group/metric">
                        <p className="metric-label flex items-center gap-1">
                          Inventory Value
                          <Info className="h-3 w-3 text-slate-400" />
                        </p>
                        <p className="metric-value text-4xl">{formatINRCompact(health.stock_health.total_inventory_value)}</p>
                        <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-semibold">
                          {getTrendIcon(true)}
                          <span>+8.2%</span>
                        </div>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-xs">Total stock × cost price</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-100">
                <div className="text-center">
                  <p className="text-sm font-semibold text-slate-600">Out of Stock</p>
                  <p className="text-xl font-bold text-red-600">{health.stock_health.out_of_stock_count}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold text-slate-600">Low Stock</p>
                  <p className="text-xl font-bold text-amber-600">{health.stock_health.low_stock_count}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold text-slate-600">Overstocked</p>
                  <p className="text-xl font-bold text-blue-600">{health.stock_health.overstocked_count}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>

        {/* Finance Health */}
        <Link href="/dashboard/transactions">
          <Card className="indicator-card indicator-card-positive group cursor-pointer transition-all hover:shadow-lg hover:-translate-y-1">
            <CardHeader className="pb-5">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-emerald-600 group-hover:scale-110 transition-transform" />
                  Finance Health ({dateRange === 'today' ? 'Today' : dateRange === '7d' ? '7 Days' : '30 Days'})
                </CardTitle>
                <Badge className={getHealthColor(health.finance_health.health_score)}>
                  {health.finance_health.health_score.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-8">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div>
                        <p className="metric-label flex items-center gap-1">
                          <TrendingUp className="h-3 w-3 text-emerald-600" /> Revenue
                        </p>
                        <p className="metric-value text-emerald-600 text-4xl">{formatINRCompact(health.finance_health.monthly_revenue)}</p>
                        <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-semibold">
                          {getTrendIcon(true)}
                          <span>+12.5%</span>
                        </div>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-xs">Total revenue for selected period</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div>
                        <p className="metric-label flex items-center gap-1">
                          <TrendingDown className="h-3 w-3 text-red-600" /> Expenses
                        </p>
                        <p className="metric-value text-red-600 text-4xl">{formatINRCompact(health.finance_health.monthly_expenses)}</p>
                        <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-semibold">
                          {getTrendIcon(false)}
                          <span>−5.3%</span>
                        </div>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-xs">Total expenses for selected period</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div className="pt-6 border-t border-slate-100">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-semibold text-slate-600 flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Net Profit
                  </p>
                  <div className="text-right">
                    <p className={cn("text-3xl font-bold", health.finance_health.monthly_profit >= 0 ? "text-emerald-600" : "text-red-600")}>
                      {formatINR(health.finance_health.monthly_profit)}
                    </p>
                    <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-semibold justify-end">
                      {getTrendIcon(true)}
                      <span>+18.2%</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-600">Profit Margin</p>
                  <p className={cn("text-2xl font-bold", health.finance_health.profit_margin >= 10 ? "text-emerald-600" : "text-amber-600")}>
                    {health.finance_health.profit_margin.toFixed(1)}%
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Key Metrics Grid - Clickable */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Link href="/dashboard/bills">
          <Card className="metric-card group cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5">
            <p className="metric-label">Pending Bills</p>
            <p className="metric-value text-amber-600 text-3xl">{formatINRCompact(health.finance_health.pending_bills)}</p>
            <p className="metric-sublabel">To be collected</p>
            <div className="mt-2 text-xs font-medium text-amber-600 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
              View details <ArrowRight className="h-3 w-3" />
            </div>
          </Card>
        </Link>

        <Link href="/dashboard/manage-stock">
          <Card className="metric-card group cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5">
            <p className="metric-label">Unbilled Stock</p>
            <p className="metric-value text-blue-600 text-3xl">{formatINRCompact(health.finance_health.unbilled_stock_value)}</p>
            <p className="metric-sublabel">Ready to bill</p>
            <div className="mt-2 text-xs font-medium text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
              View details <ArrowRight className="h-3 w-3" />
            </div>
          </Card>
        </Link>

        <Link href="/dashboard/products?filter=alerts">
          <Card className="metric-card group cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5">
            <p className="metric-label">Stock Alerts</p>
            <p className="metric-value text-red-600 text-3xl">
              {health.stock_health.out_of_stock_count + health.stock_health.low_stock_count}
            </p>
            <p className="metric-sublabel">Requires attention</p>
            <div className="mt-2 text-xs font-medium text-red-600 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
              View details <ArrowRight className="h-3 w-3" />
            </div>
          </Card>
        </Link>

        <Card className="metric-card">
          <p className="metric-label">Health Score</p>
          <div className="flex items-center gap-2 mt-1">
            {(() => {
              const Icon = getHealthIcon(health.stock_health.health_score === 'critical' || health.finance_health.health_score === 'critical' ? 'critical' : health.stock_health.health_score === 'warning' || health.finance_health.health_score === 'warning' ? 'warning' : 'healthy')
              return <Icon className="h-6 w-6" />
            })()}
            <span className="text-2xl font-semibold capitalize">
              {health.stock_health.health_score === 'critical' || health.finance_health.health_score === 'critical' ? 'Critical' : health.stock_health.health_score === 'warning' || health.finance_health.health_score === 'warning' ? 'Warning' : 'Healthy'}
            </span>
          </div>
          <p className="metric-sublabel">Overall status</p>
        </Card>
      </div>

      {/* Action Recommendations */}
      {health.recommendations && health.recommendations.length > 0 && (
        <Card>
          <CardHeader className="pb-6">
            <CardTitle className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <Activity className="h-5 w-5 text-blue-600" />
              Recommended Actions
            </CardTitle>
            <CardDescription className="text-base text-slate-600">
              Data-driven recommendations to improve business performance
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {health.recommendations.map((rec, index) => (
                <div 
                  key={index}
                  className={cn(
                    "rounded-lg border p-6 transition-all hover:shadow-md",
                    rec.type === 'critical' ? "indicator-card-negative border-red-200" :
                    rec.type === 'warning' ? "indicator-card-warning border-amber-200" :
                    "indicator-card-info border-blue-200"
                  )}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="outline" className="badge-neutral text-xs font-bold">
                          {rec.category.toUpperCase()}
                        </Badge>
                        <Badge className={cn(
                          "text-xs font-bold",
                          rec.type === 'critical' ? "badge-error" :
                          rec.type === 'warning' ? "badge-warning" : "badge-info"
                        )}>
                          {rec.type.toUpperCase()}
                        </Badge>
                      </div>
                      <h4 className="font-bold text-slate-900 text-lg mb-1">{rec.title}</h4>
                      <p className="text-sm text-slate-600 mb-2">{rec.message}</p>
                      <p className="text-sm font-medium text-slate-700">{rec.action}</p>
                    </div>
                    <Link href={rec.link}>
                      <Button variant="outline" size="sm" className="flex items-center gap-1 text-slate-600 hover:text-slate-900 transition-all hover:scale-105">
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

      {/* Quick Links - Improved with hover effects */}
      <Card>
        <CardHeader className="pb-6">
          <CardTitle className="text-base font-medium text-slate-800">Quick Access</CardTitle>
          <CardDescription className="text-sm">Navigate to specific modules for data entry and operations</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <Link href="/dashboard/products" className="flex flex-col items-center gap-3 rounded-lg border border-slate-200 p-6 transition-all hover:border-cyan-300 hover:bg-cyan-50/50 hover:shadow-md hover:-translate-y-1 group">
              <Package className="h-6 w-6 text-blue-600 group-hover:scale-110 transition-transform" />
              <span className="text-sm font-medium text-slate-700">Products</span>
            </Link>
            <Link href="/dashboard/manage-stock" className="flex flex-col items-center gap-3 rounded-lg border border-slate-200 p-6 transition-all hover:border-amber-300 hover:bg-amber-50/50 hover:shadow-md hover:-translate-y-1 group">
              <ShoppingCart className="h-6 w-6 text-amber-600 group-hover:scale-110 transition-transform" />
              <span className="text-sm font-medium text-slate-700">Manage Stock</span>
            </Link>
            <Link href="/dashboard/bills" className="flex flex-col items-center gap-3 rounded-lg border border-slate-200 p-6 transition-all hover:border-emerald-300 hover:bg-emerald-50/50 hover:shadow-md hover:-translate-y-1 group">
              <TrendingUp className="h-6 w-6 text-emerald-600 group-hover:scale-110 transition-transform" />
              <span className="text-sm font-medium text-slate-700">Bills</span>
            </Link>
            <Link href="/dashboard/store-expenses" className="flex flex-col items-center gap-3 rounded-lg border border-slate-200 p-6 transition-all hover:border-red-300 hover:bg-red-50/50 hover:shadow-md hover:-translate-y-1 group">
              <TrendingDown className="h-6 w-6 text-red-600 group-hover:scale-110 transition-transform" />
              <span className="text-sm font-medium text-slate-700">Store Expenses</span>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Business Insights */}
      <div className="grid gap-6 md:grid-cols-3">
        <Link href="/dashboard/products">
          <Card className="bg-linear-to-br from-blue-50 to-blue-100/50 border-blue-200 cursor-pointer transition-all hover:shadow-lg hover:-translate-y-1 group">
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-semibold text-blue-900 flex items-center gap-2">
                <Package className="h-4 w-4 group-hover:scale-110 transition-transform" />
                Stock Insights
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-700">Stock Turnover</span>
                <span className="text-sm font-bold text-blue-900">
                  {health.stock_health.total_inventory_value > 0 
                    ? ((health.finance_health.monthly_revenue / health.stock_health.total_inventory_value) * 100).toFixed(1) 
                    : '0.0'}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-700">Stock Coverage</span>
                <span className="text-sm font-bold text-blue-900">
                  {health.stock_health.total_products - health.stock_health.out_of_stock_count} / {health.stock_health.total_products}
                </span>
              </div>
              <div className="pt-2 border-t border-blue-200">
                <span className="text-xs font-medium text-blue-600 group-hover:text-blue-800 flex items-center gap-1">
                  View Details <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/transactions">
          <Card className="bg-linear-to-br from-emerald-50 to-emerald-100/50 border-emerald-200 cursor-pointer transition-all hover:shadow-lg hover:-translate-y-1 group">
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-semibold text-emerald-900 flex items-center gap-2">
                <DollarSign className="h-4 w-4 group-hover:scale-110 transition-transform" />
                Financial Insights
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-emerald-700">Cash Flow</span>
                <span className={cn(
                  "text-sm font-bold",
                  (health.finance_health.monthly_revenue - health.finance_health.monthly_expenses) >= 0 
                    ? "text-emerald-900" 
                    : "text-red-600"
                )}>
                  {formatINRCompact(health.finance_health.monthly_revenue - health.finance_health.monthly_expenses)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-emerald-700">Revenue Growth</span>
                <span className="text-sm font-bold text-emerald-900">
                  {health.finance_health.monthly_revenue > 0 ? '+' : ''}
                  {formatINRCompact(health.finance_health.monthly_revenue)}
                </span>
              </div>
              <div className="pt-2 border-t border-emerald-200">
                <span className="text-xs font-medium text-emerald-600 group-hover:text-emerald-800 flex items-center gap-1">
                  View Details <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/due-stock">
          <Card className="bg-linear-to-br from-amber-50 to-amber-100/50 border-amber-200 cursor-pointer transition-all hover:shadow-lg hover:-translate-y-1 group">
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-semibold text-amber-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 group-hover:scale-110 transition-transform" />
                Action Required
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-amber-700">Pending Collections</span>
                <span className="text-sm font-bold text-amber-900">
                  {formatINRCompact(health.finance_health.pending_bills)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-amber-700">Critical Alerts</span>
                <span className="text-sm font-bold text-amber-900">
                  {health.stock_health.out_of_stock_count + health.stock_health.low_stock_count}
                </span>
              </div>
              <div className="pt-2 border-t border-amber-200">
                <span className="text-xs font-medium text-amber-600 group-hover:text-amber-800 flex items-center gap-1">
                  View Details <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Advance & Partial Payments Dashboard - At the end */}
      <PartialPaymentsDashboard />
    </div>
  )
}
