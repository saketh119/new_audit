import { redirect } from "next/navigation"

export default async function StaffUsagePage() {
  // Redirect to manage-stock page with staff tab
  redirect("/dashboard/manage-stock?tab=staff")
}
