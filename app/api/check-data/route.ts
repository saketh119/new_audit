import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET() {
    try {
        const supabase = await createClient()

        // 1. Check Unbilled Stock
        const { data: unbilled, error: e1 } = await supabase
            .from('unbilled_stock')
            .select('received_date, created_at')
            .order('received_date', { ascending: false })
            .limit(5)

        // 2. Check Customer Due Stock
        const { data: customerDue, error: e2 } = await supabase
            .from('customer_due_stock')
            .select('invoice_date, created_at')
            .order('invoice_date', { ascending: false })
            .limit(5)

        // 3. Check Warehouse Orders
        const { data: warehouse, error: e3 } = await supabase
            .from('dynamic_warehouse_orders')
            .select('order_date, created_at')
            .order('order_date', { ascending: false })
            .limit(5)

        // 4. Counts without filter
        const { count: c1 } = await supabase.from('unbilled_stock').select('*', { count: 'exact', head: true })
        const { count: c2 } = await supabase.from('customer_due_stock').select('*', { count: 'exact', head: true })
        const { count: c3 } = await supabase.from('dynamic_warehouse_orders').select('*', { count: 'exact', head: true })

        const now = new Date().toISOString()

        return NextResponse.json({
            timestamp: now,
            counts: { unbilled: c1, customerDue: c2, warehouse: c3 },
            recent_data: {
                unbilled: unbilled || [],
                customerDue: customerDue || [],
                warehouse: warehouse || []
            },
            errors: { e1, e2, e3 }
        })
    } catch (error: any) {
        return NextResponse.json({ error: error.message })
    }
}
