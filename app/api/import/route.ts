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

    // Parse form data
    const formData = await request.formData()
    const file = formData.get("file") as File
    const importType = formData.get("importType") as string

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    // Read Excel file
    const arrayBuffer = await file.arrayBuffer()
    const workbook = XLSX.read(arrayBuffer, { type: "array" })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const jsonData = XLSX.utils.sheet_to_json(worksheet)

    let recordsImported = 0

    // Process based on import type
    switch (importType) {
      case "inventory":
        recordsImported = await importInventory(supabase, jsonData, user.id)
        break
      case "sales":
        recordsImported = await importSales(supabase, jsonData, user.id)
        break
      case "products":
        recordsImported = await importProducts(supabase, jsonData, user.id)
        break
      default:
        return NextResponse.json({ error: "Invalid import type" }, { status: 400 })
    }

    // Log import
    await supabase.from("imports").insert({
      user_id: user.id,
      file_name: file.name,
      import_type: importType,
      records_imported: recordsImported,
      status: "completed",
    })

    return NextResponse.json({ success: true, recordsImported })
  } catch (error) {
    console.error("[v0] Import error:", error)
    return NextResponse.json({ error: "Import failed: " + (error as Error).message }, { status: 500 })
  }
}

async function importInventory(supabase: any, data: any[], userId: string) {
  let count = 0
  for (const row of data) {
    // Expected columns: Product Name, Quantity, Unit Price, Date
    const productName = row["Product Name"] || row["product_name"]
    const quantity = Number.parseFloat(row["Quantity"] || row["quantity"])
    const unitPrice = Number.parseFloat(row["Unit Price"] || row["unit_price"] || row["price"])
    const date = row["Date"] || row["date"] || new Date().toISOString()

    if (!productName || isNaN(quantity)) continue

    // Find product
    const { data: product } = await supabase.from("products").select("id").ilike("name", productName).single()

    if (product) {
      // Update product stock
      await supabase.rpc("increment_stock", {
        product_id: product.id,
        quantity_change: quantity,
      })

      // Create transaction record
      await supabase.from("transactions").insert({
        product_id: product.id,
        transaction_type: "in",
        quantity,
        unit_price: unitPrice || 0,
        total_amount: quantity * (unitPrice || 0),
        transaction_date: date,
        created_by: userId,
        notes: "Imported from Excel",
      })

      count++
    }
  }
  return count
}

async function importSales(supabase: any, data: any[], userId: string) {
  let count = 0
  for (const row of data) {
    // Expected columns: Product Name, Qty, Price, Total, Date, Customer
    const productName = row["Product Name"] || row["product_name"]
    const quantity = Number.parseFloat(row["Qty"] || row["Quantity"] || row["quantity"])
    const unitPrice = Number.parseFloat(row["Price"] || row["Unit Price"] || row["unit_price"])
    const totalAmount = Number.parseFloat(row["Total"] || row["total_amount"]) || quantity * unitPrice
    const saleDate = row["Date"] || row["sale_date"] || new Date().toISOString()
    const customerName = row["Customer"] || row["customer_name"] || ""

    if (!productName || isNaN(quantity)) continue

    // Find product
    const { data: product } = await supabase.from("products").select("id").ilike("name", productName).single()

    // Insert sales record
    await supabase.from("sales").insert({
      product_id: product?.id || null,
      product_name: productName,
      quantity,
      unit_price: unitPrice,
      total_amount: totalAmount,
      sale_date: saleDate,
      customer_name: customerName,
      created_by: userId,
    })

    // Update product stock if product exists
    if (product) {
      await supabase.rpc("decrement_stock", {
        product_id: product.id,
        quantity_change: quantity,
      })
    }

    count++
  }
  return count
}

async function importProducts(supabase: any, data: any[], userId: string) {
  let count = 0
  for (const row of data) {
    // Expected columns: Name, Category, Unit, Min Stock, Price
    const name = row["Name"] || row["name"]
    const category = row["Category"] || row["category"] || ""
    const unit = row["Unit"] || row["unit"] || "pcs"
    const minStockLevel = Number.parseFloat(row["Min Stock"] || row["min_stock_level"] || 0)
    const sellingPrice = Number.parseFloat(row["Price"] || row["selling_price"] || 0)

    if (!name) continue

    // Check if product exists
    const { data: existing } = await supabase.from("products").select("id").ilike("name", name).single()

    if (existing) {
      // Update existing product
      await supabase
        .from("products")
        .update({
          category,
          unit,
          min_stock_level: minStockLevel,
          selling_price: sellingPrice,
        })
        .eq("id", existing.id)
    } else {
      // Insert new product
      await supabase.from("products").insert({
        name,
        category,
        unit,
        min_stock_level: minStockLevel,
        current_stock: 0,
        selling_price: sellingPrice,
        created_by: userId,
      })
    }

    count++
  }
  return count
}
