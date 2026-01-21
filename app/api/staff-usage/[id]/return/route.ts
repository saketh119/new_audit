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

    const {
      returned_items,
      total_return_value,
      return_status,
      return_notes,
      return_date,
      product_billing_details, // Updated product-level details with returns
    } = body

    // Fetch current staff_usage record
    const { data: staffUsage, error: fetchError } = await supabase
      .from("staff_usage")
      .select("*")
      .eq("id", id)
      .single()

    if (fetchError || !staffUsage) {
      return NextResponse.json(
        { message: "Staff usage record not found" },
        { status: 404 }
      )
    }

    // Determine new billing status based on return
    let newBillingStatus = staffUsage.billing_status || "PENDING"
    
    // If all products returned, status becomes RETURN
    const allReturned = product_billing_details?.every(
      (item: any) => item.quantity_returned === item.quantity_taken
    )
    
    // If some products billed and some returned, status becomes PARTIAL_BILLED
    const someBilled = product_billing_details?.some((item: any) => item.quantity_billed > 0)
    const someReturned = product_billing_details?.some((item: any) => item.quantity_returned > 0)
    
    if (allReturned) {
      newBillingStatus = "RETURN"
    } else if (someBilled && someReturned) {
      newBillingStatus = "PARTIAL_BILLED"
    }

    // Calculate final amounts
    const finalBill = await calculateFinalBill(supabase, id, total_return_value)
    const remainingDue = await calculateRemainingDue(supabase, id, total_return_value)

    // Update staff_usage record
    const updateData: any = {
      return_status,
      returned_items,
      total_return_value,
      return_date,
      return_notes,
      billing_status: newBillingStatus,
      final_bill_amount: finalBill,
      remaining_due: remainingDue,
    }

    // Add product billing details if provided
    if (product_billing_details) {
      updateData.product_billing_details = product_billing_details
      updateData.total_returned_value = total_return_value
    }

    const { data: updated, error } = await supabase
      .from("staff_usage")
      .update(updateData)
      .eq("id", id)
      .select()

    if (error) {
      console.error("Supabase error:", error)
      return NextResponse.json(
        { message: error.message || "Failed to process return" },
        { status: 400 }
      )
    }

    // Create return record in audit table
    await supabase.from("staff_usage_returns").insert({
      staff_usage_id: id,
      quantity_returned: returned_items.reduce(
        (sum: number, item: any) => sum + item.quantity_returned,
        0
      ),
      return_value: total_return_value,
      return_date: new Date(return_date),
      return_reason: return_notes,
      notes: return_notes,
      recorded_by: user.email,
    })

    return NextResponse.json(
      { data: updated, message: "Return processed successfully" },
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

async function calculateFinalBill(
  supabase: any,
  staffUsageId: string,
  returnValue: number
): Promise<number> {
  const { data } = await supabase
    .from("staff_usage")
    .select("total_value, advance_amount")
    .eq("id", staffUsageId)
    .single()

  if (!data) return 0

  const bill = data.total_value || 0
  const advance = data.advance_amount || 0
  const finalBill = Math.max(0, bill - returnValue - advance)

  return finalBill
}

async function calculateRemainingDue(
  supabase: any,
  staffUsageId: string,
  returnValue: number
): Promise<number> {
  const { data } = await supabase
    .from("staff_usage")
    .select("total_value, advance_amount, total_paid_amount")
    .eq("id", staffUsageId)
    .single()

  if (!data) return 0

  const bill = data.total_value || 0
  const advance = data.advance_amount || 0
  const paid = data.total_paid_amount || 0
  const finalBill = Math.max(0, bill - returnValue - advance)
  const remaining = Math.max(0, finalBill - paid)

  return remaining
}
