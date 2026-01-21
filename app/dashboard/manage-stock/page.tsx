import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { SimpleTabs } from "@/components/simple-tabs"
import { Package, Users, AlertCircle, Plus, Info } from "lucide-react"
import { UnbilledStockComprehensiveTable } from "@/components/unbilled-stock-comprehensive-table"
import { StaffUsageComprehensiveTable } from "@/components/staff-usage-comprehensive-table"
import { ExpiredDamagedTable } from "@/components/expired-damaged-table"

export const revalidate = 0

// Page explanation component for clarity
function PageExplanation({ title, description }: { title: string; description: string }) {
  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-lg p-4 mb-6">
      <div className="flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
        <div>
          <h3 className="font-semibold text-blue-900">{title}</h3>
          <p className="text-sm text-blue-700 mt-1">{description}</p>
        </div>
      </div>
    </div>
  )
}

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

      <PageExplanation 
        title="What is Manage Stock?"
        description="This section tracks stock that exists but hasn't been billed yet (Unbilled Stock), products used by staff for samples/demos (Staff Usage), and any losses from near-expiry, expiry, damage, theft, or missing items (Near-Expiry / Expired / Damaged Products). All entries here are automatically included in your stock audit calculations."
      />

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
          <PageExplanation 
            title="Unbilled Stock"
            description="Record stock that you have physically received from Vestige but the invoice/bill hasn't been entered into your billing system yet. This stock is part of your physical inventory and will be counted during audit."
          />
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
          <PageExplanation 
            title="Staff Usage"
            description="Record products taken by staff for personal use, customer demos, or samples. Entries require manager approval. Approved usage is treated as a legitimate stock reduction during audit calculations."
          />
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
          <PageExplanation 
            title="Near-Expiry / Expired / Damaged Products"
            description="Report any stock losses including near-expiry, expired products, damaged goods, theft, or items that went missing. These entries are recorded as losses in audit and help explain discrepancies between expected and actual stock."
          />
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
