import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import * as XLSX from "xlsx"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Check authentication
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { reportType, startDate, endDate } = body

    let workbook: XLSX.WorkBook

    // Generate report based on type
    switch (reportType) {
      case "sales":
        workbook = await generateSalesReport(supabase, startDate, endDate)
        break
      case "inventory":
        workbook = await generateInventoryReport(supabase)
        break
      case "finance":
        workbook = await generateFinanceReport(supabase, startDate, endDate)
        break
      case "complete":
        workbook = await generateCompleteReport(supabase, startDate, endDate)
        break
      default:
        return NextResponse.json({ error: "Invalid report type" }, { status: 400 })
    }

    // Convert to buffer
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Return file
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${reportType}_report.xlsx"`,
      },
    })
  } catch (error) {
    console.error("[v0] Export error:", error)
    return NextResponse.json({ error: "Export failed: " + (error as Error).message }, { status: 500 })
  }
}

async function generateSalesReport(supabase: any, startDate: string, endDate: string) {
  const { data: sales } = await supabase
    .from("sales")
    .select("*")
    .gte("sale_date", startDate)
    .lte("sale_date", endDate)
    .order("sale_date", { ascending: false })

  const worksheet = XLSX.utils.json_to_sheet(
    sales?.map((s: any) => ({
      Date: s.sale_date,
      Product: s.product_name,
      Quantity: s.quantity,
      "Unit Price": s.unit_price,
      "Total Amount": s.total_amount,
      Customer: s.customer_name || "",
    })) || [],
  )

  // Add summary at the bottom
  const totalSales = sales?.reduce((sum: number, s: any) => sum + Number.parseFloat(s.total_amount), 0) || 0
  XLSX.utils.sheet_add_json(
    worksheet,
    [{ Date: "", Product: "", Quantity: "", "Unit Price": "TOTAL:", "Total Amount": totalSales, Customer: "" }],
    { skipHeader: true, origin: -1 },
  )

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Sales Report")
  return workbook
}

async function generateInventoryReport(supabase: any) {
  const { data: products } = await supabase.from("products").select("*").order("name")

  const worksheet = XLSX.utils.json_to_sheet(
    products?.map((p: any) => ({
      "Product Name": p.name,
      Category: p.category || "",
      Unit: p.unit,
      "Current Stock": p.current_stock,
      "Min Stock Level": p.min_stock_level,
      "Selling Price": p.selling_price,
      Status: p.current_stock <= p.min_stock_level ? "LOW STOCK" : "OK",
    })) || [],
  )

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Inventory Status")
  return workbook
}

async function generateFinanceReport(supabase: any, startDate: string, endDate: string) {
  // Get sales data
  const { data: sales } = await supabase.from("sales").select("*").gte("sale_date", startDate).lte("sale_date", endDate)

  // Get bills data
  const { data: bills } = await supabase.from("bills").select("*").gte("bill_date", startDate).lte("bill_date", endDate)

  const totalRevenue = sales?.reduce((sum: number, s: any) => sum + Number.parseFloat(s.total_amount), 0) || 0
  const totalExpenses = bills?.reduce((sum: number, b: any) => sum + Number.parseFloat(b.total_amount), 0) || 0
  const netProfit = totalRevenue - totalExpenses

  const worksheet = XLSX.utils.json_to_sheet([
    { Metric: "Total Revenue", Amount: totalRevenue },
    { Metric: "Total Expenses", Amount: totalExpenses },
    { Metric: "Net Profit", Amount: netProfit },
    { Metric: "Profit Margin", Amount: totalRevenue > 0 ? `${((netProfit / totalRevenue) * 100).toFixed(2)}%` : "0%" },
  ])

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Financial Summary")
  return workbook
}

async function generateCompleteReport(supabase: any, startDate: string, endDate: string) {
  const workbook = XLSX.utils.book_new()

  // Add Sales Sheet
  const salesWB = await generateSalesReport(supabase, startDate, endDate)
  XLSX.utils.book_append_sheet(workbook, salesWB.Sheets["Sales Report"], "Sales")

  // Add Inventory Sheet
  const inventoryWB = await generateInventoryReport(supabase)
  XLSX.utils.book_append_sheet(workbook, inventoryWB.Sheets["Inventory Status"], "Inventory")

  // Add Finance Sheet
  const financeWB = await generateFinanceReport(supabase, startDate, endDate)
  XLSX.utils.book_append_sheet(workbook, financeWB.Sheets["Financial Summary"], "Finance")

  return workbook
}
