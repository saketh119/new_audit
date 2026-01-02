import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    // Get customer details
    const { data: customer, error: customerError } = await supabase
      .from("customers")
      .select("*")
      .eq("id", id)
      .single()

    if (customerError || !customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 })
    }

    // Get unbilled stock for this customer
    const { data: unbilledItems, error: unbilledError } = await supabase
      .from("unbilled_stock")
      .select(`
        *,
        products (
          id,
          name,
          category,
          unit,
          pv
        )
      `)
      .eq("customer_id", id)
      .eq("status", "pending")
      .order("received_date", { ascending: false })

    if (unbilledError) {
      return NextResponse.json({ error: unbilledError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      data: {
        customer,
        unbilled_items: unbilledItems || [],
        total_items: unbilledItems?.length || 0,
        total_value: unbilledItems?.reduce((sum, item) => sum + item.total_value, 0) || 0,
      },
    })
  } catch (error) {
    console.error("Customer outstanding error:", error)
    return NextResponse.json({ error: "Failed to fetch outstanding" }, { status: 500 })
  }
}
