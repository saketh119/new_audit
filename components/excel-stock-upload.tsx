"use client"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, X } from "lucide-react"
import * as XLSX from 'xlsx'

interface ExcelRow {
  'P.Code'?: string
  Code?: string
  'Product Code'?: string
  'Product Name'?: string
  ProductName?: string
  ItemName?: string
  Category?: string
  'System Quantity'?: number
  SystemQuantity?: number
  Opening?: number
  DP?: number
  'Distributor Price'?: number
  'System Stock Value'?: number
  [key: string]: any
}

interface ExcelStockUploadProps {
  onStockDataLoaded: (stockData: { 
    product_code: string
    product_name: string
    category: string | null
    system_qty: number
    dp: number
    system_value?: number
  }[]) => void
  onClose: () => void
}

export function ExcelStockUpload({ onStockDataLoaded, onClose }: ExcelStockUploadProps) {
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState<ExcelRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return

    setFile(selectedFile)
    setError(null)
    setLoading(true)

    try {
      const data = await parseExcelFile(selectedFile)
      setPreview(data.slice(0, 10)) // Show first 10 rows as preview
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse Excel file")
      setFile(null)
    } finally {
      setLoading(false)
    }
  }

  const parseExcelFile = (file: File): Promise<ExcelRow[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()

      reader.onload = (e) => {
        try {
          const data = e.target?.result
          const workbook = XLSX.read(data, { type: 'binary' })
          
          // Get the first sheet
          const firstSheetName = workbook.SheetNames[0]
          const worksheet = workbook.Sheets[firstSheetName]
          
          // Convert to JSON
          const jsonData = XLSX.utils.sheet_to_json<ExcelRow>(worksheet)
          
          if (jsonData.length === 0) {
            reject(new Error("Excel file is empty"))
            return
          }

          // Validate required columns
          const firstRow = jsonData[0]
          const hasProductCode = 'P.Code' in firstRow || 'Code' in firstRow
          const hasProductName = 'Product Name' in firstRow || 'ProductName' in firstRow || 'ItemName' in firstRow
          const hasSystemQty = 'System Quantity' in firstRow || 'SystemQuantity' in firstRow || 'Opening' in firstRow
          const hasDP = 'DP' in firstRow || 'Distributor Price' in firstRow
          
          if (!hasProductCode) {
            reject(new Error("Excel must have 'P.Code' or 'Code' column"))
            return
          }

          if (!hasProductName) {
            reject(new Error("Excel must have 'Product Name' or 'ProductName' column"))
            return
          }

          if (!hasSystemQty) {
            reject(new Error("Excel must have 'System Quantity' or 'Opening' column"))
            return
          }

          if (!hasDP) {
            reject(new Error("Excel must have 'DP' (Distributor Price) column"))
            return
          }

          resolve(jsonData)
        } catch (err) {
          reject(new Error("Failed to parse Excel file. Please check the format."))
        }
      }

      reader.onerror = () => {
        reject(new Error("Failed to read file"))
      }

      reader.readAsBinaryString(file)
    })
  }

  const handleUpload = async () => {
    if (!file) return

    setLoading(true)
    try {
      const data = await parseExcelFile(file)
      
      // Extract columns: P.Code, Product Name, System Quantity, DP
      const stockData = data
        .map(row => {
          const productCode = (row['P.Code'] || row['Code'] || row['Product Code'] || '').toString().trim()
          const productName = (row['Product Name'] || row['ProductName'] || row['ItemName'] || '').toString().trim()
          const category = (row['Category'] || '').toString().trim() || null
          const systemQty = parseFloat((row['System Quantity'] || row['SystemQuantity'] || row['Opening'] || '0').toString()) || 0
          const dp = parseFloat((row['DP'] || row['Distributor Price'] || '0').toString()) || 0
          const systemValue = parseFloat((row['System Stock Value'] || '0').toString()) || (systemQty * dp)
          
          return {
            product_code: productCode,
            product_name: productName,
            category: category,
            system_qty: systemQty,
            dp: dp,
            system_value: systemValue
          }
        })
        .filter(item => item.product_code && item.product_name && item.system_qty >= 0 && item.dp > 0)

      if (stockData.length === 0) {
        setError("No valid stock data found. Ensure all rows have P.Code, Product Name, System Quantity, and DP columns with valid values.")
        return
      }

      onStockDataLoaded(stockData)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process Excel file")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-3xl max-h-[90vh] overflow-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5" />
                Upload Stock Summary from Billing Software
              </CardTitle>
              <CardDescription>
                Import inventory Excel/PDF from your billing software. Auto-fetches: Product Code, Product Name, Category, System Quantity, DP, System Stock Value.
                <br />
                <span className="text-xs text-slate-500 mt-1 block">
                  ✔ New products auto-create during import • ✔ No manual master entry required
                </span>
              </CardDescription>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* File Upload */}
          <div className="space-y-2">
            <Label htmlFor="excel-file">Select Excel File</Label>
            <div className="flex gap-2">
              <Input
                id="excel-file"
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                ref={fileInputRef}
                className="cursor-pointer"
              />
              {file && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setFile(null)
                    setPreview([])
                    setError(null)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
              <div>
                <p className="font-medium text-red-900">Error</p>
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          )}

          {/* Expected Format */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <p className="font-medium text-slate-800 mb-2">Expected Excel Format from Billing Software:</p>
            <div className="text-sm text-slate-600 space-y-1">
              <p><CheckCircle2 className="h-3 w-3 inline text-emerald-600 mr-1" /><strong>P.Code / Product Code</strong> - Product code (required, used for matching)</p>
              <p><CheckCircle2 className="h-3 w-3 inline text-emerald-600 mr-1" /><strong>Product Name</strong> - Product name (required)</p>
              <p><CheckCircle2 className="h-3 w-3 inline text-emerald-600 mr-1" /><strong>Category</strong> - Product category (optional, auto-creates if new)</p>
              <p><CheckCircle2 className="h-3 w-3 inline text-emerald-600 mr-1" /><strong>System Quantity / Opening</strong> - Current system stock (required)</p>
              <p><CheckCircle2 className="h-3 w-3 inline text-emerald-600 mr-1" /><strong>DP / Distributor Price</strong> - Distributor Price (required)</p>
              <p><CheckCircle2 className="h-3 w-3 inline text-emerald-600 mr-1" /><strong>System Stock Value</strong> - Total value (optional, auto-calculated if missing)</p>
              <p className="text-xs mt-2 text-slate-600 font-medium">
                New products will be automatically created in the master. No manual entry needed.
              </p>
              <p className="text-xs text-slate-500">
                Note: Alternate column names supported: Code, ProductName, SystemQuantity, Opening, Distributor Price
              </p>
              <p className="text-xs text-slate-500">
                Other columns (GRN, Sales, Packed, Unbilled, etc.) will be ignored
              </p>
            </div>
          </div>

          {/* Preview Table */}
          {preview.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Preview (First 10 rows)</Label>
                <div className="flex items-center gap-2 text-sm text-green-600">
                  <CheckCircle2 className="h-4 w-4" />
                  {preview.length} rows detected
                </div>
              </div>
              <div className="border rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium">P.Code</th>
                        <th className="px-4 py-2 text-left font-medium">Product Name</th>
                        <th className="px-4 py-2 text-left font-medium">Category</th>
                        <th className="px-4 py-2 text-right font-medium">System Qty</th>
                        <th className="px-4 py-2 text-right font-medium">DP (₹)</th>
                        <th className="px-4 py-2 text-right font-medium">System Value (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.map((row, idx) => {
                        const code = row['P.Code'] || row['Code'] || row['Product Code'] || '-'
                        const name = row['Product Name'] || row['ProductName'] || row['ItemName'] || '-'
                        const category = row['Category'] || '-'
                        const qty = row['System Quantity'] || row['SystemQuantity'] || row['Opening']
                        const dp = row['DP'] || row['Distributor Price']
                        const systemValue = row['System Stock Value'] || (qty && dp ? qty * dp : 0)
                        
                        return (
                          <tr key={idx} className="border-t">
                            <td className="px-4 py-2 font-mono text-xs">{code}</td>
                            <td className="px-4 py-2">{name}</td>
                            <td className="px-4 py-2 text-sm text-slate-600">{category}</td>
                            <td className="px-4 py-2 text-right font-mono">
                              {qty !== undefined ? qty : '-'}
                            </td>
                            <td className="px-4 py-2 text-right font-mono">
                              {dp !== undefined ? `₹${dp}` : '-'}
                            </td>
                            <td className="px-4 py-2 text-right font-mono font-medium">
                              {systemValue ? `₹${systemValue.toFixed(2)}` : '-'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-4 border-t">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!file || loading || !!error}
              size="lg"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Processing...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Import Stock Data
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
