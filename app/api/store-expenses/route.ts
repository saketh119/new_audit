import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export const dynamic = 'force-dynamic'

// GET all store expenses with optional filters
export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    
    const category = searchParams.get("category")
    const startDate = searchParams.get("start_date")
    const endDate = searchParams.get("end_date")
    const search = searchParams.get("search")

    let query = supabase
      .from("store_expenses")
      .select("*")
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false })

    // Apply filters
    if (category && category !== "all") {
      query = query.eq("category", category)
    }

    if (startDate) {
      query = query.gte("expense_date", startDate)
    }

    if (endDate) {
      query = query.lte("expense_date", endDate)
    }

    if (search) {
      query = query.or(`description.ilike.%${search}%,vendor_name.ilike.%${search}%,invoice_number.ilike.%${search}%`)
    }

    const { data, error } = await query

    if (error) {
      console.error("Error fetching store expenses:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error("Store expenses GET error:", error)
    return NextResponse.json(
      { error: "Failed to fetch store expenses" },
      { status: 500 }
    )
  }
}

// POST new store expense
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()

    // Validate required fields
    if (!body.category || !body.amount) {
      return NextResponse.json(
        { error: "Category and amount are required" },
        { status: 400 }
      )
    }

    // Validate amount is positive
    if (parseFloat(body.amount) < 0) {
      return NextResponse.json(
        { error: "Amount must be positive" },
        { status: 400 }
      )
    }

    const expenseData = {
      expense_date: body.expense_date || new Date().toISOString().split('T')[0],
      category: body.category,
      amount: parseInt(body.amount),
      description: body.description || null,
      payment_method: body.payment_method || null,
      vendor_name: body.vendor_name || null,
      invoice_number: body.invoice_number || null,
      notes: body.notes || null,
      created_by: user.id,
    }

    const { data, error } = await supabase
      .from("store_expenses")
      .insert([expenseData])
      .select()
      .single()

    if (error) {
      console.error("Error creating store expense:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Check and mark advance payment as used
    const expenseMonth = expenseData.expense_date.slice(0, 7) // YYYY-MM
    const { data: advance } = await supabase
      .from("store_expense_advances")
      .select("id")
      .eq("category", body.category)
      .eq("for_month", expenseMonth)
      .eq("used", false)
      .single()

    if (advance) {
      await supabase
        .from("store_expense_advances")
        .update({ 
          used: true,
          used_for_expense_id: data.id,
          used_date: new Date().toISOString()
        })
        .eq("id", advance.id)
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error("Store expense POST error:", error)
    return NextResponse.json(
      { error: "Failed to create store expense" },
      { status: 500 }
    )
  }
}

// PUT update existing store expense
export async function PUT(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json(
        { error: "Expense ID is required" },
        { status: 400 }
      )
    }

    // Validate amount if provided
    if (updates.amount && parseFloat(updates.amount) < 0) {
      return NextResponse.json(
        { error: "Amount must be positive" },
        { status: 400 }
      )
    }

    // Check if user owns this expense
    const { data: existing } = await supabase
      .from("store_expenses")
      .select("created_by")
      .eq("id", id)
      .single()

    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 })
    }

    if (existing.created_by !== user.id) {
      return NextResponse.json(
        { error: "You can only update your own expenses" },
        { status: 403 }
      )
    }

    const { data, error } = await supabase
      .from("store_expenses")
      .update(updates)
      .eq("id", id)
      .select()
      .single()

    if (error) {
      console.error("Error updating store expense:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error("Store expense PUT error:", error)
    return NextResponse.json(
      { error: "Failed to update store expense" },
      { status: 500 }
    )
  }
}

// DELETE store expense
export async function DELETE(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json(
        { error: "Expense ID is required" },
        { status: 400 }
      )
    }

    // Check if user owns this expense
    const { data: existing } = await supabase
      .from("store_expenses")
      .select("created_by")
      .eq("id", id)
      .single()

    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 })
    }

    if (existing.created_by !== user.id) {
      return NextResponse.json(
        { error: "You can only delete your own expenses" },
        { status: 403 }
      )
    }

    const { error } = await supabase
      .from("store_expenses")
      .delete()
      .eq("id", id)

    if (error) {
      console.error("Error deleting store expense:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ message: "Expense deleted successfully" })
  } catch (error) {
    console.error("Store expense DELETE error:", error)
    return NextResponse.json(
      { error: "Failed to delete store expense" },
      { status: 500 }
    )
  }
}
