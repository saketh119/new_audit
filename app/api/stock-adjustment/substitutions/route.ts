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

    let query = supabase
      .from("product_substitutions")
      .select("*")
      .order("substitution_date", { ascending: false })

    if (from) {
      query = query.gte("substitution_date", from)
    }

    if (to) {
      query = query.lte("substitution_date", to)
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
      customer_name,
      customer_mobile,
      customer_address,
      substitution_date,
      billed_products,
      given_products,
      notes,
    } = body

    if (!customer_name || !substitution_date || !billed_products || !given_products) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    if (!Array.isArray(billed_products) || billed_products.length === 0) {
      return NextResponse.json(
        { error: "At least one billed product is required" },
        { status: 400 }
      )
    }

    if (!Array.isArray(given_products) || given_products.length === 0) {
      return NextResponse.json(
        { error: "At least one given product is required" },
        { status: 400 }
      )
    }

    // Insert substitution record
    const { data: substitution, error: subError } = await supabase
      .from("product_substitutions")
      .insert({
        customer_name,
        customer_mobile: customer_mobile || null,
        customer_address: customer_address || null,
        substitution_date,
        billed_products,
        given_products,
        notes: notes || null,
        created_by: user.id,
      })
      .select()
      .single()

    if (subError) throw subError

    // Update available quantities in excess_stock
    for (const item of given_products) {
      if (!item.excess_stock_id) continue

      // Get current available quantity
      const { data: excessStock, error: fetchError } = await supabase
        .from("excess_stock")
        .select("available_quantity")
        .eq("id", item.excess_stock_id)
        .single()

      if (fetchError) {
        console.error(`Error fetching excess stock ${item.excess_stock_id}:`, fetchError)
        continue
      }

      // Update available quantity
      const newAvailable = excessStock.available_quantity - item.quantity

      const { error: updateError } = await supabase
        .from("excess_stock")
        .update({
          available_quantity: Math.max(0, newAvailable),
        })
        .eq("id", item.excess_stock_id)

      if (updateError) {
        console.error(`Error updating excess stock ${item.excess_stock_id}:`, updateError)
      }
    }

    return NextResponse.json(substitution)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
