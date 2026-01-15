import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// GET: list dispatches with items and products
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { data, error } = await supabase
    .from("warehouse_dispatch")
    .select(`
      *,
      warehouse_dispatch_items (*, products (*))
    `)
    .order("created_at", { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data })
}

// POST: create dispatch with items
export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await req.json()
    console.log('Received body:', body)
    
    const { warehouse_name, customer_id, dispatch_date, notes, amount_paid, items } = body
    if (!warehouse_name || !warehouse_name.trim()) {
      return NextResponse.json({ error: "Warehouse name is required" }, { status: 400 })
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "At least one product item is required" }, { status: 400 })
    }

    console.log('Creating dispatch for warehouse:', warehouse_name.trim())

    // Parse and validate amount_paid
    let parsedAmountPaid = 0
    if (amount_paid !== undefined && amount_paid !== null && amount_paid !== '') {
      const parsed = parseFloat(String(amount_paid))
      if (isNaN(parsed)) {
        return NextResponse.json({ error: "Amount paid must be a valid number" }, { status: 400 })
      }
      parsedAmountPaid = Math.max(0, parsed) // Ensure non-negative
    }

    const dispatchInsert = await supabase
      .from("warehouse_dispatch")
      .insert({
        warehouse_name: warehouse_name.trim(),
        customer_id: customer_id || null,
        dispatch_date: dispatch_date || new Date().toISOString().slice(0,10),
        notes: notes || null,
        amount_paid: parsedAmountPaid,
        status: "open",
        all_returned: false,
        created_by: user.id,
      })
      .select("id")
      .single()

    if (dispatchInsert.error || !dispatchInsert.data) {
      console.error('Dispatch insert error:', dispatchInsert.error)
      return NextResponse.json({ error: dispatchInsert.error?.message || "Failed to create dispatch" }, { status: 500 })
    }

    const dispatchId = dispatchInsert.data.id
    console.log('Created dispatch ID:', dispatchId)

    const itemsPayload = items.map((item: any) => ({
      dispatch_id: dispatchId,
      product_id: item.product_id,
      qty_given: Number(item.qty_given),
      qty_returned: 0,
      unit_price: Number(item.unit_price || 0),
      notes: item.notes || null,
    }))

    console.log('Inserting items:', itemsPayload)

    const { error: itemsError } = await supabase.from("warehouse_dispatch_items").insert(itemsPayload)
    if (itemsError) {
      console.error('Items insert error:', itemsError)
      return NextResponse.json({ error: itemsError.message }, { status: 500 })
    }

    // Update product quantities (reduce by qty_given)
    for (const item of items) {
      const qtyGiven = Number(item.qty_given)
      if (qtyGiven > 0) {
        console.log(`Decrementing stock for product ${item.product_id} by ${qtyGiven}`)
        const { error: updateErr } = await supabase.rpc('decrement_stock', {
          product_id: item.product_id,
          quantity_change: qtyGiven
        })
        if (updateErr) {
          console.error('Failed to update product quantity:', updateErr)
          // Don't fail the whole operation, just log the error
        }
      }
    }

    console.log('Dispatch saved successfully')
    return NextResponse.json({ success: true, dispatch_id: dispatchId }, { status: 201 })
  } catch (error: any) {
    console.error('Unexpected error in POST:', error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

// PATCH: update returns / mark all returned / add payment / mark completed
export async function PATCH(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await req.json()
  const { dispatch_id, items, mark_all_returned, add_payment, mark_completed } = body
  if (!dispatch_id) return NextResponse.json({ error: "dispatch_id required" }, { status: 400 })

  // Handle add payment
  if (add_payment !== undefined) {
    console.log('Processing add_payment:', { dispatch_id, add_payment })
    
    const { data: dispatch, error: fetchErr } = await supabase
      .from("warehouse_dispatch")
      .select("amount_paid")
      .eq("id", dispatch_id)
      .single()
    
    if (fetchErr) {
      console.error('Fetch dispatch error:', fetchErr)
      return NextResponse.json({ error: fetchErr.message }, { status: 500 })
    }
    
    console.log('Current dispatch:', dispatch)
    
    const currentPaid = Number(dispatch.amount_paid || 0)
    const newPaid = currentPaid + Number(add_payment)
    
    console.log('Updating payment:', { currentPaid, newPaid })
    
    const { error: updateErr } = await supabase
      .from("warehouse_dispatch")
      .update({ amount_paid: newPaid })
      .eq("id", dispatch_id)
    
    if (updateErr) {
      console.error('Update payment error:', updateErr)
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }
    
    console.log('Payment updated successfully')
    return NextResponse.json({ success: true })
  }

  // Handle mark completed
  if (mark_completed) {
    // When marking as completed, it means:
    // - Billed items (qty_given - qty_returned) are sold
    // - Money is received
    // - Unsold items are returned
    // Change status to 'cancelled' to indicate the dispatch is finalized
    const { error: updateErr } = await supabase
      .from("warehouse_dispatch")
      .update({ status: 'cancelled' })
      .eq("id", dispatch_id)
    
    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  if (mark_all_returned) {
    // set qty_returned = qty_given for all items
    const { data: existing, error: fetchErr } = await supabase
      .from("warehouse_dispatch_items")
      .select("id, qty_given")
      .eq("dispatch_id", dispatch_id)
    if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 })

    const updates = existing.map((row) => ({ id: row.id, qty_returned: row.qty_given }))
    const { error: updErr } = await supabase
      .from("warehouse_dispatch_items")
      .upsert(updates, { onConflict: "id" })
    if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 })

    await supabase.from("warehouse_dispatch").update({ status: "all_returned", all_returned: true }).eq("id", dispatch_id)
    return NextResponse.json({ success: true })
  }

  if (!items || !Array.isArray(items)) {
    return NextResponse.json({ error: "items array required" }, { status: 400 })
  }

  const updates = items.map((item: any) => ({
    id: item.id,
    qty_returned: Number(item.qty_returned ?? 0),
  }))

  const { error: updErr } = await supabase
    .from("warehouse_dispatch_items")
    .upsert(updates, { onConflict: "id" })

  if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 })

  // recompute status
  const { data: rows, error: fetchErr } = await supabase
    .from("warehouse_dispatch_items")
    .select("qty_given, qty_returned")
    .eq("dispatch_id", dispatch_id)
  if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 })

  const allReturned = rows.every((r) => Number(r.qty_returned) >= Number(r.qty_given))
  const anyReturned = rows.some((r) => Number(r.qty_returned) > 0)

  const newStatus = allReturned ? "all_returned" : anyReturned ? "partial_return" : "open"
  await supabase.from("warehouse_dispatch").update({ status: newStatus, all_returned: allReturned }).eq("id", dispatch_id)

  return NextResponse.json({ success: true })
}
