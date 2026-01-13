import { createClient } from "@/lib/supabase/server"
import { StaffTable } from "@/components/staff-table"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import Link from "next/link"

export default async function StaffPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return <div>Please login to continue</div>
  }

  // Get user profile for role check
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  const isManager = profile?.role === "admin" || profile?.role === "manager"

  // Fetch all staff
  const { data: staff } = await supabase
    .from("staff")
    .select("*")
    .order("name", { ascending: true })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Staff Management</h1>
          <p className="text-slate-600 mt-1">Manage employee records and information</p>
        </div>
        {isManager && (
          <Link href="/dashboard/salary/staff/new">
            <Button className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-2" />
              Add New Staff
            </Button>
          </Link>
        )}
      </div>

      <StaffTable data={staff || []} isManager={isManager} />
    </div>
  )
}
