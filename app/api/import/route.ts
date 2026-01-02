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
  // Fetch all products once
  const { data: allProducts } = await supabase.from("products").select("id, name")
  const productMap = new Map(allProducts?.map((p: any) => [p.name.toLowerCase(), p.id]) || [])

  const transactions: any[] = []
  const stockUpdates: any[] = []

  for (const row of data) {
    const productName = row["Product Name"] || row["product_name"]
    const quantity = Number.parseFloat(row["Quantity"] || row["quantity"])
    const unitPrice = Number.parseFloat(row["Unit Price"] || row["unit_price"] || row["price"])
    const date = row["Date"] || row["date"] || new Date().toISOString()

    if (!productName || isNaN(quantity)) continue

    const productId = productMap.get(productName.toLowerCase())
    if (productId) {
      transactions.push({
        product_id: productId,
        transaction_type: "in",
        quantity,
        unit_price: unitPrice || 0,
        total_amount: quantity * (unitPrice || 0),
        transaction_date: date,
        created_by: userId,
        notes: "Imported from Excel",
      })
      stockUpdates.push({ product_id: productId, quantity })
    }
  }

  // Batch insert transactions
  if (transactions.length > 0) {
    await supabase.from("transactions").insert(transactions)
  }

  // Batch update stocks
  for (const update of stockUpdates) {
    await supabase.rpc("increment_stock", {
      product_id: update.product_id,
      quantity_change: update.quantity,
    })
  }

  return transactions.length
}

async function importSales(supabase: any, data: any[], userId: string) {
  // Fetch all products once
  const { data: allProducts } = await supabase.from("products").select("id, name")
  const productMap = new Map(allProducts?.map((p: any) => [p.name.toLowerCase(), p.id]) || [])

  const sales: any[] = []
  const stockUpdates: any[] = []

  for (const row of data) {
    const productName = row["Product Name"] || row["product_name"]
    const quantity = Number.parseFloat(row["Qty"] || row["Quantity"] || row["quantity"])
    const unitPrice = Number.parseFloat(row["Price"] || row["Unit Price"] || row["unit_price"])
    const totalAmount = Number.parseFloat(row["Total"] || row["total_amount"]) || quantity * unitPrice
    const saleDate = row["Date"] || row["sale_date"] || new Date().toISOString()
    const customerName = row["Customer"] || row["customer_name"] || ""

    if (!productName || isNaN(quantity)) continue

    const productId = productMap.get(productName.toLowerCase())
    sales.push({
      product_id: productId || null,
      product_name: productName,
      quantity,
      unit_price: unitPrice,
      total_amount: totalAmount,
      sale_date: saleDate,
      customer_name: customerName,
      created_by: userId,
    })

    if (productId) {
      stockUpdates.push({ product_id: productId, quantity })
    }
  }

  // Batch insert sales
  if (sales.length > 0) {
    await supabase.from("sales").insert(sales)
  }

  // Batch update stocks
  for (const update of stockUpdates) {
    await supabase.rpc("decrement_stock", {
      product_id: update.product_id,
      quantity_change: update.quantity,
    })
  }

  return sales.length
}

async function importProducts(supabase: any, data: any[], userId: string) {
  // Fetch all existing products once
  const { data: allProducts } = await supabase.from("products").select("id, name")
  const productMap = new Map(allProducts?.map((p: any) => [p.name.toLowerCase(), p.id]) || [])

  const updates: any[] = []
  const inserts: any[] = []

  for (const row of data) {
    const name = row["Name"] || row["name"]
    const category = row["Category"] || row["category"] || ""
    const unit = row["Unit"] || row["unit"] || "pcs"
    const minStockLevel = Number.parseFloat(row["Min Stock"] || row["min_stock_level"] || 0)
    const sellingPrice = Number.parseFloat(row["Price"] || row["selling_price"] || 0)

    if (!name) continue

    const existingId = productMap.get(name.toLowerCase())
    if (existingId) {
      updates.push({
        id: existingId,
        category,
        unit,
        min_stock_level: minStockLevel,
        selling_price: sellingPrice,
      })
    } else {
      inserts.push({
        name,
        category,
        unit,
        min_stock_level: minStockLevel,
        current_stock: 0,
        selling_price: sellingPrice,
        created_by: userId,
      })
    }
  }

  // Batch insert new products
  if (inserts.length > 0) {
    await supabase.from("products").insert(inserts)
  }

  // Batch update existing products (Supabase doesn't support batch updates directly, so we do them individually)
  for (const update of updates) {
    const { id, ...updateData } = update
    await supabase.from("products").update(updateData).eq("id", id)
  }

  return inserts.length + updates.length
}
