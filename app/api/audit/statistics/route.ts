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
    const auditId = searchParams.get("audit_id")

    if (!auditId) {
      return NextResponse.json({ error: "Audit ID is required" }, { status: 400 })
    }

    const { data: stats, error } = await supabase.rpc("get_audit_statistics", {
      p_audit_id: auditId,
    })

    if (error) {
      console.error("Get audit statistics error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: stats?.[0] || null })
  } catch (error) {
    console.error("Audit statistics API error:", error)
    return NextResponse.json({ error: "Failed to fetch audit statistics" }, { status: 500 })
  }
}
