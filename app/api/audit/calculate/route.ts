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

    // Get audit date from query params
    const searchParams = request.nextUrl.searchParams
    const auditDate = searchParams.get("audit_date") || new Date().toISOString().split("T")[0]

    // Call the audit calculation function
    const { data: auditResults, error } = await supabase.rpc("calculate_audit_result", {
      p_audit_date: auditDate,
    })

    if (error) {
      console.error("Audit calculation error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      data: auditResults,
      audit_date: auditDate 
    })
  } catch (error) {
    console.error("Audit API error:", error)
    return NextResponse.json({ error: "Failed to calculate audit" }, { status: 500 })
  }
}
