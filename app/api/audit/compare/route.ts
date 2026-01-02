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
    const { current_audit_id, previous_audit_id } = body

    if (!current_audit_id || !previous_audit_id) {
      return NextResponse.json({ error: "Missing audit IDs" }, { status: 400 })
    }

    // Call the compare audits function
    const { data: comparison, error } = await supabase.rpc("compare_audits", {
      p_current_audit_id: current_audit_id,
      p_previous_audit_id: previous_audit_id,
    })

    if (error) {
      console.error("Compare audits error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: comparison })
  } catch (error) {
    console.error("Compare API error:", error)
    return NextResponse.json({ error: "Failed to compare audits" }, { status: 500 })
  }
}
