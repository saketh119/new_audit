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

    const { searchParams } = new URL(request.url)
    const category = searchParams.get("category")
    const forMonth = searchParams.get("for_month")

    // If category and for_month provided, get specific advance for that combo
    if (category && forMonth) {
      const { data: advance, error } = await supabase
        .from("store_expense_advances")
        .select("*")
        .eq("category", category)
        .eq("for_month", forMonth)
        .eq("used", false)
        .single()

      if (error && error.code !== "PGRST116") {
        console.error("Error fetching advance payment:", error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      return NextResponse.json({ advance: advance || null })
    }

    // Otherwise, return all advances for this user
    const { data: advances, error } = await supabase
      .from("store_expense_advances")
      .select("*")
      .eq("created_by", user.id)
      .order("created_at", { ascending: false })

    if (error) {
      console.error("Error fetching advances:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(advances || [])
  } catch (error) {
    console.error("Store expense advance GET error:", error)
    return NextResponse.json({ error: "Failed to fetch advance payment" }, { status: 500 })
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
    const { payment_date, category, for_month, amount, notes } = body

    // Validate required fields
    if (!payment_date || !category || !for_month || !amount) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    const amountNum = parseInt(amount)
    if (isNaN(amountNum) || amountNum <= 0) {
      return NextResponse.json(
        { error: "Amount must be a positive integer" },
        { status: 400 }
      )
    }

    // Insert advance payment
    const { data: advance, error: insertError } = await supabase
      .from("store_expense_advances")
      .insert({
        payment_date,
        category,
        for_month,
        amount: amountNum,
        notes: notes || null,
        used: false,
        created_by: user.id,
      })
      .select()
      .single()

    if (insertError) {
      console.error("Error creating advance payment:", insertError)
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: advance }, { status: 201 })
  } catch (error) {
    console.error("Store expense advance POST error:", error)
    return NextResponse.json({ error: "Failed to create advance payment" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 })
    }

    // Check that advance belongs to user
    const { data: advance, error: fetchError } = await supabase
      .from("store_expense_advances")
      .select("created_by")
      .eq("id", id)
      .single()

    if (fetchError || !advance) {
      return NextResponse.json({ error: "Advance payment not found" }, { status: 404 })
    }

    if (advance.created_by !== user.id) {
      return NextResponse.json({ error: "You can only delete your own advance payments" }, { status: 403 })
    }

    // Delete the advance
    const { error: deleteError } = await supabase
      .from("store_expense_advances")
      .delete()
      .eq("id", id)

    if (deleteError) {
      console.error("Error deleting advance:", deleteError)
      return NextResponse.json({ error: deleteError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Store expense advance DELETE error:", error)
    return NextResponse.json({ error: "Failed to delete advance payment" }, { status: 500 })
  }
}
