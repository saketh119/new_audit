import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET() {
    try {
        const supabase = await createClient()

        // Check if function exists
        const { data: funcCheck, error: funcError } = await supabase.rpc('get_dashboard_analytics')

        // Check total counts without filter
        const { count: unbilledCount } = await supabase.from('unbilled_stock').select('*', { count: 'exact', head: true })
        const { count: customerDueCount } = await supabase.from('customer_due_stock').select('*', { count: 'exact', head: true })
        const { count: warehouseCount } = await supabase.from('dynamic_warehouse_orders').select('*', { count: 'exact', head: true })

        // Deep dive into unbilled inconsistencies
        const { count: pendingWithBill } = await supabase
            .from('unbilled_stock')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'pending')
            .not('bill_number', 'is', null)

        const { count: pendingWithEmptyBill } = await supabase
            .from('unbilled_stock')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'pending')
            .eq('bill_number', '')

        const { count: pendingWithValidBill } = await supabase
            .from('unbilled_stock')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'pending')
            .not('bill_number', 'is', null)
            .neq('bill_number', '')

        // Check counts WITH filter manually
        const thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
        const thirtyDaysAgoISO = thirtyDaysAgo.toISOString()

        const { count: unbilledFiltered } = await supabase
            .from('unbilled_stock')
            .select('*', { count: 'exact', head: true })
            .gte('created_at', thirtyDaysAgoISO)

        return NextResponse.json({
            funcData: funcCheck,
            funcError: funcError?.message,
            totals: {
                unbilled: unbilledCount,
                customerDue: customerDueCount,
                warehouse: warehouseCount
            },
            inconsistencies: {
                pendingWithBill,
                pendingWithEmptyBill,
                pendingWithValidBill
            },
            billingStatusCheck: await supabase.from('unbilled_stock').select('billing_status').limit(1).then(({ data, error }) => ({ exists: !error, sample: data?.[0] })),
            filtered: {
                unbilled: unbilledFiltered,
                thirtyDaysAgo: thirtyDaysAgoISO
            },
            staffUsageCheck: await supabase.from('staff_usage').select('billing_status, status').limit(5).then(({ data, error }) => ({ exists: !error, sample: data }))
        })
    } catch (error: any) {
        return NextResponse.json({ error: error.message })
    }
}
