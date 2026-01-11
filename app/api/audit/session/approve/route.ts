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
    const { session_id, approval_level, notes } = body

    // First submit the audit
    const { error: submitError } = await supabase
      .from("audit_sessions")
      .update({ status: "submitted", submitted_at: new Date().toISOString() })
      .eq("id", session_id)

    if (submitError) {
      return NextResponse.json({ error: submitError.message }, { status: 500 })
    }

    // Then approve it
    const { data, error } = await supabase.rpc("approve_audit_session", {
      p_session_id: session_id,
      p_approved_by: user.id,
      p_approval_level: approval_level || "manager",
      p_notes: notes
    })

    if (error) {
      console.error("Approve audit error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Approve audit API error:", error)
    return NextResponse.json({ error: "Failed to approve audit" }, { status: 500 })
  }
}
