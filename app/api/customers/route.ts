import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// GET - List all customers
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const status = searchParams.get("status")

    let query = supabase.from("customers").select("*").order("name")

    if (status) {
      query = query.eq("status", status)
    }

    const { data: customers, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: customers })
  } catch (error) {
    console.error("Customers GET error:", error)
    return NextResponse.json({ error: "Failed to fetch customers" }, { status: 500 })
  }
}

// POST - Create new customer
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
    const { name, mobile_number, credit_limit, pv_type, notes } = body

    if (!name || !mobile_number) {
      return NextResponse.json({ error: "Name and mobile number are required" }, { status: 400 })
    }

    const { data: customer, error } = await supabase
      .from("customers")
      .insert({
        name,
        mobile_number,
        credit_limit: credit_limit || 0,
        current_outstanding: 0,
        status: "active",
        pv_type: pv_type || null,
        notes,
      })
      .select()
      .single()

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "Mobile number already exists" }, { status: 400 })
      }
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: customer }, { status: 201 })
  } catch (error) {
    console.error("Customers POST error:", error)
    return NextResponse.json({ error: "Failed to create customer" }, { status: 500 })
  }
}
