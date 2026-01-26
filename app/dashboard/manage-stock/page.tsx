import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { SimpleTabs } from "@/components/simple-tabs"
import { Package, Users, AlertCircle, Plus } from "lucide-react"
import { UnbilledStockComprehensiveTable } from "@/components/unbilled-stock-comprehensive-table"
import { StaffUsageComprehensiveTable } from "@/components/staff-usage-comprehensive-table"
import { ExpiredDamagedTable } from "@/components/expired-damaged-table"

export const revalidate = 0

export default async function ManageStockPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Fetch unbilled stock
  const { data: unbilledStock, error: unbilledError } = await supabase
    .from("unbilled_stock")
    .select(
      `
      *,
      unbilled_stock_products (
        id,
        product_id,
        product_name,
        product_code,
        quantity_given,
        quantity_sold,
        quantity_returned,
        unit_price,
        unit_mrp,
        total_value,
        potential_mrp_value
      ),
      unbilled_stock_payments (
        id,
        payment_mode,
        amount,
        payment_date,
        payment_reference,
        notes
      )
    `,
    )
    .order("created_at", { ascending: false })
    .limit(10000)

  // Fetch staff usage and role for permissions
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
  const { data: staffUsage, error: staffUsageError } = await supabase
    .from("staff_usage")
    .select(
      `
      *,
      products (
        id,
        name,
        category,
        unit
      )
    `,
    )
    .order("created_at", { ascending: false })
    .limit(10000)

  // Debug logging - check server console
  console.log("=== STAFF USAGE DEBUG ===")
  console.log("User ID:", user.id)
  console.log("Staff Usage Error:", staffUsageError)
  console.log("Staff Usage Count:", staffUsage?.length || 0)
  console.log("First record (if any):", staffUsage?.[0])
  console.log("=========================")

  // Fetch expired/damaged
  const { data: expiredDamaged, error: expDamError } = await supabase
    .from("expired_damaged_stock")
    .select(
      `
      *,
      products (
        id,
        name,
        category,
        unit,
        product_code
      )
    `,
    )
    .order("reported_date", { ascending: false })
    .limit(10000)

  const isManagerOrAdmin = profile ? ["admin", "manager"].includes(profile.role) : false

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Stock</h1>
          <p className="page-description">Track unbilled stock, staff usage, and near-expiry/expired/damaged goods - all entries affect audit calculations</p>
        </div>
      </div>

      <SimpleTabs
        tabs={[
          {
            key: "unbilled",
            label: (<><Package className="mr-2 h-4 w-4" /> Unbilled Stock</>),
            card: {
              title: "Unbilled Stock",
              description: "Stock received from supplier but invoice not yet recorded in billing",
              icon: <Package className="h-5 w-5" />,
            },
          },
          {
            key: "staff",
            label: (<><Users className="mr-2 h-4 w-4" /> Staff Usage</>),
            card: {
              title: "Staff Usage",
              description: "Products used by staff for demos, samples, or personal use with approval",
              icon: <Users className="h-5 w-5" />,
            },
          },
          {
            key: "expired",
            label: (<><AlertCircle className="mr-2 h-4 w-4" /> Near-Expiry / Expired / Damaged Products</>),
            card: {
              title: "Near-Expiry / Expired / Damaged Products",
              description: "Losses from near-expiry, expired products, damages, theft, or missing stock",
              icon: <AlertCircle className="h-5 w-5" />,
            },
          },
        ]}
        defaultActive="unbilled"
        initialMode="cards"
      >
        {/* Unbilled Stock */}
        <div className="space-y-6">
          <div className="action-bar">
            <p className="text-sm text-slate-500">Stock received but not yet entered in billing system</p>
            <Button asChild>
              <Link href="/dashboard/unbilled-stock/new">
                <Plus className="mr-2 h-4 w-4" /> Add Unbilled Stock
              </Link>
            </Button>
          </div>
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-medium text-slate-800">Unbilled Stock Records</CardTitle>
              <CardDescription className="text-sm">
                View and manage all unbilled stock entries
                {unbilledError && <span className="text-red-600 ml-2">Error loading data</span>}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <UnbilledStockComprehensiveTable data={unbilledStock || []} />
            </CardContent>
          </Card>
        </div>

        {/* Staff Usage */}
        <div className="space-y-6">
          <div className="action-bar">
            <p className="text-sm text-slate-500">Products used by staff - requires approval</p>
            <Button asChild>
              <Link href="/dashboard/staff-usage/new">
                <Plus className="mr-2 h-4 w-4" /> New Usage Request
              </Link>
            </Button>
          </div>
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-medium text-slate-800">Staff Usage Records</CardTitle>
              <CardDescription className="text-sm">
                View and manage staff product usage requests
                {staffUsageError && <span className="text-red-600 ml-2">Error loading data</span>}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <StaffUsageComprehensiveTable data={staffUsage || []} currentUserId={user.id} userRole={profile?.role || "staff"} />
            </CardContent>
          </Card>
        </div>

        {/* Expired & Damaged */}
        <div className="space-y-6">
          <div className="action-bar">
            <p className="text-sm text-slate-500">Report near-expiry, expired, damaged, stolen, or missing stock</p>
            <Button asChild>
              <Link href="/dashboard/expired-damaged/new">
                <Plus className="mr-2 h-4 w-4" /> Report Loss
              </Link>
            </Button>
          </div>
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-medium text-slate-800">Loss Records</CardTitle>
              <CardDescription className="text-sm">
                All near-expiry, expired, damaged, missing, and theft records
                {expDamError && <span className="text-red-600 ml-2">Error loading data</span>}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ExpiredDamagedTable data={expiredDamaged || []} isManager={isManagerOrAdmin} />
            </CardContent>
          </Card>
        </div>
      </SimpleTabs>
    </div>
  )
}
