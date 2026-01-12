import { type NextRequest, NextResponse } from "next/server"
import { createClient, createAdminClient } from "@/lib/supabase/server"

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
    const auditId = id

    const { data: auditData, error } = await supabase.rpc("get_audit_details", {
      p_audit_id: auditId,
    })

    if (error) {
      console.error("Get audit details error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (!auditData || auditData.length === 0) {
      return NextResponse.json({ error: "Audit not found" }, { status: 404 })
    }

    const result = auditData[0]

    return NextResponse.json({
      success: true,
      data: {
        header: result.audit_header,
        products: result.product_details || [],
      },
    })
  } catch (error) {
    console.error("Audit details API error:", error)
    return NextResponse.json({ error: "Failed to fetch audit details" }, { status: 500 })
  }
}

// DELETE - Delete an audit
export async function DELETE(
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

    // Use admin client to bypass RLS for delete operations
    const adminClient = createAdminClient()

    // First delete audit_details (child records)
    const { error: detailsError } = await adminClient
      .from("audit_details")
      .delete()
      .eq("audit_id", id)

    if (detailsError) {
      console.error("Delete audit details error:", detailsError)
      return NextResponse.json({ error: detailsError.message }, { status: 500 })
    }

    // Then delete audit_history (parent record)
    const { error: historyError } = await adminClient
      .from("audit_history")
      .delete()
      .eq("id", id)

    if (historyError) {
      console.error("Delete audit history error:", historyError)
      return NextResponse.json({ error: historyError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: "Audit deleted successfully",
    })
  } catch (error) {
    console.error("Delete audit API error:", error)
    return NextResponse.json({ error: "Failed to delete audit" }, { status: 500 })
  }
}
