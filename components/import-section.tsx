"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Upload, FileSpreadsheet } from "lucide-react"
import { useRouter } from "next/navigation"

export function ImportSection() {
  const router = useRouter()
  const [importType, setImportType] = useState<string>("inventory")
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      // Validate file type
      if (!selectedFile.name.match(/\.(xlsx|xls|csv)$/)) {
        setError("Please select a valid Excel or CSV file")
        return
      }
      setFile(selectedFile)
      setError("")
    }
  }

  const handleImport = async () => {
    if (!file) {
      setError("Please select a file to import")
      return
    }

    setLoading(true)
    setError("")
    setSuccess("")

    try {
      // Create FormData
      const formData = new FormData()
      formData.append("file", file)
      formData.append("importType", importType)

      // Upload file to API route
      const response = await fetch("/api/import", {
        method: "POST",
        body: formData,
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Import failed")
      }

      setSuccess(`Successfully imported ${result.recordsImported} records`)
      setFile(null)
      // Reset file input
      const fileInput = document.getElementById("file-upload") as HTMLInputElement
      if (fileInput) fileInput.value = ""

      // Refresh the page to show updated history
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred during import")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="import-type">Import Type</Label>
        <Select value={importType} onValueChange={setImportType}>
          <SelectTrigger id="import-type">
            <SelectValue placeholder="Select import type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="inventory">Product Inventory</SelectItem>
            <SelectItem value="sales">Daily Sales</SelectItem>
            <SelectItem value="products">Product Master Data</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="file-upload">Excel File</Label>
        <div className="flex items-center gap-2">
          <input id="file-upload" type="file" accept=".xlsx,.xls,.csv" onChange={handleFileChange} className="hidden" />
          <Button
            type="button"
            variant="outline"
            className="w-full bg-transparent"
            onClick={() => document.getElementById("file-upload")?.click()}
          >
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            {file ? file.name : "Choose File"}
          </Button>
        </div>
      </div>

      {error && <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {success && <div className="rounded-md bg-green-50 p-3 text-sm text-green-800">{success}</div>}

      <Button onClick={handleImport} disabled={!file || loading} className="w-full">
        <Upload className="mr-2 h-4 w-4" />
        {loading ? "Importing..." : "Import Data"}
      </Button>

      <div className="rounded-lg border bg-blue-50 p-4">
        <p className="text-sm font-medium text-blue-900">Expected Format:</p>
        <ul className="mt-2 space-y-1 text-xs text-blue-800">
          <li>• Inventory: Product Name, Quantity, Unit Price, Date</li>
          <li>• Sales: Product Name, Qty, Price, Total, Date, Customer</li>
          <li>• Products: Name, Category, Unit, Min Stock, Price</li>
        </ul>
      </div>
    </div>
  )
}
