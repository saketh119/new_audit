import { redirect } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { UnbilledStockMultiProductForm } from "@/components/unbilled-stock-multi-product-form"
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

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-2">
        <Link href="/dashboard/unbilled-stock" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium">
          <ChevronLeft className="h-4 w-4" />
          Back to Unbilled Stock
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Unbilled Stock / Customer Due (Multi-Product)</h1>
        <p className="text-sm text-slate-600 mt-1">Record multiple products given to customer in single transaction - auto-reflects in audit</p>
      </div>

      <UnbilledStockMultiProductForm products={products || []} userId={user.id} />
    </div>
  )
}
