import { createClient } from "@/lib/supabase/server"
import { SalaryProcessingForm } from "@/components/salary-processing-form"
import { redirect } from "next/navigation"

export default async function ProcessSalaryPage() {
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

  // Fetch active staff
  const { data: staff } = await supabase
    .from("staff")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Process Monthly Salary</h1>
        <p className="text-slate-600 mt-1">Calculate and process staff salary with working days and deductions</p>
      </div>

      <SalaryProcessingForm staff={staff || []} userId={user.id} />
    </div>
  )
}
