import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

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
    const { session_id, product_code, normal_shelf_qty, courier_qty, dynamic_adjustment_qty } = body

    // Build update object based on what fields are provided
    const updateData: any = {}
    if (normal_shelf_qty !== undefined) updateData.normal_shelf_qty = normal_shelf_qty
    if (courier_qty !== undefined) updateData.courier_qty = courier_qty
    if (dynamic_adjustment_qty !== undefined) updateData.dynamic_adjustment_qty = dynamic_adjustment_qty

    // Update product with physical count
    const { error: updateError } = await supabase
      .from("audit_session_products")
      .update(updateData)
      .eq("audit_session_id", session_id)
      .eq("product_code", product_code)

    if (updateError) {
      console.error("Update product error:", updateError)
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    // Auto-fetch stock data for this product
    const { error: fetchError } = await supabase.rpc("auto_fetch_stock_data", {
      p_session_id: session_id,
      p_product_code: product_code
    })

    if (fetchError) {
      console.error("Auto-fetch error:", fetchError)
      // Don't fail the request, just log the error
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Update product API error:", error)
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 })
  }
}
