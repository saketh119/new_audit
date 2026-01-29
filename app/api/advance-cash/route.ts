import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export interface AdvanceCashDetail {
  id: string
  payer_name: string
  amount: number
  date: string
  module: "Unbilled Stock" | "Staff Usage" | "Customer Due"
  payer_mobile?: string | null
  reference?: string | null
}

export interface AdvanceCashSummary {
  total_advance_cash: number
  details: AdvanceCashDetail[]
}

// GET: Fetch all advance cash payments from unbilled_stock and staff_usage
export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const details: AdvanceCashDetail[] = []

    // Fetch advance payments from unbilled_stock
    const { data: unbilledAdvances, error: unbilledError } = await supabase
      .from("unbilled_stock")
      .select(`
        id,
        customer_name,
        customer_mobile,
        advance_amount,
        amount_paid,
        due_amount,
        created_at,
        reference_number
      `)
      .gt("advance_amount", 0)

      .order("created_at", { ascending: false })

    if (unbilledError && unbilledError.code !== "PGRST116") {
      console.error("Error fetching unbilled advances:", unbilledError)
    }

    // Add unbilled stock advances to details - only if no subsequent payments
    if (unbilledAdvances && unbilledAdvances.length > 0) {
      unbilledAdvances.forEach((advance) => {
        const amountPaid = parseFloat(String(advance.amount_paid)) || 0
        const advanceAmount = parseFloat(String(advance.advance_amount)) || 0

        // If amount_paid is less than or equal to advance_amount, it's just the initial advance
        if (amountPaid <= advanceAmount) {
          details.push({
            id: advance.id,
            payer_name: advance.customer_name || "Unknown Customer",
            amount: advanceAmount,
            date: advance.created_at,
            module: "Unbilled Stock",
            payer_mobile: advance.customer_mobile,
            reference: advance.reference_number,
          })
        }
      })
    }


    // Fetch advance payments from staff_usage
    const { data: staffAdvances, error: staffError } = await supabase
      .from("staff_usage")
      .select(`
        id,
        staff_name,
        phone_number,
        advance_amount,
        total_paid_amount,
        usage_date,
        created_at,
        reference_code
      `)
      .gt("advance_amount", 0)

      .order("created_at", { ascending: false })

    if (staffError && staffError.code !== "PGRST116") {
      console.error("Error fetching staff advances:", staffError)
    }

    // Add staff usage advances to details - only if no subsequent payments
    if (staffAdvances && staffAdvances.length > 0) {
      staffAdvances.forEach((advance) => {
        const totalPaid = parseFloat(String(advance.total_paid_amount)) || 0

        // If total_paid_amount is 0/null, it's just the initial advance
        if (!(totalPaid > 0)) {
          details.push({
            id: advance.id,
            payer_name: advance.staff_name || "Unknown Staff",
            amount: parseFloat(String(advance.advance_amount)) || 0,
            date: advance.usage_date || advance.created_at,
            module: "Staff Usage",
            payer_mobile: advance.phone_number,
            reference: advance.reference_code,
          })
        }
      })
    }


    // Calculate total advance cash
    const total_advance_cash = details.reduce((sum, detail) => sum + detail.amount, 0)

    // Sort by date (most recent first)
    details.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

    const summary: AdvanceCashSummary = {
      total_advance_cash,
      details,
    }

    return NextResponse.json({ data: summary })
  } catch (error: any) {
    console.error("Error fetching advance cash:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch advance cash" },
      { status: 500 }
    )
  }
}
