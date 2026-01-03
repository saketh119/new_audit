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

    // Get summary stats for customer due stock
    const { data: summary, error: summaryError } = await supabase
      .rpc("get_customer_due_stock_summary")

    if (summaryError) {
      return NextResponse.json({ error: summaryError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: summary?.[0] || {} })
  } catch (error) {
    console.error("Due stock summary error:", error)
    return NextResponse.json({ error: "Failed to fetch summary" }, { status: 500 })
  }
}
