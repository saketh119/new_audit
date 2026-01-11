import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { DynamicAdjustmentForm } from "@/components/dynamic-adjustment-form"

export default async function NewDynamicAdjustmentPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: products } = await supabase.from("products").select("*").order("name")

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="page-header">
        <h1 className="page-title">Dynamic / Billing Adjustment</h1>
        <p className="page-description">Event-time entry for stock adjustments</p>
      </div>

      <DynamicAdjustmentForm products={products || []} userId={user.id} />
    </div>
  )
}
