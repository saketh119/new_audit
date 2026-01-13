import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// GET - Get single customer due stock entry with products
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

    const { data, error } = await supabase
      .from("customer_due_stock")
      .select("*, customer_due_products(*), customer_due_fulfillments(*)")
      .eq("id", id)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ data })
  } catch (error) {
    console.error("Get customer due stock error:", error)
    return NextResponse.json({ error: "Failed to fetch entry" }, { status: 500 })
  }
}

// PUT - Update customer due stock entry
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

    // Check if entry is locked
    const { data: existing } = await supabase
      .from("customer_due_stock")
      .select("locked_for_audit")
      .eq("id", id)
      .single()

    if (existing?.locked_for_audit) {
      return NextResponse.json(
        { error: "Entry is locked for audit and cannot be modified" },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from("customer_due_stock")
      .update(body)
      .eq("id", id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error("Update customer due stock error:", error)
    return NextResponse.json({ error: "Failed to update entry" }, { status: 500 })
  }
}

// DELETE - Delete customer due stock entry (Admin only)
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
        { error: "Only admins can delete customer due stock entries" },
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

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Delete customer due stock error:", error)
    return NextResponse.json({ error: "Failed to delete entry" }, { status: 500 })
  }
}
