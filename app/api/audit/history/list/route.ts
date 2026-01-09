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
    const fromDate = searchParams.get("from_date")
    const toDate = searchParams.get("to_date")
    const financialYear = searchParams.get("financial_year")
    const productId = searchParams.get("product_id")

    const { data: audits, error } = await supabase.rpc("get_audit_history", {
      p_from_date: fromDate,
      p_to_date: toDate,
      p_financial_year: financialYear,
      p_product_id: productId,
    })

    if (error) {
      console.error("Get audit history error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: audits })
  } catch (error) {
    console.error("Audit history API error:", error)
    return NextResponse.json({ error: "Failed to fetch audit history" }, { status: 500 })
  }
}
