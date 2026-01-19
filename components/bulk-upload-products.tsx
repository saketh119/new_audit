"use client"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react"
import { useRouter } from "next/navigation"

export function BulkUploadProducts() {
  const [isUploading, setIsUploading] = useState(false)
  const [result, setResult] = useState<{
    success: boolean
    imported?: number
    total?: number
    skipped?: number
    error?: string
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  const downloadTemplate = () => {
    const csvContent = `P.Code*,Product Description*,Barcode,Category,Pack Size*,PV,DP,Current Stock,Min Stock,Cost Price,Selling Price
200048Z,Vestige Aloe Vera Juice,8.90603E+12,Health Drinks,bottle,17.73,491,45,15,380,480
23029A,Vestige Body Cream,,Personal Care,tube,,245,55,18,180,245
21012BZ,Vestige Calcium Tablets,8.90603E+12,Health Supplements,bottle,18.73,426,42,15,380,475
23038Z,Vestige Detergent Powder,,Home Care,kg,,155,75,25,110,155
23032AZ,Vestige Face Wash,,Personal Care,tube,,165,70,25,120,165
20003BZ,Vestige Flax Oil Capsules,8.90603E+12,Health Supplements,bottle,17.67,491,35,10,430,540
22014Z,Vestige Ganoderma Coffee,,Beverages,box,12.60,269,60,20,240,320
23033A,Vestige Hand Sanitizer,,Personal Care,bottle,,125,90,30,85,125
21010BZ,Vestige Multivitamin,8.90603E+12,Health Supplements,bottle,30.28,502,38,12,420,520
21004Z,Vestige Noni Capsules,8.90603E+12,Health Supplements,bottle,27.30,593,40,12,520,650
,,,,,,,,,,
,INSTRUCTIONS:,,,,,,,,,
,* = REQUIRED FIELD,,,,,,,,,
,,,,,,,,,,
,1. P.Code* (REQUIRED & UNIQUE): Unique product code to identify product across system,,,,,,,,,
,2. Product Description* (REQUIRED): Full product name,,,,,,,,,
,3. Barcode (OPTIONAL): Product barcode for scanning,,,,,,,,,
,4. Category (OPTIONAL): Product category for grouping,,,,,,,,,
,5. Pack Size* (REQUIRED): Unit like bottle/kg/tube/box,,,,,,,,,
,6. PV (OPTIONAL): Point Value - leave blank if not applicable,,,,,,,,,
,7. DP (OPTIONAL): Distributor Price in ₹,,,,,,,,,
,8. Current Stock (OPTIONAL): Current quantity (defaults to 0),,,,,,,,,
,9. Min Stock (OPTIONAL): Minimum stock level (defaults to 0),,,,,,,,,
,10. Cost Price (OPTIONAL): Your cost in ₹ (defaults to 0),,,,,,,,,
,11. Selling Price (OPTIONAL): Retail price in ₹ (defaults to 0),,,,,,,,,
,,,,,,,,,,
,Delete the instruction rows before uploading,,,,,,,,,`

    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "products-template.csv"
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    setResult(null)

    try {
      const text = await file.text()
      const lines = text.split("\n").filter((line) => line.trim())
      const headers = lines[0].split(",")

      // Parse CSV
      const products = lines.slice(1).map((line) => {
        const values = line.split(",")
        // Skip empty lines and instruction rows
        if (!values[0]?.trim() || values[0]?.trim() === "" || values[0]?.trim().toLowerCase() === 'instructions') return null
        
        return {
          product_code: values[0]?.trim(), // Required & Unique
          name: values[1]?.trim(), // Required
          barcode: values[2]?.trim() || null, // Barcode
          category: values[3]?.trim() || null,
          unit: values[4]?.trim(), // Required
          pv: values[5] ? parseFloat(values[5]) : null,
          distributor_price: values[6] ? parseFloat(values[6]) : null,
          current_stock: values[7] ? parseFloat(values[7]) : 0,
          min_stock_level: values[8] ? parseFloat(values[8]) : 0,
          cost_price: values[9] ? parseFloat(values[9]) : 0,
          selling_price: values[10] ? parseFloat(values[10]) : 0,
        }
      }).filter(Boolean) // Remove null entries

      // Upload to API
      const response = await fetch("/api/products/bulk-import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ products }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to import products")
      }

      setResult({
        success: true,
        imported: data.imported,
        total: data.total,
        skipped: data.skipped,
      })

      // Refresh the page after successful import
      setTimeout(() => {
        router.refresh()
      }, 2000)
    } catch (error) {
      setResult({
        success: false,
        error: error instanceof Error ? error.message : "An error occurred",
      })
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5" />
          Bulk Upload Products
        </CardTitle>
        <CardDescription>Import multiple products from CSV or Excel file</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Instructions:</h3>
          <ol className="text-sm text-slate-600 space-y-1 list-decimal list-inside">
            <li>Download the CSV template</li>
            <li>Fill in your product data (keep the same column order)</li>
            <li>Upload the completed CSV or Excel file</li>
          </ol>
        </div>

        <div className="flex gap-2">
          <Button onClick={downloadTemplate} variant="outline" className="flex-1">
            <Download className="mr-2 h-4 w-4" />
            Download Template
          </Button>
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="flex-1"
          >
            <Upload className="mr-2 h-4 w-4" />
            {isUploading ? "Uploading..." : "Upload CSV/Excel"}
          </Button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={handleFileChange}
          className="hidden"
        />

        {result && (
          <div
            className={`rounded-md p-4 ${
              result.success ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"
            }`}
          >
            <div className="flex gap-2">
              {result.success ? (
                <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
              ) : (
                <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
              )}
              <div className="flex-1">
                {result.success ? (
                  <div className="text-sm text-green-800">
                    <p className="font-semibold mb-1">Import Successful!</p>
                    <p>
                      Imported: {result.imported} / {result.total} products
                    </p>
                    {result.skipped! > 0 && <p>Skipped: {result.skipped} (invalid data)</p>}
                  </div>
                ) : (
                  <p className="text-sm text-red-800">{result.error}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
