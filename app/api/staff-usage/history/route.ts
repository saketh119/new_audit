import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      )
    }

    const searchParams = request.nextUrl.searchParams
    const staffName = searchParams.get("staffName")
    const staffId = searchParams.get("staffId")

    if (!staffName && !staffId) {
      return NextResponse.json(
        { message: "Please provide staffName or staffId parameter" },
        { status: 400 }
      )
    }

    // Build query
    let query = supabase
      .from("staff_usage")
      .select(`
        *,
        products (
          id,
          name,
          category,
          unit
        )
      `)
      .order("usage_date", { ascending: false })

    // Filter by staff name or ID
    if (staffId) {
      query = query.eq("staff_id", staffId)
    } else if (staffName) {
      query = query.ilike("staff_name", `%${staffName}%`)
    }

    const { data: usageRecords, error } = await query

    if (error) {
      console.error("Database error:", error)
      return NextResponse.json(
        { message: "Failed to fetch staff usage history" },
        { status: 500 }
      )
    }

    if (!usageRecords || usageRecords.length === 0) {
      return NextResponse.json({
        staff_name: staffName,
        staff_id: staffId,
        total_records: 0,
        usage_history: [],
        total_usage_value: 0,
        total_billed_amount: 0,
        total_pending_amount: 0,
        total_advance_received: 0,
        total_returned_value: 0,
        final_balance: 0,
        status_breakdown: {
          BILLED: 0,
          PENDING: 0,
          PARTIAL_BILLED: 0,
          RETURN: 0,
        },
      })
    }

    // Calculate aggregated values
    const totalUsageValue = usageRecords.reduce(
      (sum, record) => sum + (record.total_value || 0),
      0
    )

    // For group-level totals, we need to avoid double-counting records in the same group
    const seenGroupIds = new Set<string>()
    let totalBilledAmount = 0
    let totalAdvanceReceived = 0
    let totalReturnedValue = 0
    let totalPaidAmount = 0

    usageRecords.forEach(record => {
      // Group by reference_code (best) or a combination of staff, date, and recovery method
      const groupKey = record.reference_code ||
        `${record.staff_id}-${record.usage_date}-${record.recovery_method || 'none'}`

      if (!seenGroupIds.has(groupKey)) {
        seenGroupIds.add(groupKey)
        totalBilledAmount += (record.total_billed_amount || 0)
        totalAdvanceReceived += (record.advance_amount || 0)
        totalReturnedValue += (record.total_returned_value || record.total_return_value || 0)
        totalPaidAmount += (record.total_paid_amount || 0)
      }
    })

    // For pending amount, we can sum the specific rows that are pending
    const totalPendingAmount = usageRecords
      .filter(r => r.billing_status === "PENDING" || !r.billing_status)
      .reduce((sum, record) => sum + (record.total_value || 0), 0)

    // Calculate final balance (what staff owes or should receive)
    // Formula: Total Value - Returns - Billed (Deducted) - Paid (Cash) - Advance
    const finalBalance =
      totalUsageValue -
      totalReturnedValue -
      totalBilledAmount -
      totalPaidAmount -
      totalAdvanceReceived

    // Status breakdown
    const statusBreakdown = {
      BILLED: usageRecords.filter(r => r.billing_status === "BILLED").length,
      PENDING: usageRecords.filter(r => r.billing_status === "PENDING" || !r.billing_status).length,
      PARTIAL_BILLED: usageRecords.filter(r => r.billing_status === "PARTIAL_BILLED").length,
      RETURN: usageRecords.filter(r => r.billing_status === "RETURN").length,
    }

    // Format usage history with product details
    const usageHistory = usageRecords.map(record => ({
      id: record.id,
      usage_date: record.usage_date,
      stock_taken_date: record.stock_taken_date || record.usage_date,
      product_name: record.products?.name || "Unknown Product",
      product_category: record.products?.category || null,
      quantity: record.quantity,
      unit_price: record.unit_price,
      total_value: record.total_value,
      billing_status: record.billing_status || "PENDING",
      billed_date: record.billed_date,
      invoice_number: record.invoice_number,
      advance_amount: record.advance_amount,
      total_billed_amount: record.total_billed_amount,
      total_returned_value: record.total_returned_value || record.total_return_value,
      remaining_due: record.remaining_due,
      purpose: record.purpose,
      notes: record.notes,
      product_billing_details: record.product_billing_details,
    }))

    return NextResponse.json({
      staff_name: usageRecords[0]?.staff_name || staffName,
      staff_id: usageRecords[0]?.staff_id || staffId,
      staff_mobile: usageRecords[0]?.staff_mobile,
      total_records: usageRecords.length,
      usage_history: usageHistory,
      summary: {
        total_usage_value: totalUsageValue,
        total_billed_amount: totalBilledAmount,
        total_pending_amount: totalPendingAmount,
        total_advance_received: totalAdvanceReceived,
        total_returned_value: totalReturnedValue,
        final_balance: finalBalance,
        balance_type: finalBalance > 0 ? "due_from_staff" : finalBalance < 0 ? "refund_to_staff" : "settled",
      },
      status_breakdown: statusBreakdown,
    })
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
