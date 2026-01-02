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
    const auditDate = searchParams.get("audit_date") || new Date().toISOString().split("T")[0]

    // Call the financial summary function
    const { data: summary, error } = await supabase.rpc("get_financial_summary", {
      p_audit_date: auditDate,
    })

    if (error) {
      console.error("Financial summary error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      data: summary?.[0] || null 
    })
  } catch (error) {
    console.error("Financial summary API error:", error)
    return NextResponse.json({ error: "Failed to get financial summary" }, { status: 500 })
  }
}
