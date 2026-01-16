import { NextRequest, NextResponse } from "next/server"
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

    const searchParams = request.nextUrl.searchParams
    const from = searchParams.get("from")
    const to = searchParams.get("to")
    const status = searchParams.get("status")

    let query = supabase
      .from("excess_stock_details")
      .select("*")
      .order("recorded_date", { ascending: false })

    if (from) {
      query = query.gte("recorded_date", from)
    }

    if (to) {
      query = query.lte("recorded_date", to)
    }

    if (status) {
      query = query.eq("status", status)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json(data || [])
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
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
      product_id,
      excess_quantity,
      expiry_date,
      recorded_by_staff_id,
      recorded_by_name,
      recorded_date,
      notes,
    } = body

    if (!product_id || !excess_quantity || !recorded_by_name || !recorded_date) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from("excess_stock")
      .insert({
        product_id,
        excess_quantity: parseInt(excess_quantity),
        available_quantity: parseInt(excess_quantity), // Initially same as excess
        expiry_date: expiry_date || null,
        recorded_by_staff_id: recorded_by_staff_id || null,
        recorded_by_name,
        recorded_date,
        notes: notes || null,
        created_by: user.id,
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(data)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
