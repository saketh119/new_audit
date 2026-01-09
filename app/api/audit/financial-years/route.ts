import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET() {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { data: years, error } = await supabase.rpc("get_financial_years")

    if (error) {
      console.error("Get financial years error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: years || [] })
  } catch (error) {
    console.error("Financial years API error:", error)
    return NextResponse.json({ error: "Failed to fetch financial years" }, { status: 500 })
  }
}
