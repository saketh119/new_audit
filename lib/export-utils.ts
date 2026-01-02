import * as XLSX from "xlsx"

export interface ExportColumn {
  key: string
  label: string
  format?: (value: any) => string
}

export function exportToExcel(data: any[], columns: ExportColumn[], filename: string) {
  // Transform data according to column definitions
  const transformedData = data.map((row) => {
    const newRow: any = {}
    columns.forEach((col) => {
      const value = row[col.key]
      newRow[col.label] = col.format ? col.format(value) : value
    })
    return newRow
  })

  // Create worksheet
  const worksheet = XLSX.utils.json_to_sheet(transformedData)

  // Set column widths
  const maxWidth = 50
  const minWidth = 10
  const colWidths = columns.map((col) => {
    const headerWidth = col.label.length
    const maxContentWidth = Math.max(
      ...transformedData.map((row) => String(row[col.label] || "").length),
      headerWidth
    )
    return { wch: Math.min(Math.max(maxContentWidth + 2, minWidth), maxWidth) }
  })
  worksheet["!cols"] = colWidths

  // Create workbook
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Data")

  // Generate file
  XLSX.writeFile(workbook, `${filename}.xlsx`)
}

export function exportToCSV(data: any[], columns: ExportColumn[], filename: string) {
  // Transform data
  const transformedData = data.map((row) => {
    const newRow: any = {}
    columns.forEach((col) => {
      const value = row[col.key]
      newRow[col.label] = col.format ? col.format(value) : value
    })
    return newRow
  })

  // Create worksheet
  const worksheet = XLSX.utils.json_to_sheet(transformedData)

  // Convert to CSV
  const csv = XLSX.utils.sheet_to_csv(worksheet)

  // Download
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const link = document.createElement("a")
  const url = URL.createObjectURL(blob)
  link.setAttribute("href", url)
  link.setAttribute("download", `${filename}.csv`)
  link.style.visibility = "hidden"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

export function downloadTemplate(templateType: string, columns: ExportColumn[]) {
  const headers = columns.map((col) => col.label)
  const sampleRow: any = {}
  
  columns.forEach((col) => {
    // Provide sample data based on key name
    if (col.key.includes("date")) {
      sampleRow[col.label] = "2026-01-02"
    } else if (col.key.includes("quantity") || col.key.includes("price") || col.key.includes("value")) {
      sampleRow[col.label] = "100"
    } else if (col.key.includes("mobile") || col.key.includes("phone")) {
      sampleRow[col.label] = "9876543210"
    } else {
      sampleRow[col.label] = `Sample ${col.label}`
    }
  })

  const data = [sampleRow, sampleRow] // Two sample rows

  const worksheet = XLSX.utils.json_to_sheet(data)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Template")

  XLSX.writeFile(workbook, `${templateType}_template.xlsx`)
}

export async function parseExcelFile(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const data = e.target?.result
        const workbook = XLSX.read(data, { type: "binary" })
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        const jsonData = XLSX.utils.sheet_to_json(worksheet)
        resolve(jsonData)
      } catch (error) {
        reject(error)
      }
    }

    reader.onerror = () => reject(reader.error)
    reader.readAsBinaryString(file)
  })
}
