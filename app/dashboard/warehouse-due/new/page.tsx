import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { WarehouseDueEnhancedForm } from "@/components/warehouse-due-enhanced-form"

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
    <div className="space-y-6 max-w-4xl">
      <div className="page-header">
        <h1 className="page-title">Warehouse Due / Shortage Entry</h1>
        <p className="page-description">Event-time entry for stock shortage after receiving</p>
      </div>

      <WarehouseDueEnhancedForm products={products || []} userId={user.id} />
    </div>
  )
}
