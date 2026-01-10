import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { LossDamageForm } from "@/components/loss-damage-form"

export default async function NewExpiredDamagedPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Get user role
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  const { data: products } = await supabase.from("products").select("*").order("name")

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="page-header">
        <h1 className="page-title">Report Loss / Damage</h1>
        <p className="page-description">Manager/Owner only - Enter with CCTV or physical proof</p>
      </div>

      <LossDamageForm 
        products={products || []} 
        userId={user.id}
        userRole={profile?.role || "staff"}
      />
    </div>
  )
}
