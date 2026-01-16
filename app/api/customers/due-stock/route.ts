import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get all customer due stock with join to customers and products
    const { data: dueStock, error } = await supabase
      .from("customer_due_stock")
      .select(`
        id,
        customer_id,
        product_id,
        quantity,
        unit_price,
        total_amount,
        payment_status,
        paid_amount,
        payment_date,
        due_date,
        delivered_date,
        is_delivered,
        delivery_notes,
        reason,
        created_at,
        customers (
          id,
          name,
          mobile_number,
          credit_limit
        ),
        products (
          id,
          name,
          category,
          unit,
          product_code
        )
      `)
      .order("due_date", { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: dueStock })
  } catch (error) {
    console.error("Customer due stock GET error:", error)
    return NextResponse.json({ error: "Failed to fetch due stock" }, { status: 500 })
  }
}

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
    const {
      customer_id,
      product_id,
      quantity,
      unit_price,
      total_amount,
      payment_status,
      paid_amount,
      payment_date,
      due_date,
      reason,
      delivery_notes,
      batch_reference,
      upline_name,
      upline_id,
      recipient_name,
    } = body

    // Validate required fields
    if (!customer_id || !product_id || !quantity || !unit_price || !due_date) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    const qtyNum = parseFloat(quantity)
    const priceNum = parseFloat(unit_price)
    const total = total_amount ? parseFloat(total_amount) : qtyNum * priceNum
    const paidNum = paid_amount ? parseFloat(paid_amount) : 0

    if (paidNum < 0) {
      return NextResponse.json({ error: "Paid amount cannot be negative" }, { status: 400 })
    }

    if (total <= 0) {
      return NextResponse.json({ error: "Total amount must be greater than zero" }, { status: 400 })
    }

    const normalizedStatus = (() => {
      if (paidNum === 0) return "pending"
      if (paidNum >= total) return "paid"
      return payment_status || "partial"
    })()

    // Generate unique reference number
    const referenceNumber = `DS-${Date.now()}-${Math.random().toString(36).substring(2, 9).toUpperCase()}`

    // Create due stock record
    const { data: dueStock, error: insertError } = await supabase
      .from("customer_due_stock")
      .insert({
        customer_id,
        product_id,
        quantity: qtyNum,
        unit_price: priceNum,
        total_amount: total,
        payment_status: normalizedStatus,
        paid_amount: paidNum,
        payment_date,
        due_date,
        reason,
        delivery_notes,
        batch_reference: batch_reference || null,
        reference_number: referenceNumber,
        upline_name: upline_name || null,
        upline_id: upline_id || null,
        recipient_name: recipient_name || null,
        delivery_status: "pending",
        created_by: user.id,
      })
      .select()
      .single()

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: dueStock }, { status: 201 })
  } catch (error) {
    console.error("Customer due stock POST error:", error)
    return NextResponse.json({ error: "Failed to create due stock record" }, { status: 500 })
  }
}
