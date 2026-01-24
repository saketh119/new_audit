import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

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

    const {
      amount_paid,
      payment_date,
      payment_mode,
      reference_number,
      notes,
      is_full_payment,
      item_ids,
    } = body

    const idsToUpdate = item_ids && Array.isArray(item_ids) && item_ids.length > 0
      ? item_ids
      : [id]

    // Get current staff usage record (from any of the IDs to get aggregate status)
    const { data: staffUsage, error: fetchError } = await supabase
      .from("staff_usage")
      .select("*")
      .eq("id", idsToUpdate[0])
      .single()

    if (fetchError || !staffUsage) {
      return NextResponse.json(
        { message: "Staff usage record not found" },
        { status: 404 }
      )
    }

    // Calculate new totals
    const newTotalPaid = (staffUsage.total_paid_amount || 0) + amount_paid
    const finalBill = staffUsage.final_bill_amount || 0
    const newRemainingDue = Math.max(0, finalBill - newTotalPaid)

    // Determine payment status
    let paymentStatus = "pending"
    if (newTotalPaid >= finalBill) {
      paymentStatus = "completed"
    } else if (newTotalPaid > 0) {
      paymentStatus = "partial"
    }

    // Build payment history
    const paymentHistory = staffUsage.payment_history || []
    paymentHistory.push({
      amount_paid,
      payment_date,
      payment_mode,
      reference_number: reference_number || null,
      notes: notes || null,
      recorded_at: new Date().toISOString(),
    })

    // Update staff_usage records
    const { data: updated, error: updateError } = await supabase
      .from("staff_usage")
      .update({
        total_paid_amount: newTotalPaid,
        payment_status: paymentStatus,
        payment_history: paymentHistory,
        last_payment_date: new Date(payment_date),
      })
      .in("id", idsToUpdate)
      .select()

    if (updateError) {
      console.error("Supabase update error:", updateError)
      return NextResponse.json(
        { message: updateError.message || "Failed to record payment" },
        { status: 400 }
      )
    }

    // Create payment record in audit table
    await supabase.from("staff_usage_payments").insert({
      staff_usage_id: id,
      amount_paid,
      payment_date: new Date(payment_date),
      payment_mode,
      reference_number: reference_number || null,
      notes: notes || null,
      recorded_by: user.email,
    })

    revalidatePath("/dashboard/manage-stock")

    return NextResponse.json(
      {
        data: updated,
        message: is_full_payment
          ? "Payment recorded - Account fully paid!"
          : "Payment recorded successfully"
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
