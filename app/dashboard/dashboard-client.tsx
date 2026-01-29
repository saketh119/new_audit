"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatINR, formatINRCompact } from "@/lib/currency"
import {
  Package,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle2,
  ShoppingCart,
  AlertTriangle,
  ArrowRight,
  Activity,
  Clock,
  RefreshCw,
  Eye,
  Wallet,
  Truck,
  BarChart3
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { PartialPaymentsDashboard } from "@/components/partial-payments-dashboard"
import { AdvanceCashDetailsDialog } from "@/components/advance-cash-details-dialog"
import { DashboardCharts } from "@/components/dashboard-charts"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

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
  advanceCashTotal: number
}

export function DashboardClient({ initialHealth, userName, advanceCashTotal }: DashboardClientProps) {
  const [health, setHealth] = useState<BusinessHealth>(initialHealth)
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | '90d' | 'all'>('30d')
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date(initialHealth.last_updated))
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [showAdvanceDialog, setShowAdvanceDialog] = useState(false)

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
      {/* Page Header - Simplified */}
      <div className="page-header">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="page-title flex items-center gap-2">
              {getGreeting()}, {userName.split(' ')[0] || userName.split('@')[0]} 👋
            </h1>
            <p className="page-description">Your business at a glance</p>
          </div>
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

      {/* Main Stats - Simplified & Focused */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {/* Product Catalog */}
        <Link href="/dashboard/products">
          <Card className="group cursor-pointer transition-all hover:shadow-lg hover:-translate-y-1 border-l-4 border-l-blue-500">
            <CardContent className="pt-6">
              <div className="flex items-start justify-between mb-4">
                <Package className="h-8 w-8 text-blue-600 group-hover:scale-110 transition-transform" />
              </div>
              <p className="text-sm font-medium text-slate-600 mb-1">Product Catalog</p>
              <p className="text-3xl font-bold text-slate-900 mb-2">{health.stock_health.total_products}</p>
              <p className="text-xs text-slate-500">Total products</p>
            </CardContent>
          </Card>
        </Link>

        {/* Revenue */}
        <Link href="/dashboard/revenue">
          <Card className="group cursor-pointer transition-all hover:shadow-lg hover:-translate-y-1 border-l-4 border-l-emerald-500">
            <CardContent className="pt-6">
              <div className="flex items-start justify-between mb-4">
                <TrendingUp className="h-8 w-8 text-emerald-600 group-hover:scale-110 transition-transform" />
              </div>
              <p className="text-sm font-medium text-slate-600 mb-1">Revenue (30 Days)</p>
              <p className="text-3xl font-bold text-emerald-600 mb-2">{formatINRCompact(health.finance_health.monthly_revenue)}</p>
              <p className="text-xs text-slate-500">From billed sales</p>
            </CardContent>
          </Card>
        </Link>

        {/* Expenses */}
        <Link href="/dashboard/store-expenses">
          <Card className="group cursor-pointer transition-all hover:shadow-lg hover:-translate-y-1 border-l-4 border-l-rose-500">
            <CardContent className="pt-6">
              <div className="flex items-start justify-between mb-4">
                <TrendingDown className="h-8 w-8 text-rose-600 group-hover:scale-110 transition-transform" />
              </div>
              <p className="text-sm font-medium text-slate-600 mb-1">Expenses (30 Days)</p>
              <p className="text-3xl font-bold text-rose-600 mb-2">{formatINRCompact(health.finance_health.monthly_expenses)}</p>
              <p className="text-xs text-slate-500">Operating costs</p>
            </CardContent>
          </Card>
        </Link>

        {/* Net Profit */}
        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="pt-6">
            <div className="flex items-start justify-between mb-4">
              <IndianRupee className="h-8 w-8 text-purple-600" />
            </div>
            <p className="text-sm font-medium text-slate-600 mb-1">Net Profit (30 Days)</p>
            <p className={cn("text-3xl font-bold mb-2", health.finance_health.monthly_profit >= 0 ? "text-emerald-600" : "text-red-600")}>
              {formatINRCompact(health.finance_health.monthly_profit)}
            </p>
            <p className="text-xs text-slate-500">
              Margin: <span className="font-semibold">{health.finance_health.profit_margin.toFixed(1)}%</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Advance Cash Card */}
      <Card className="border-l-4 border-l-amber-500">
        <CardHeader>
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Wallet className="h-5 w-5 text-amber-600" />
            Advance Cash Received
          </CardTitle>
          <CardDescription>Total advance payments from customers and staff</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-4xl font-bold text-amber-600 mb-2">
                {formatINRCompact(advanceCashTotal)}
              </p>
              <p className="text-sm text-slate-600">Total advance cash on hand</p>
            </div>
            <Button
              variant="outline"
              size="lg"
              onClick={() => setShowAdvanceDialog(true)}
              className="flex items-center gap-2 hover:bg-amber-50 hover:border-amber-300"
            >
              <Eye className="h-4 w-4" />
              View Details
            </Button>
          </div>
          <div className="mt-4 pt-4 border-t">
            <p className="text-xs text-slate-500">
              This is a read-only summary of advance payments received from Unbilled Stock and Staff Usage modules.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions - Most Important */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
          <CardDescription>Fast access to common tasks</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Link href="/dashboard/products">
              <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center gap-2 hover:bg-blue-50 hover:border-blue-300 group">
                <Package className="h-5 w-5 text-blue-600 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-medium">Manage Products</span>
              </Button>
            </Link>
            <Link href="/dashboard/due-stock">
              <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center gap-2 hover:bg-emerald-50 hover:border-emerald-300 group">
                <Truck className="h-5 w-5 text-emerald-600 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-medium">Due Stock</span>
              </Button>
            </Link>
            <Link href="/dashboard/manage-stock">
              <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center gap-2 hover:bg-amber-50 hover:border-amber-300 group">
                <Activity className="h-5 w-5 text-amber-600 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-medium">Manage Stock</span>
              </Button>
            </Link>
            <Link href="/dashboard/audit/comprehensive">
              <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center gap-2 hover:bg-purple-50 hover:border-purple-300 group">
                <CheckCircle2 className="h-5 w-5 text-purple-600 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-medium">Start Audit</span>
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Partial Payments Dashboard */}
      <PartialPaymentsDashboard />

      {/* Analytics & Charts Section */}
      <section className="space-y-6 pt-8 border-t border-slate-200">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <BarChart3 className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Module Analytics</h2>
              <p className="text-sm text-slate-500">Visual status tracking and volume comparison</p>
            </div>
          </div>
          <div className="w-[180px]">
            <Select value={dateRange} onValueChange={(value: any) => setDateRange(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select period" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="7d">Last 7 Days</SelectItem>
                <SelectItem value="30d">Last 30 Days</SelectItem>
                <SelectItem value="90d">Last 90 Days</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DashboardCharts period={dateRange} />
      </section>
    </div>
  )
}
