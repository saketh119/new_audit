import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { StaffUsageForm } from "@/components/staff-usage-form"

export default async function NewStaffUsagePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: products } = await supabase.from("products").select("*").order("name")

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">New Usage Request</h1>
        <p className="text-slate-600 mt-1">Request product usage for staff purposes</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Usage Request Details</CardTitle>
          <CardDescription>Enter the details of the product usage</CardDescription>
        </CardHeader>
        <CardContent>
          <StaffUsageForm products={products || []} userId={user.id} />
        </CardContent>
      </Card>
    </div>
  )
}
