import { createClient } from "@/lib/supabase/server"
import { StaffForm } from "@/components/staff-form"
import { redirect } from "next/navigation"

export default async function NewStaffPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  // Check if user is manager or admin
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (!profile || !["admin", "manager"].includes(profile.role)) {
    redirect("/dashboard")
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Add New Staff Member</h1>
        <p className="text-slate-600 mt-1">Fill in the employee information</p>
      </div>

      <StaffForm userId={user.id} />
    </div>
  )
}
