import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import Link from "next/link"
import { StaffUsageTable } from "@/components/staff-usage-table"

export default async function StaffUsagePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Get user profile to check role
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()

  const { data: staffUsage, error } = await supabase
    .from("staff_usage")
    .select(
      `
      *,
      products (
        id,
        name,
        category,
        unit
      )
    `,
    )
    .order("created_at", { ascending: false })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Staff Usage</h1>
          <p className="text-slate-600 mt-1">Track and approve staff product usage</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/staff-usage/new">
            <Plus className="mr-2 h-4 w-4" />
            New Usage Request
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Staff Usage Records</CardTitle>
          <CardDescription>View and manage staff product usage requests</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">Error loading data: {error.message}</div>
          ) : (
            <StaffUsageTable data={staffUsage || []} currentUserId={user.id} userRole={profile?.role || "staff"} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
