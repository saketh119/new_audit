import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// POST - Record fulfillment for customer due stock
export async function POST(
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
    const body = await request.json()

    // Get the due stock entry
    const { data: dueStock, error: fetchError } = await supabase
      .from("customer_due_stock")
      .select("*")
      .eq("id", id)
      .single()

    if (fetchError || !dueStock) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 })
    }

    if (dueStock.locked_for_audit) {
      return NextResponse.json(
        { error: "Entry is locked for audit" },
        { status: 400 }
      )
    }

    if (dueStock.status === "fully_fulfilled") {
      return NextResponse.json(
        { error: "Entry is already fully fulfilled" },
        { status: 400 }
      )
    }

    const { quantity_delivered, value_delivered, due_product_id, delivery_note, received_by } = body

    // Validate quantity
    if (quantity_delivered > dueStock.remaining_quantity) {
      return NextResponse.json(
        { error: "Delivery quantity exceeds remaining quantity" },
        { status: 400 }
      )
    }

    // Insert fulfillment record
    const { error: fulfillmentError } = await supabase
      .from("customer_due_fulfillments")
      .insert({
        due_stock_id: id,
        due_product_id: due_product_id || null,
        quantity_delivered,
        value_delivered,
        delivery_note: delivery_note || null,
        received_by: received_by || null,
        fulfilled_by: user.id,
      })

    if (fulfillmentError) {
      return NextResponse.json({ error: fulfillmentError.message }, { status: 500 })
    }

    // Update main entry
    const newFulfilledQty = (dueStock.fulfilled_quantity || 0) + quantity_delivered
    const newFulfilledValue = (dueStock.fulfilled_value || 0) + value_delivered
    const newStatus = newFulfilledQty >= dueStock.total_quantity 
      ? "fully_fulfilled" 
      : "partially_fulfilled"

    const { error: updateError } = await supabase
      .from("customer_due_stock")
      .update({
        fulfilled_quantity: newFulfilledQty,
        fulfilled_value: newFulfilledValue,
        status: newStatus,
        fulfilled_date: newStatus === "fully_fulfilled" ? new Date().toISOString().split("T")[0] : null,
      })
      .eq("id", id)

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    // If product-level fulfillment, update product record too
    if (due_product_id) {
      const { data: product } = await supabase
        .from("customer_due_products")
        .select("*")
        .eq("id", due_product_id)
        .single()

      if (product) {
        const newProductFulfilled = (product.quantity_fulfilled || 0) + quantity_delivered
        const productStatus = newProductFulfilled >= product.quantity_due
          ? "fully_fulfilled"
          : "partially_fulfilled"

        await supabase
          .from("customer_due_products")
          .update({
            quantity_fulfilled: newProductFulfilled,
            fulfillment_status: productStatus,
          })
          .eq("id", due_product_id)
      }
    }

    return NextResponse.json({ success: true, message: "Fulfillment recorded" })
  } catch (error) {
    console.error("Record fulfillment error:", error)
    return NextResponse.json({ error: "Failed to record fulfillment" }, { status: 500 })
  }
}
