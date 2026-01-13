import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// GET - List all customer due stock entries
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status")
    const customerId = searchParams.get("customer_id")

    let query = supabase
      .from("customer_due_stock")
      .select("*, customer_due_products(*)")
      .order("created_at", { ascending: false })

    if (status && status !== "all") {
      query = query.eq("status", status)
    }

    if (customerId) {
      query = query.eq("customer_id", customerId)
    }

    const { data, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ data })
  } catch (error) {
    console.error("Get customer due stock error:", error)
    return NextResponse.json({ error: "Failed to fetch customer due stock" }, { status: 500 })
  }
}

// POST - Create new customer due stock entry
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { products, ...dueStockData } = body

    // Check for duplicate invoice number
    if (dueStockData.invoice_number) {
      const { data: existing } = await supabase
        .from("customer_due_stock")
        .select("id")
        .eq("invoice_number", dueStockData.invoice_number)
        .single()

      if (existing) {
        return NextResponse.json(
          { error: "Invoice number already exists" },
          { status: 400 }
        )
      }
    }

    // Insert main due stock entry
    const { data: dueStock, error: dueStockError } = await supabase
      .from("customer_due_stock")
      .insert({
        ...dueStockData,
        created_by: user.id,
      })
      .select()
      .single()

    if (dueStockError) {
      return NextResponse.json({ error: dueStockError.message }, { status: 500 })
    }

    // Insert products if provided
    if (products && products.length > 0) {
      const productInserts = products.map((p: any) => ({
        due_stock_id: dueStock.id,
        product_id: p.product_id,
        product_name: p.product_name,
        product_code: p.product_code,
        quantity_due: p.quantity_due,
        unit_price: p.unit_price,
      }))

      const { error: productsError } = await supabase
        .from("customer_due_products")
        .insert(productInserts)

      if (productsError) {
        // Rollback - delete the main entry
        await supabase.from("customer_due_stock").delete().eq("id", dueStock.id)
        return NextResponse.json({ error: productsError.message }, { status: 500 })
      }
    }

    return NextResponse.json({ success: true, data: dueStock })
  } catch (error) {
    console.error("Create customer due stock error:", error)
    return NextResponse.json({ error: "Failed to create entry" }, { status: 500 })
  }
}
