import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { UnbilledStockFormEnhanced } from "@/components/unbilled-stock-form-enhanced"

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
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Unbilled Stock / Customer Due</h1>
        <p className="text-sm text-slate-600 mt-1">Record products given to customers without billing - auto-reflects in audit</p>
      </div>

      <UnbilledStockFormEnhanced products={products || []} customers={customers || []} userId={user.id} />
    </div>
  )
}
