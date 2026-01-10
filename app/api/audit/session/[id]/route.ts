import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const sessionId = id

    // Get session details
    const { data: session, error: sessionError } = await supabase
      .from("audit_sessions")
      .select("*")
      .eq("id", sessionId)
      .single()

    if (sessionError) {
      return NextResponse.json({ error: sessionError.message }, { status: 500 })
    }

    // Get products
    const { data: products, error: productsError } = await supabase
      .from("audit_session_products")
      .select("*")
      .eq("audit_session_id", sessionId)
      .order("product_code")

    if (productsError) {
      return NextResponse.json({ error: productsError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      session,
      products: products || []
    })
  } catch (error) {
    console.error("Get session API error:", error)
    return NextResponse.json({ error: "Failed to get session" }, { status: 500 })
  }
}
