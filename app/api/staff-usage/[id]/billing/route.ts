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
      billing_status,
      invoice_number,
      billed_at,
      product_billing_details, // Array of product-level billing info
      item_ids // Array of all item IDs in the group
    } = body

    // Get all IDs to update (use item_ids if provided, otherwise just the single id)
    const idsToUpdate: string[] = item_ids && Array.isArray(item_ids) && item_ids.length > 0
      ? item_ids
      : [id]


    // Validate billing status (new values: BILLED, PARTIAL_BILLED)
    if (!["BILLED", "PARTIAL_BILLED", "billed", "deducted"].includes(billing_status)) {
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

    // Calculate totals based on product billing details
    let totalBilledAmount = 0
    let totalReturnedValue = 0

    if (product_billing_details && Array.isArray(product_billing_details)) {
      totalBilledAmount = product_billing_details.reduce(
        (sum: number, item: any) => sum + (item.billed_amount || 0),
        0
      )
      totalReturnedValue = product_billing_details.reduce(
        (sum: number, item: any) => sum + (item.returned_value || 0),
        0
      )
    }

    // Update staff_usage record with new billing status
    const updateData: any = {
      billing_status: billing_status === "billed" || billing_status === "deducted"
        ? "BILLED"
        : billing_status,
      billed_date: billing_status === "BILLED" || billing_status === "billed"
        ? new Date().toISOString()
        : null,
      billing_method: billing_status === "deducted" ? "deducted" : (billing_status === "billed" ? "paid" : null),
      billed_at: billed_at ? new Date(billed_at) : new Date().toISOString(),
    }

    // For BILLED status, invoice number is mandatory
    if ((billing_status === "BILLED" || billing_status === "billed") && invoice_number) {
      updateData.invoice_number = invoice_number
    }

    // Add product billing details if provided
    if (product_billing_details) {
      updateData.product_billing_details = product_billing_details
      updateData.total_billed_amount = totalBilledAmount
      updateData.total_returned_value = totalReturnedValue

      // Recalculate final bill amount
      const totalValue = staffUsage.total_value || 0
      const advanceAmount = staffUsage.advance_amount || 0
      const finalBill = totalValue - totalReturnedValue - advanceAmount
      const remainingDue = finalBill - totalBilledAmount

      updateData.final_bill_amount = Math.max(0, finalBill)
      updateData.remaining_due = remainingDue
    }

    const { data: updated, error } = await supabase
      .from("staff_usage")
      .update(updateData)
      .in("id", idsToUpdate)
      .select()

    if (error) {
      console.error("Supabase error:", error)
      return NextResponse.json(
        { message: error.message || "Failed to update billing status" },
        { status: 400 }
      )
    }

    // If billing status is "deducted", create a deduction record (skip if one already exists)
    if (billing_status === "deducted" && staffUsage.staff_id) {
      const { data: existingDeduction } = await supabase
        .from("staff_usage_deductions")
        .select("id")
        .eq("staff_usage_id", id)
        .eq("status", "pending")
        .maybeSingle()

      if (!existingDeduction) {
        const finalBill = staffUsage.final_bill_amount || staffUsage.total_value || 0
        const paidAmount = staffUsage.total_paid_amount || 0
        const deductionAmount = Math.max(0, finalBill - paidAmount) // Use remaining due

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
        }

        // Log the deduction intent for audit/visibility
        const productNames = Array.isArray(staffUsage.product_billing_details)
          ? staffUsage.product_billing_details.map((p: any) => p.product_name || p.name).filter(Boolean)
          : staffUsage.products?.name
            ? [staffUsage.products.name]
            : []

        const { error: logError } = await supabase
          .from("staff_usage_deduction_log")
          .insert({
            staff_usage_id: id,
            staff_id: staffUsage.staff_id,
            reference_code: (staffUsage as any).reference_code || null,
            product_names: productNames.length ? productNames : null,
            deduction_amount: deductionAmount,
            source: "billing_deduction",
            created_by: user.id,
          })

        if (logError) {
          console.error("Deduction log error:", logError)
        }
      }
    }

    const statusMessage =
      billing_status === "BILLED" || billing_status === "billed"
        ? "Marked as billed successfully"
        : billing_status === "PARTIAL_BILLED"
          ? "Partial billing recorded successfully"
          : "Marked for salary deduction successfully"

    revalidatePath("/dashboard/manage-stock")

    return NextResponse.json(
      {
        data: updated,
        message: statusMessage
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
