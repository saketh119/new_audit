import { redirect } from "next/navigation"
import { createClient, createAdminClient } from "@/lib/supabase/server"
import { DashboardClient } from "./dashboard-client"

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
  const adminClient = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Fetch business health data - try RPC first, fallback to direct queries
  const { data: healthData, error } = await adminClient.rpc('get_business_health_dashboard')
  
  let health: BusinessHealth
  
  if (healthData && !error) {
    health = healthData
  } else {
    // Fallback: Fetch data directly from tables
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    
    // Get stock metrics
    const { data: products } = await adminClient
      .from('products')
      .select('id, current_stock, min_stock_level, distributor_price, cost_price')
    
    const total_products = products?.length || 0
    const low_stock_count = products?.filter(p => p.current_stock <= p.min_stock_level && p.current_stock > 0).length || 0
    const out_of_stock_count = products?.filter(p => p.current_stock === 0).length || 0
    const overstocked_count = products?.filter(p => p.current_stock > (p.min_stock_level * 3)).length || 0
    const total_inventory_value = products?.reduce((sum, p) => 
      sum + (p.current_stock * (p.distributor_price || p.cost_price || 0)), 0) || 0
    
    // Get finance metrics
    const { data: bills } = await adminClient
      .from('bills')
      .select('total_amount, created_at')
      .gte('created_at', thirtyDaysAgo.toISOString())
    
    const { data: expenses } = await adminClient
      .from('store_expenses')
      .select('amount, expense_date')
      .gte('expense_date', thirtyDaysAgo.toISOString())
    
    const { data: pendingBills } = await adminClient
      .from('customer_due_stock')
      .select('total_amount, is_settled')
      .eq('is_settled', false)
    
    const { data: unbilledStock } = await adminClient
      .from('unbilled_stock')
      .select('quantity, product_id')
    
    const monthly_revenue = bills?.reduce((sum, b) => sum + (b.total_amount || 0), 0) || 0
    const monthly_expenses = expenses?.reduce((sum, e) => sum + (e.amount || 0), 0) || 0
    const monthly_profit = monthly_revenue - monthly_expenses
    const profit_margin = monthly_revenue > 0 ? (monthly_profit / monthly_revenue) * 100 : 0
    const pending_bills = pendingBills?.reduce((sum, b) => sum + (b.total_amount || 0), 0) || 0
    
    // Calculate unbilled stock value
    let unbilled_stock_value = 0
    if (unbilledStock && unbilledStock.length > 0 && products) {
      const priceMap = new Map(products.map(p => [p.id, p.cost_price || p.distributor_price || 0]))
      unbilled_stock_value = unbilledStock.reduce((sum, u) => {
        const price = priceMap.get(u.product_id) || 0
        return sum + (u.quantity * price)
      }, 0)
    }
    
    // Determine health scores
    const stock_health_score = out_of_stock_count > 5 ? 'critical' : low_stock_count > 10 ? 'warning' : 'healthy'
    const finance_health_score = profit_margin < 0 ? 'critical' : profit_margin < 10 ? 'warning' : 'healthy'
    
    health = {
      stock_health: {
        total_products,
        low_stock_count,
        out_of_stock_count,
        overstocked_count,
        total_inventory_value,
        health_score: stock_health_score as 'healthy' | 'warning' | 'critical'
      },
      finance_health: {
        monthly_revenue,
        monthly_expenses,
        monthly_profit,
        profit_margin,
        pending_bills,
        unbilled_stock_value,
        health_score: finance_health_score as 'healthy' | 'warning' | 'critical'
      },
      recommendations: [],
      last_updated: new Date().toISOString()
    }
  }

  // Get user profile for personalization
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single()

  const userName = profile?.full_name || user.email || 'User'

  return <DashboardClient initialHealth={health} userName={userName} />
}
