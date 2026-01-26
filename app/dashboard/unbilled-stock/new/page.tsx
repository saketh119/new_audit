import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { UnbilledStockPosForm } from "@/components/unbilled-stock-pos-form"

export default async function NewUnbilledStockPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: products } = await supabase.from("products").select("*").order("name")

  // Fetch staff members from staff table
  const { data: staffMembers } = await supabase
    .from("staff")
    .select("id, name")
    .eq("is_active", true)
    .order("name")

  const formattedStaff = staffMembers?.map(s => ({
    id: s.id,
    name: s.name || 'Unknown'
  })) || []

  return <UnbilledStockPosForm products={products || []} userId={user.id} staffMembers={formattedStaff} />
}
