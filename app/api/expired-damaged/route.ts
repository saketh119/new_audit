import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// GET - List expired/damaged stock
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
    const reason = searchParams.get("reason")

    let query = supabase
      .from("expired_damaged_stock")
      .select(`
        *,
        products (
          id,
          name,
          category,
          unit,
          distributor_price
        )
      `)
      .order("reported_date", { ascending: false })

    if (status) {
      query = query.eq("status", status)
    }
    if (reason) {
      query = query.eq("reason", reason)
    }

    const { data: items, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: items })
  } catch (error) {
    console.error("Expired/Damaged GET error:", error)
    return NextResponse.json({ error: "Failed to fetch items" }, { status: 500 })
  }
}

// POST - Create new expired/damaged entry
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
    const { product_id, quantity, reason, loss_value, evidence_url, reported_date, notes } = body

    if (!product_id || !quantity || !reason) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    const { data: item, error } = await supabase
      .from("expired_damaged_stock")
      .insert({
        product_id,
        quantity,
        reason,
        loss_value: loss_value || 0,
        evidence_url,
        reported_date: reported_date || new Date().toISOString().split("T")[0],
        status: "pending",
        notes,
        created_by: user.id,
      })
      .select(`
        *,
        products (
          id,
          name,
          category,
          unit
        )
      `)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: item }, { status: 201 })
  } catch (error) {
    console.error("Expired/Damaged POST error:", error)
    return NextResponse.json({ error: "Failed to create entry" }, { status: 500 })
  }
}
