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
    const { audit_date, financial_year, audit_period, physical_quantities, notes } = body

    if (!audit_date || !financial_year || !audit_period || !physical_quantities) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    if (!Array.isArray(physical_quantities) || physical_quantities.length === 0) {
      return NextResponse.json({ error: "Physical quantities must be a non-empty array" }, { status: 400 })
    }

    const { data: auditId, error } = await supabase.rpc("start_new_audit", {
      p_audit_date: audit_date,
      p_financial_year: financial_year,
      p_audit_period: audit_period,
      p_physical_quantities: physical_quantities,
      p_created_by: user.id,
      p_notes: notes || null,
    })

    if (error) {
      console.error("Start audit error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      audit_id: auditId,
      message: "Audit completed successfully",
    })
  } catch (error) {
    console.error("Start audit API error:", error)
    return NextResponse.json({ error: "Failed to start audit" }, { status: 500 })
  }
}
