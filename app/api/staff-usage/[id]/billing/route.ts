import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { billing_status, invoice_number, billed_at } = body

    // Validate billing status
    if (!["billed", "deducted"].includes(billing_status)) {
      return NextResponse.json(
        { message: "Invalid billing status" },
        { status: 400 }
      )
    }

    // First, fetch the staff_usage record to get details
    const { data: staffUsage, error: fetchError } = await supabase
      .from("staff_usage")
      .select("*, products(name)")
      .eq("id", id)
      .single()

    if (fetchError || !staffUsage) {
      console.error("Fetch error:", fetchError)
      return NextResponse.json(
        { message: "Staff usage record not found" },
        { status: 404 }
      )
    }

    // Update staff_usage record
    const updateData: any = {
      salary_deduction_status: billing_status,
      billed_at: new Date(billed_at),
    }

    if (billing_status === "billed" && invoice_number) {
      updateData.invoice_number = invoice_number
    }

    const { data: updated, error } = await supabase
      .from("staff_usage")
      .update(updateData)
      .eq("id", id)
      .select()

    if (error) {
      console.error("Supabase error:", error)
      return NextResponse.json(
        { message: error.message || "Failed to update billing status" },
        { status: 400 }
      )
    }

    // If billing status is "deducted", create a deduction record
    if (billing_status === "deducted" && staffUsage.staff_id) {
      const deductionAmount = staffUsage.final_bill_amount || staffUsage.total_value || 0
      
      const { error: deductionError } = await supabase
        .from("staff_usage_deductions")
        .insert({
          staff_id: staffUsage.staff_id,
          staff_usage_id: id,
          deduction_amount: deductionAmount,
          deduction_date: new Date().toISOString().split('T')[0],
          status: "pending",
          created_by: user.id,
        })

      if (deductionError) {
        console.error("Deduction record error:", deductionError)
        // Don't fail the entire operation, just log the error
        // The billing status is already updated
      }
    }

    return NextResponse.json(
      {
        data: updated,
        message: billing_status === "billed"
          ? "Marked as billed successfully"
          : "Marked for salary deduction successfully"
      },
      { status: 200 }
    )
  } catch (error) {
    console.error("API error:", error)
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    )
  }
}
