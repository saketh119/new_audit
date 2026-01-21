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
  
  // Fetch staff members from users table or a staff table if you have one
  const { data: staffMembers } = await supabase
    .from("users")
    .select("id, full_name")
    .order("full_name")
  
  const formattedStaff = staffMembers?.map(s => ({
    id: s.id,
    name: s.full_name || 'Unknown'
  })) || []

  return <UnbilledStockPosForm products={products || []} userId={user.id} staffMembers={formattedStaff} />
}
