import { redirect } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { UnbilledStockFormEnhanced } from "@/components/unbilled-stock-form-enhanced"
import { ChevronLeft } from "lucide-react"

export default async function NewUnbilledStockPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  const { data: products } = await supabase.from("products").select("*").order("name")
  const { data: customers } = await supabase.from("customers").select("id, name, mobile_number").order("name")

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-2">
        <Link href="/dashboard/unbilled-stock" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium">
          <ChevronLeft className="h-4 w-4" />
          Back to Unbilled Stock
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Unbilled Stock / Customer Due</h1>
        <p className="text-sm text-slate-600 mt-1">Record products given to customers without billing - auto-reflects in audit</p>
      </div>

      <UnbilledStockFormEnhanced products={products || []} customers={customers || []} userId={user.id} />
    </div>
  )
}
