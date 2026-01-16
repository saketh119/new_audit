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

    if (!category || !forMonth) {
      return NextResponse.json({ error: "Category and for_month are required" }, { status: 400 })
    }

    // Check if there's an unused advance payment for this category and month
    const { data: advance, error } = await supabase
      .from("store_expense_advances")
      .select("*")
      .eq("category", category)
      .eq("for_month", forMonth)
      .eq("used", false)
      .single()

    if (error && error.code !== "PGRST116") { // PGRST116 is "not found" error
      console.error("Error fetching advance payment:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ advance: advance || null })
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

    // Check if advance already exists for this category and month
    const { data: existing } = await supabase
      .from("store_expense_advances")
      .select("id")
      .eq("category", category)
      .eq("for_month", for_month)
      .eq("used", false)
      .single()

    if (existing) {
      return NextResponse.json(
        { error: "An unused advance payment already exists for this category and month" },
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
