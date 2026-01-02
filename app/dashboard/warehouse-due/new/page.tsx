import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { WarehouseDueForm } from "@/components/warehouse-due-form"

export default async function NewWarehouseDuePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: products } = await supabase.from("products").select("*").order("name")

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Add Expected Delivery</h1>
        <p className="text-slate-600 mt-1">Record items expected from warehouse</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Delivery Details</CardTitle>
          <CardDescription>Enter the details of the expected delivery</CardDescription>
        </CardHeader>
        <CardContent>
          <WarehouseDueForm products={products || []} userId={user.id} />
        </CardContent>
      </Card>
    </div>
  )
}
