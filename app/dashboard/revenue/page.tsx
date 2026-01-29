import { createClient, createAdminClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { RevenueDetailsView } from "@/components/revenue-details-view"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChevronLeft } from "lucide-react"
import Link from "next/link"

export default async function RevenuePage() {
    const supabase = await createClient()
    const adminClient = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase

    const {
        data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
        redirect("/auth/login")
    }

    // Get finance metrics - Revenue from billed sales
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const { data: billedUnbilled } = await adminClient
        .from('unbilled_stock')
        .select('*')
        .in('status', ['billed', 'closed'])
        .gte('created_at', thirtyDaysAgo.toISOString())
        .order('created_at', { ascending: false })

    const { data: billedStaffUsage } = await adminClient
        .from('staff_usage')
        .select('*')
        .in('billing_status', ['BILLED', 'PARTIAL_BILLED'])
        .eq('status', 'approved')
        .or('return_status.is.null,return_status.neq.full_return')
        .gte('created_at', thirtyDaysAgo.toISOString())
        .order('created_at', { ascending: false })

    // Post-process staff usage to ensure we only count actual billed items in partial groups
    const validStaffUsage = (billedStaffUsage || []).filter(record => {
        // Double check return status (though query handles it)
        if (record.return_status === 'full_return') return false

        if (record.billing_status === 'PARTIAL_BILLED') {
            // For partial records, we must check the specific product's billing status
            // The record might contain a JSON `product_billing_details` that describes the whole group.
            // We need to verify if THIS specific product row was billed.
            if (record.product_billing_details && Array.isArray(record.product_billing_details)) {
                // Find detail for this specific product
                // Note: strict check on product_id
                const myDetail = record.product_billing_details.find((d: any) => d.product_id === record.product_id)
                if (myDetail) {
                    // Only include if THIS product has a billed quantity > 0
                    return (myDetail.quantity_billed && myDetail.quantity_billed > 0)
                }
            }

            // Fallback: Check invoice/reference if details missing (legacy or simple partials)
            const hasIdentifier = !!record.invoice_number || !!record.billing_reference
            const hasMethod = !!record.billing_method || !!record.recovery_method
            const hasAmount = (record.total_billed_amount && record.total_billed_amount > 0) || (record.total_paid_amount && record.total_paid_amount > 0)

            return hasIdentifier && hasMethod && hasAmount
        }
        return true
    })

    const { data: fulfilledDueStock } = await adminClient
        .from('customer_due_stock')
        .select('*')
        .or('status.eq.fully_fulfilled,and(remaining_value.eq.0,remaining_quantity.eq.0)')
        .gte('created_at', thirtyDaysAgo.toISOString())
        .order('created_at', { ascending: false })

    return (
        <div className="space-y-6">
            <div className="page-header">
                <div className="flex items-center gap-3 mb-4">
                    <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium">
                        <ChevronLeft className="h-4 w-4" />
                        Back to Dashboard
                    </Link>
                </div>
                <div>
                    <h1 className="page-title">Revenue Details</h1>
                    <p className="page-description">Billed records from all sales modules (Last 30 Days)</p>
                </div>
            </div>

            <RevenueDetailsView
                unbilledRecords={billedUnbilled || []}
                staffUsageRecords={validStaffUsage || []}
                dueStockRecords={fulfilledDueStock || []}
            />
        </div>
    )
}
