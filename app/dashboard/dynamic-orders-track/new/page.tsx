import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChevronLeft } from "lucide-react"
import Link from "next/link"
import { DynamicOrderForm } from "@/components/dynamic-order-form"

export default async function CreateDynamicOrderPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div className="flex items-center gap-3 mb-4">
          <Link href="/dashboard/dynamic-orders-track" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium">
            <ChevronLeft className="h-4 w-4" />
            Back to Track Orders
          </Link>
        </div>
        <div>
          <h1 className="page-title">Create Warehouse Order</h1>
          <p className="page-description">Place a new order to warehouse with manual entry or Excel upload</p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Order Details</CardTitle>
          <CardDescription className="text-sm">Enter order information and add products</CardDescription>
        </CardHeader>
        <CardContent>
          <DynamicOrderForm />
        </CardContent>
      </Card>
    </div>
  )
}
