import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

/**
 * POST /api/unbilled-stock/settle
 * Records settlement for unbilled stock (partial or full billing)
 */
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
      unbilled_id,
      settlement_type,
      amount_settled,
      quantity_settled,
      payment_mode,
      payment_reference,
      billing_reference,
      notes,
    } = body

    // Validate required fields
    if (!unbilled_id || !settlement_type || amount_settled === undefined) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Call the PostgreSQL function to record settlement
    const { data, error } = await supabase.rpc("record_unbilled_settlement", {
      p_unbilled_id: unbilled_id,
      p_settlement_type: settlement_type,
      p_amount_settled: amount_settled,
      p_quantity_settled: quantity_settled || null,
      p_payment_mode: payment_mode || null,
      p_payment_reference: payment_reference || null,
      p_billing_reference: billing_reference || null,
      p_notes: notes || null,
      p_user_id: user.id,
    })

    if (error) {
      console.error("Settlement error:", error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      data,
      message: "Settlement recorded successfully",
    })
  } catch (error: any) {
    console.error("API error:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

/**
 * GET /api/unbilled-stock/settle?unbilled_id=xxx
 * Get settlement history for an unbilled stock entry
 */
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
    const unbilled_id = searchParams.get("unbilled_id")

    if (!unbilled_id) {
      return NextResponse.json({ error: "unbilled_id is required" }, { status: 400 })
    }

    // Get settlement history
    const { data: history, error } = await supabase
      .from("unbilled_settlement_history")
      .select("*")
      .eq("unbilled_stock_id", unbilled_id)
      .order("settlement_date", { ascending: false })

    if (error) {
      console.error("Error fetching history:", error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ history })
  } catch (error: any) {
    console.error("API error:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
