import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Check authentication
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { audit_date, financial_year, audit_period } = body

    if (!audit_date || !financial_year || !audit_period) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Call the save audit snapshot function
    const { data: auditId, error } = await supabase.rpc("save_audit_snapshot", {
      p_audit_date: audit_date,
      p_financial_year: financial_year,
      p_audit_period: audit_period,
      p_created_by: user.id,
    })

    if (error) {
      console.error("Save audit error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      audit_id: auditId,
      message: "Audit snapshot saved successfully" 
    })
  } catch (error) {
    console.error("Save audit API error:", error)
    return NextResponse.json({ error: "Failed to save audit" }, { status: 500 })
  }
}
