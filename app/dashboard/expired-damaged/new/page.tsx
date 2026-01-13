import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { NearExpiryExpiredDamagedFormEnhanced } from "@/components/near-expiry-expired-damaged-form-enhanced"

export default async function NewNearExpiryExpiredDamagedPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Get user role and name
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single()

  const { data: products } = await supabase.from("products").select("*").order("name")

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="page-header">
        <h1 className="page-title">Near-Expiry / Expired / Damaged Products</h1>
        <p className="page-description">Record non-sellable stock with automatic audit integration</p>
      </div>

      <NearExpiryExpiredDamagedFormEnhanced
        products={products || []} 
        userId={user.id}
        userRole={profile?.role || "staff"}
        userName={profile?.full_name || "Unknown User"}
      />
    </div>
  )
}
