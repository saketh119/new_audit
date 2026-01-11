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
    const currentSessionId = searchParams.get("current_id")
    const previousSessionId = searchParams.get("previous_id")

    if (!currentSessionId || !previousSessionId) {
      return NextResponse.json({ error: "Both session IDs required" }, { status: 400 })
    }

    const { data, error } = await supabase.rpc("get_audit_comparison", {
      p_current_session_id: currentSessionId,
      p_previous_session_id: previousSessionId
    })

    if (error) {
      console.error("Get comparison error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error("Comparison API error:", error)
    return NextResponse.json({ error: "Failed to get comparison" }, { status: 500 })
  }
}
