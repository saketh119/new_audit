import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import Link from "next/link"
import { ProductsTable } from "@/components/products-table"
import { BulkUploadProducts } from "@/components/bulk-upload-products"

export const revalidate = 30 // Revalidate every 30 seconds

export default async function ProductsPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: products, error } = await supabase.from("products").select("*").order("name")

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Products</h1>
            <p className="page-description">Manage product inventory and pricing</p>
          </div>
          <Button asChild>
            <Link href="/dashboard/products/new">
              <Plus className="mr-2 h-4 w-4" />
              Add Product
            </Link>
          </Button>
        </div>
      </div>

      <BulkUploadProducts />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-slate-800">Product List</CardTitle>
          <CardDescription className="text-xs text-slate-500">View and manage all products</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {error ? (
            <div className="m-6 rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-800">
              Error loading data: {error.message}
            </div>
          ) : (
            <ProductsTable data={products || []} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
