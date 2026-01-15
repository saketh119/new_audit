import { redirect } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { StaffUsageEnhancedForm } from "@/components/staff-usage-enhanced-form"
import { ChevronLeft } from "lucide-react"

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
    <div className="space-y-8 max-w-4xl">
      <div className="flex items-center gap-2">
        <Link href="/dashboard/staff-usage" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium">
          <ChevronLeft className="h-4 w-4" />
          Back to Staff Usage
        </Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">Staff Usage / Internal Consumption</h1>
        <p className="page-description">Event-time entry for staff product usage</p>
      </div>

      <StaffUsageEnhancedForm products={products || []} userId={user.id} />
    </div>
  )
}
