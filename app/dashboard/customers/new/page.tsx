import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { CustomerForm } from "@/components/customer-form"

export default async function NewCustomerPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-extrabold text-slate-900">Add New Customer</h1>
        <p className="text-slate-600 mt-1">Create a new customer profile with credit limit</p>
      </div>

      <div className="max-w-2xl">
        <CustomerForm userId={user.id} />
      </div>
    </div>
  )
}
