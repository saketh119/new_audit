import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { BillForm } from "@/components/bill-form"

export default async function EditBillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const [{ data: bill }, { data: billItems }, { data: products }] = await Promise.all([
    supabase.from("bills").select("*").eq("id", id).single(),
    supabase.from("bill_items").select("*, products(id, name, unit)").eq("bill_id", id),
    supabase.from("products").select("*").order("name"),
  ])

  if (!bill) {
    redirect("/dashboard/bills")
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-4xl font-extrabold text-slate-900">Edit Bill</h1>
        <p className="text-slate-600 mt-1">Modify bill details and items</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bill Details</CardTitle>
          <CardDescription>Update the bill information and items</CardDescription>
        </CardHeader>
        <CardContent>
          <BillForm products={products || []} userId={user.id} existingBill={bill} existingItems={billItems || []} />
        </CardContent>
      </Card>
    </div>
  )
}
