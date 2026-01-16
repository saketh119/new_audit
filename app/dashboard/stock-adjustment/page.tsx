import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import type { Product, Staff } from "@/lib/types"
import { ExcessStockForm } from "@/components/excess-stock-form"
import { ProductSubstitutionForm } from "@/components/product-substitution-form"
import { StockAdjustmentTable } from "@/components/stock-adjustment-table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Package, RefreshCw } from "lucide-react"

export const revalidate = 0 // Disable caching for real-time updates

export default async function StockAdjustmentPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  // Fetch products
  const { data: products } = await supabase
    .from("products")
    .select("*")
    .order("name", { ascending: true })

  // Fetch staff
  const { data: staff } = await supabase
    .from("staff")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true })

  return (
    <div className="container mx-auto py-6 px-4 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Stock Adjustment</h1>
        <p className="text-slate-600">
          Manage excess stock and product substitutions
        </p>
      </div>

      <Tabs defaultValue="excess" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="excess" className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            Excess Stock
          </TabsTrigger>
          <TabsTrigger value="substitutions" className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4" />
            Product Substitutions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="excess" className="space-y-6">
          <ExcessStockForm
            products={(products || []) as Product[]}
            staff={(staff || []) as Staff[]}
            userId={user.id}
          />
          <Card>
            <CardHeader>
              <CardTitle>Excess Stock Records</CardTitle>
              <CardDescription>View and filter excess stock entries</CardDescription>
            </CardHeader>
            <CardContent>
              <StockAdjustmentTable />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="substitutions" className="space-y-6">
          <ProductSubstitutionForm
            products={(products || []) as Product[]}
            userId={user.id}
          />
          <Card>
            <CardHeader>
              <CardTitle>Substitution Records</CardTitle>
              <CardDescription>View and filter product substitutions</CardDescription>
            </CardHeader>
            <CardContent>
              <StockAdjustmentTable />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
