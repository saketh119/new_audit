"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Download } from "lucide-react"
import { format, subWeeks, subMonths, startOfDay, endOfDay } from "date-fns"

export function ExportSection() {
  const [reportType, setReportType] = useState<string>("sales")
  const [period, setPeriod] = useState<string>("daily")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleExport = async () => {
    setLoading(true)
    setError("")

    try {
      // Calculate date range based on period
      const endDate = endOfDay(new Date())
      let startDate = startOfDay(new Date())

      switch (period) {
        case "daily":
          startDate = startOfDay(new Date())
          break
        case "weekly":
          startDate = startOfDay(subWeeks(new Date(), 1))
          break
        case "monthly":
          startDate = startOfDay(subMonths(new Date(), 1))
          break
      }

      // Call export API
      const response = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        }),
      })

      if (!response.ok) {
        const result = await response.json()
        throw new Error(result.error || "Export failed")
      }

      // Download the file
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${reportType}_${period}_${format(new Date(), "yyyy-MM-dd")}.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred during export")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="report-type">Report Type</Label>
        <Select value={reportType} onValueChange={setReportType}>
          <SelectTrigger id="report-type">
            <SelectValue placeholder="Select report type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="sales">Sales Analysis</SelectItem>
            <SelectItem value="inventory">Inventory Status</SelectItem>
            <SelectItem value="finance">Financial Summary</SelectItem>
            <SelectItem value="complete">Complete Analysis</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="period">Period</Label>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger id="period">
            <SelectValue placeholder="Select period" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
            <SelectItem value="monthly">Monthly</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error && <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</div>}

      <Button onClick={handleExport} disabled={loading} className="w-full">
        <Download className="mr-2 h-4 w-4" />
        {loading ? "Generating..." : "Download Report"}
      </Button>

      <div className="rounded-lg border bg-green-50 p-4">
        <p className="text-sm font-medium text-green-900">Report Includes:</p>
        <ul className="mt-2 space-y-1 text-xs text-green-800">
          <li>• Product-wise sales and revenue</li>
          <li>• Stock movements and current levels</li>
          <li>• Financial summaries with profit analysis</li>
          <li>• Charts and visualizations</li>
        </ul>
      </div>
    </div>
  )
}
