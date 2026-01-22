import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { StaffUsagePosForm } from "@/components/staff-usage-pos-form"

export default async function NewStaffUsagePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: products } = await supabase.from("products").select("*").order("name")

  return <StaffUsagePosForm products={products || []} userId={user.id} />
  return <StaffUsagePosForm products={products || []} userId={user.id} />
}
