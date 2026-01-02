import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Check authentication
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const limit = parseInt(searchParams.get("limit") || "10")
    const year = searchParams.get("year")

    let query = supabase
      .from("audit_history")
      .select("*")
      .order("audit_date", { ascending: false })
      .limit(limit)

    if (year) {
      query = query.eq("financial_year", year)
    }

    const { data: audits, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: audits })
  } catch (error) {
    console.error("Audit history API error:", error)
    return NextResponse.json({ error: "Failed to fetch audit history" }, { status: 500 })
  }
}
