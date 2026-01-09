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

    const searchParams = request.nextUrl.searchParams
    const productId = searchParams.get("product_id")
    const limit = parseInt(searchParams.get("limit") || "10")

    if (!productId) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 })
    }

    const { data: history, error } = await supabase.rpc("get_product_audit_history", {
      p_product_id: productId,
      p_limit: limit,
    })

    if (error) {
      console.error("Get product audit history error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: history || [] })
  } catch (error) {
    console.error("Product audit history API error:", error)
    return NextResponse.json({ error: "Failed to fetch product audit history" }, { status: 500 })
  }
}
