import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import * as XLSX from "xlsx"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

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

    let result: any = { success: false, records: 0 }

    switch (importType) {
      case "customers":
        result = await importCustomers(supabase, jsonData)
        break
      case "expired_damaged":
        result = await importExpiredDamaged(supabase, jsonData, user.id)
        break
      case "courier":
        result = await importCourier(supabase, jsonData, user.id)
        break
      case "dynamic_adjustment":
        result = await importDynamicAdjustment(supabase, jsonData, user.id)
        break
      default:
        return NextResponse.json({ error: "Invalid import type" }, { status: 400 })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("Bulk import error:", error)
    return NextResponse.json({ error: "Import failed: " + (error as Error).message }, { status: 500 })
  }
}

async function importCustomers(supabase: any, data: any[]) {
  const customers: any[] = []

  for (const row of data) {
    const name = row["Name"] || row["name"]
    const mobile = row["Mobile"] || row["mobile_number"] || row["Mobile Number"]
    const creditLimit = Number.parseFloat(row["Credit Limit"] || row["credit_limit"] || 0)
    const notes = row["Notes"] || row["notes"] || ""

    if (!name || !mobile) continue

    customers.push({
      name,
      mobile_number: String(mobile),
      credit_limit: creditLimit,
      current_outstanding: 0,
      status: "active",
      notes,
    })
  }

  if (customers.length === 0) {
    return { success: false, error: "No valid data found", records: 0 }
  }

  const { data: inserted, error } = await supabase
    .from("customers")
    .insert(customers)
    .select()

  if (error) {
    return { success: false, error: error.message, records: 0 }
  }

  return { success: true, records: inserted?.length || 0, data: inserted }
}

async function importExpiredDamaged(supabase: any, data: any[], userId: string) {
  // Fetch all products first
  const { data: allProducts } = await supabase.from("products").select("id, name, product_code, distributor_price")
  
  type ProductData = { id: string; name: string; product_code?: string; distributor_price?: number }
  
  const productMap = new Map<string, ProductData>(
    allProducts?.map((p: ProductData) => [p.name.toLowerCase(), p]) || []
  )
  const productCodeMap = new Map<string, ProductData>(
    allProducts?.filter((p: ProductData) => p.product_code).map((p: ProductData) => [p.product_code!.toLowerCase(), p]) || []
  )

  const items: any[] = []

  for (const row of data) {
    const productName = row["Product Name"] || row["product_name"]
    const productCode = row["Product Code"] || row["product_code"]
    const quantity = Number.parseFloat(row["Quantity"] || row["quantity"])
    const reason = (row["Reason"] || row["reason"] || "damaged").toLowerCase()
    const reportedDate = row["Reported Date"] || row["reported_date"] || new Date().toISOString().split("T")[0]
    const notes = row["Notes"] || row["notes"] || ""

    if ((!productName && !productCode) || isNaN(quantity)) continue

    // Find product
    let product: ProductData | undefined = productCode ? productCodeMap.get(productCode.toLowerCase()) : undefined
    if (!product && productName) {
      product = productMap.get(productName.toLowerCase())
    }

    if (!product) continue

    const lossValue = quantity * (product.distributor_price || 0)

    items.push({
      product_id: product.id,
      quantity,
      reason: ["expired", "damaged", "theft", "missing"].includes(reason) ? reason : "damaged",
      loss_value: lossValue,
      reported_date: reportedDate,
      status: "pending",
      notes,
      created_by: userId,
    })
  }

  if (items.length === 0) {
    return { success: false, error: "No valid data found", records: 0 }
  }

  const { data: inserted, error } = await supabase
    .from("expired_damaged_stock")
    .insert(items)
    .select()

  if (error) {
    return { success: false, error: error.message, records: 0 }
  }

  return { success: true, records: inserted?.length || 0, data: inserted }
}

async function importCourier(supabase: any, data: any[], userId: string) {
  const { data: allProducts } = await supabase.from("products").select("id, name, product_code")
  const productMap = new Map(allProducts?.map((p: any) => [p.name.toLowerCase(), p.id]) || [])

  const items: any[] = []

  for (const row of data) {
    const productName = row["Product Name"] || row["product_name"]
    const quantity = Number.parseFloat(row["Quantity"] || row["quantity"])
    const trackingNumber = row["Tracking Number"] || row["tracking_number"] || ""
    const courierService = row["Courier Service"] || row["courier_service"] || ""
    const sentTo = row["Sent To"] || row["sent_to"]
    const sentDate = row["Sent Date"] || row["sent_date"] || new Date().toISOString().split("T")[0]

    if (!productName || isNaN(quantity) || !sentTo) continue

    const productId = productMap.get(productName.toLowerCase())
    if (!productId) continue

    items.push({
      product_id: productId,
      quantity,
      tracking_number: trackingNumber,
      courier_service: courierService,
      sent_to: sentTo,
      sent_date: sentDate,
      status: "in_transit",
      created_by: userId,
    })
  }

  if (items.length === 0) {
    return { success: false, error: "No valid data found", records: 0 }
  }

  const { data: inserted, error } = await supabase.from("courier_stock").insert(items).select()

  if (error) {
    return { success: false, error: error.message, records: 0 }
  }

  return { success: true, records: inserted?.length || 0, data: inserted }
}

async function importDynamicAdjustment(supabase: any, data: any[], userId: string) {
  const { data: allProducts } = await supabase.from("products").select("id, name")
  const productMap = new Map(allProducts?.map((p: any) => [p.name.toLowerCase(), p.id]) || [])

  const items: any[] = []

  for (const row of data) {
    const productName = row["Product Name"] || row["product_name"]
    const quantity = Number.parseFloat(row["Quantity"] || row["quantity"])
    const adjustmentType = (row["Adjustment Type"] || row["adjustment_type"] || "billing_adjustment").toLowerCase()
    const invoiceNumber = row["Invoice Number"] || row["invoice_number"] || ""
    const adjustmentDate = row["Adjustment Date"] || row["adjustment_date"] || new Date().toISOString().split("T")[0]

    if (!productName || isNaN(quantity)) continue

    const productId = productMap.get(productName.toLowerCase())
    if (!productId) continue

    items.push({
      product_id: productId,
      quantity,
      adjustment_type: ["billing_adjustment", "dynamic_stock", "system_correction"].includes(adjustmentType)
        ? adjustmentType
        : "billing_adjustment",
      invoice_number: invoiceNumber,
      adjustment_date: adjustmentDate,
      status: "pending",
      created_by: userId,
    })
  }

  if (items.length === 0) {
    return { success: false, error: "No valid data found", records: 0 }
  }

  const { data: inserted, error } = await supabase.from("dynamic_adjustment_stock").insert(items).select()

  if (error) {
    return { success: false, error: error.message, records: 0 }
  }

  return { success: true, records: inserted?.length || 0, data: inserted }
}
