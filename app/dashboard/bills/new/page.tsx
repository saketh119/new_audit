import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { BillForm } from "@/components/bill-form"

export default async function NewBillPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: products } = await supabase.from("products").select("*").order("name")

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-4xl font-extrabold text-slate-900">Create Bill</h1>
        <p className="text-slate-600 mt-1">Create a new supplier bill with items</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bill Details</CardTitle>
          <CardDescription>Enter the bill information and add items</CardDescription>
        </CardHeader>
        <CardContent>
          <BillForm products={products || []} userId={user.id} />
        </CardContent>
      </Card>
    </div>
  )
}
