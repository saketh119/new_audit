import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { UnbilledStockForm } from "@/components/unbilled-stock-form"

export default async function NewUnbilledStockPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: products } = await supabase.from("products").select("*").order("name")
  const { data: customers } = await supabase.from("customers").select("id, name, mobile_number").order("name")

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Add Unbilled Stock</h1>
        <p className="text-sm text-slate-600 mt-1">Record stock received from supplier but not yet billed</p>
      </div>

      <UnbilledStockForm products={products || []} customers={customers || []} userId={user.id} />
    </div>
  )
}
