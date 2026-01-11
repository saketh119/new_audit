import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ClosingStockForm } from "@/components/closing-stock-form"

export default async function NewClosingStockPage() {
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
        <h1 className="text-4xl font-extrabold text-slate-900">Record Closing Stock</h1>
        <p className="text-slate-600 mt-1">Enter closing stock count for products</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Closing Stock Details</CardTitle>
          <CardDescription>Record the end-of-day stock count</CardDescription>
        </CardHeader>
        <CardContent>
          <ClosingStockForm products={products || []} userId={user.id} />
        </CardContent>
      </Card>
    </div>
  )
}
