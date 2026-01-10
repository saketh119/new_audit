import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { UnbilledStockEnhancedForm } from "@/components/unbilled-stock-enhanced-form"

export default async function NewUnbilledStockPage() {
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
        <h1 className="text-4xl font-extrabold text-slate-900">💼 Add Unbilled Stock / Customer Due</h1>
        <p className="text-slate-600 mt-1">Event-time entry for stock given without bill</p>
      </div>

      <UnbilledStockEnhancedForm products={products || []} userId={user.id} />
    </div>
  )
}
