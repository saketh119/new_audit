import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, FileDown, Upload } from "lucide-react"
import Link from "next/link"
import { ExpiredDamagedTable } from "@/components/expired-damaged-table"
import { formatINR } from "@/lib/currency"

export const revalidate = 30

export default async function ExpiredDamagedPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Check user role
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  const isManagerOrAdmin = profile ? ["admin", "manager"].includes(profile.role) : false

  const { data: items, error } = await supabase
    .from("expired_damaged_stock")
    .select(`
      *,
      products (
        id,
        name,
        category,
        unit,
        product_code
      )
    `)
    .order("reported_date", { ascending: false })

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Near-Expiry / Expired / Damaged Products</h1>
            <p className="page-description">Track and manage non-sellable stock with automatic audit integration</p>
            {!isManagerOrAdmin && (
              <p className="text-sm text-amber-600 mt-2">Note: Only managers can approve/reject entries</p>
            )}
          </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Upload className="mr-2 h-4 w-4" />
            Import CSV
          </Button>
          <Button variant="outline" size="sm">
            <FileDown className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button asChild className="bg-red-600 hover:bg-red-700">
            <Link href="/dashboard/expired-damaged/new">
              <Plus className="mr-2 h-4 w-4" />
              Report Loss / Damage
            </Link>
          </Button>
        </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        {[
          { key: "near_expiry", label: "Near Expiry", color: "amber" },
          { key: "expired", label: "Expired", color: "red" },
          { key: "physical_damage_courier", label: "Damaged (Courier)", color: "red" },
          { key: "physical_damage_store", label: "Damaged (Store)", color: "red" }
        ].map(({ key, label, color }) => {
          const typeItems = items?.filter((item) => item.damage_type === key) || []
          const totalValue = typeItems.reduce((sum, item) => sum + item.loss_value, 0)
          const colorClass = color === "amber" ? "text-amber-600" : "text-red-600"
          
          return (
            <Card key={key}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">
                  {label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-medium ${colorClass}`}>{formatINR(totalValue)}</div>
                <p className="text-xs text-slate-400 mt-1">{typeItems.length} items</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-semibold text-slate-800">Product Loss Records</CardTitle>
          <CardDescription>All near-expiry, expired, and damaged product entries</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">
              Error loading data: {error.message}
            </div>
          ) : (
            <ExpiredDamagedTable data={items || []} isManager={isManagerOrAdmin} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
