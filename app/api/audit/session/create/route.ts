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
    const { audit_date, financial_year, audit_period } = body

    // Call function to create audit session
    const { data, error } = await supabase.rpc("start_audit_session", {
      p_audit_date: audit_date,
      p_financial_year: financial_year,
      p_audit_period: audit_period,
      p_created_by: user.id
    })

    if (error) {
      console.error("Start audit session error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, session_id: data })
  } catch (error) {
    console.error("Create audit session API error:", error)
    return NextResponse.json({ error: "Failed to create audit session" }, { status: 500 })
  }
}
