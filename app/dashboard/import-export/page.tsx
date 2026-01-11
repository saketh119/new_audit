import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download } from "lucide-react"
import { ImportSection } from "@/components/import-section"
import { ExportSection } from "@/components/export-section"
import { ImportHistory } from "@/components/import-history"

export default async function ImportExportPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Get user profile to check role
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()

  // Only admins and managers can access this page
  if (!profile || (profile.role !== "admin" && profile.role !== "manager")) {
    redirect("/dashboard")
  }

  // Fetch recent imports
  const { data: imports } = await supabase
    .from("imports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10)

  return (
    <div className="space-y-8">
      <div className="page-header">
        <div>
          <h1 className="page-title">Import & Export</h1>
          <p className="page-description">Upload Excel files and download analysis reports</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Import Section */}
        <Card className="indicator-card-info">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-blue-600" />
              <CardTitle className="text-base font-medium text-slate-800">Import Data</CardTitle>
            </div>
            <CardDescription className="text-sm">Upload Excel files with product inventory or sales data</CardDescription>
          </CardHeader>
          <CardContent>
            <ImportSection />
          </CardContent>
        </Card>

        {/* Export Section */}
        <Card className="indicator-card-positive">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <Download className="h-5 w-5 text-emerald-600" />
              <CardTitle className="text-base font-medium text-slate-800">Export Reports</CardTitle>
            </div>
            <CardDescription className="text-sm">Download comprehensive analysis reports</CardDescription>
          </CardHeader>
          <CardContent>
            <ExportSection />
          </CardContent>
        </Card>
      </div>

      {/* Import History */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium text-slate-800">Import History</CardTitle>
          <CardDescription className="text-sm">Recent file uploads and their status</CardDescription>
        </CardHeader>
        <CardContent>
          <ImportHistory data={imports || []} />
        </CardContent>
      </Card>
    </div>
  )
}
