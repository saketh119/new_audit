import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function PUT(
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
    const {
      quantity,
      unit_price,
      payment_status,
      paid_amount,
      payment_date,
      due_date,
      reason,
      delivery_notes,
      is_delivered,
      delivered_date,
      dispatch_status,
      dispatch_date,
      delivery_status,
      delivered_products,
      recipient_name,
    } = body

    // Update due stock record
    const { data: dueStock, error } = await supabase
      .from("customer_due_stock")
      .update({
        ...(quantity !== undefined && { quantity: parseFloat(quantity) }),
        ...(unit_price !== undefined && { unit_price: parseFloat(unit_price) }),
        ...(payment_status !== undefined && { payment_status }),
        ...(paid_amount !== undefined && { paid_amount: parseFloat(paid_amount) }),
        ...(payment_date !== undefined && { payment_date }),
        ...(due_date !== undefined && { due_date }),
        ...(reason !== undefined && { reason }),
        ...(delivery_notes !== undefined && { delivery_notes }),
        ...(is_delivered !== undefined && { is_delivered }),
        ...(delivered_date !== undefined && { delivered_date }),
        ...(dispatch_status !== undefined && { dispatch_status }),
        ...(dispatch_date !== undefined && { dispatch_date }),
        ...(delivery_status !== undefined && { delivery_status }),
        ...(delivered_products !== undefined && { delivered_products }),
        ...(recipient_name !== undefined && { recipient_name }),
      })
      .eq("id", id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (!dueStock) {
      return NextResponse.json({ error: "Due stock not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: dueStock })
  } catch (error) {
    console.error("Customer due stock PUT error:", error)
    return NextResponse.json({ error: "Failed to update due stock" }, { status: 500 })
  }
}

export async function DELETE(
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

    // Check if user is admin
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single()

    if (!profile || profile.role !== "admin") {
      return NextResponse.json(
        { error: "Only admins can delete due stock records" },
        { status: 403 }
      )
    }

    const { id } = await params

    const { error } = await supabase
      .from("customer_due_stock")
      .delete()
      .eq("id", id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: "Due stock record deleted" })
  } catch (error) {
    console.error("Customer due stock DELETE error:", error)
    return NextResponse.json({ error: "Failed to delete due stock" }, { status: 500 })
  }
}
