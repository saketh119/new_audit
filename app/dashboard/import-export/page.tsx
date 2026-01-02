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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Import & Export</h1>
        <p className="text-slate-600 mt-1">Upload Excel files and download analysis reports</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Import Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-blue-600" />
              <CardTitle>Import Data</CardTitle>
            </div>
            <CardDescription>Upload Excel files with product inventory or sales data</CardDescription>
          </CardHeader>
          <CardContent>
            <ImportSection />
          </CardContent>
        </Card>

        {/* Export Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Download className="h-5 w-5 text-green-600" />
              <CardTitle>Export Reports</CardTitle>
            </div>
            <CardDescription>Download comprehensive analysis reports</CardDescription>
          </CardHeader>
          <CardContent>
            <ExportSection />
          </CardContent>
        </Card>
      </div>

      {/* Import History */}
      <Card>
        <CardHeader>
          <CardTitle>Import History</CardTitle>
          <CardDescription>Recent file uploads and their status</CardDescription>
        </CardHeader>
        <CardContent>
          <ImportHistory data={imports || []} />
        </CardContent>
      </Card>
    </div>
  )
}
