import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { SimpleTabs } from "@/components/simple-tabs"
import { Package, Users, AlertCircle, Plus } from "lucide-react"
import { UnbilledStockTable } from "@/components/unbilled-stock-table"
import { StaffUsageTable } from "@/components/staff-usage-table"
import { ExpiredDamagedTable } from "@/components/expired-damaged-table"

export const revalidate = 30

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
      products (
        id,
        name,
        category,
        unit
      )
    `,
    )
    .order("created_at", { ascending: false })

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

  const isManagerOrAdmin = profile ? ["admin", "manager"].includes(profile.role) : false

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Stock</h1>
          <p className="page-description">Access unbilled stock, staff usage, and expired/damaged records</p>
        </div>
      </div>

      <SimpleTabs
        tabs={[
              {
                key: "unbilled",
                label: (<><Package className="mr-2 h-4 w-4" /> Unbilled Stock</>),
                card: {
                  title: "Unbilled Stock",
                  description: "Track stock received but not yet billed",
                  icon: <Package className="h-5 w-5" />,
                },
              },
              {
                key: "staff",
                label: (<><Users className="mr-2 h-4 w-4" /> Staff Usage</>),
                card: {
                  title: "Staff Usage",
                  description: "Track and approve staff product usage",
                  icon: <Users className="h-5 w-5" />,
                },
              },
              {
                key: "expired",
                label: (<><AlertCircle className="mr-2 h-4 w-4" /> Expired/Damaged</>),
                card: {
                  title: "Expired/Damaged",
                  description: "Report and review losses from expiry or damage",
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
            <p className="text-sm text-slate-500">Track stock received but not yet billed</p>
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
              <UnbilledStockTable data={unbilledStock || []} />
            </CardContent>
          </Card>
        </div>

        {/* Staff Usage */}
        <div className="space-y-6">
          <div className="action-bar">
            <p className="text-sm text-slate-500">Track and approve staff product usage</p>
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
              <StaffUsageTable data={staffUsage || []} currentUserId={user.id} userRole={profile?.role || "staff"} />
            </CardContent>
          </Card>
        </div>

        {/* Expired & Damaged */}
        <div className="space-y-6">
          <div className="action-bar">
            <p className="text-sm text-slate-500">Track losses due to expiry, damage, theft, or missing items</p>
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
                All expired, damaged, missing, and theft records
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
