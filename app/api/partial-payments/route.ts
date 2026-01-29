import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// GET: Fetch all partial/advance payments from unbilled_stock, customer_due_stock, and warehouse_dispatch
export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Fetch partial payments from unbilled_stock (only with incomplete payments - due_amount > 0)
    const { data: unbilledPayments, error: unbilledError } = await supabase
      .from("unbilled_stock")
      .select(`
        id,
        customer_name,
        customer_id,
        customer_mobile,
        advance_amount,
        amount_paid,
        due_amount,
        total_value,
        store_name,
        created_at,
        status,
        settlement_status
      `)
      .gt("due_amount", 0)

      .order("created_at", { ascending: false })

    if (unbilledError && unbilledError.code !== "PGRST116") {
      console.error("Error fetching unbilled payments:", unbilledError)
    }

    // Fetch partial payments from customer_due_stock with fulfillment tracking
    const { data: customerDuePayments, error: customerDueError } = await supabase
      .from("customer_due_stock")
      .select(`
        id,
        customer_name,
        customer_id,
        customer_mobile,
        invoice_number,
        invoice_date,
        total_value,
        remaining_value,
        reason,
        status,
        created_at
      `)
      .gt("remaining_value", 0)
      .order("created_at", { ascending: false })

    if (customerDueError && customerDueError.code !== "PGRST116") {
      console.error("Error fetching customer due payments:", customerDueError)
    }

    // Fetch partial payments from warehouse_dispatch (dynamic orders)
    const { data: dynamicOrderPayments, error: dispatchError } = await supabase
      .from("warehouse_dispatch")
      .select(`
        id,
        customer_id,
        warehouse_name,
        dispatch_date,
        amount_paid,
        status,
        created_at
      `)
      .gt("amount_paid", 0)
      .order("created_at", { ascending: false })

    if (dispatchError && dispatchError.code !== "PGRST116") {
      console.error("Error fetching dynamic order payments:", dispatchError)
    }

    // Fetch customer details for dynamic orders if customer_id exists
    let customerMap: { [key: string]: any } = {}
    if (dynamicOrderPayments && dynamicOrderPayments.length > 0) {
      const customerIds = [...new Set(dynamicOrderPayments.map((p: any) => p.customer_id).filter(Boolean))]
      if (customerIds.length > 0) {
        const { data: customers } = await supabase
          .from("customers")
          .select("id, name, mobile")
          .in("id", customerIds)

        if (customers) {
          customers.forEach((c) => {
            customerMap[c.id] = c
          })
        }
      }
    }

    // Calculate totals
    const unbilledTotal =
      unbilledPayments?.reduce((sum, p) => sum + (parseFloat(String(p.amount_paid)) || 0), 0) || 0
    const customerDueTotal =
      customerDuePayments?.reduce((sum, p) => sum + (parseFloat(String(p.remaining_value)) || 0), 0) || 0
    const dynamicOrderTotal =
      dynamicOrderPayments?.reduce((sum, p) => sum + (parseFloat(String(p.amount_paid)) || 0), 0) || 0

    const totalAdvanceAmount = unbilledTotal + dynamicOrderTotal

    return NextResponse.json({
      data: {
        unbilled_payments: (unbilledPayments || [])
          .filter(p => {
            const amountPaid = parseFloat(String(p.amount_paid)) || 0
            const advanceAmount = parseFloat(String(p.advance_amount)) || 0
            // Include if amount paid is strictly greater than initial advance
            // Or if there was no advance but some payment was made
            return amountPaid > advanceAmount || (advanceAmount === 0 && amountPaid > 0)
          })
          .map((p) => ({
            ...p,
            type: "unbilled_stock",
            payment_date: p.created_at,
            remaining_amount: parseFloat(String(p.due_amount)) || 0,
          })),

        customer_due_payments: (customerDuePayments || []).map((p) => ({
          ...p,
          type: "customer_due_stock",
          payment_date: p.created_at,
          amount_paid: parseFloat(String(p.total_value)) || 0,
          remaining_amount: parseFloat(String(p.remaining_value)) || 0,
        })),
        dynamic_order_payments: (dynamicOrderPayments || []).map((p: any) => {
          const customerData = p.customer_id ? customerMap[p.customer_id] : null
          return {
            ...p,
            type: "dynamic_order",
            payment_date: p.dispatch_date,
            customer_name: customerData?.name || p.warehouse_name,
            customer_mobile: customerData?.mobile,
          }
        }),
        totals: {
          unbilled_total: unbilledTotal,
          customer_due_total: customerDueTotal,
          dynamic_order_total: dynamicOrderTotal,
          total_advance_amount: totalAdvanceAmount,
        },
      },
    })
  } catch (error: any) {
    console.error("Error fetching partial payments:", error)
    return NextResponse.json({ error: error.message || "Failed to fetch partial payments" }, { status: 500 })
  }
}
