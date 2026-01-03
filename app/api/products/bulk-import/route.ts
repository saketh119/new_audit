import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { products } = body

    if (!products || !Array.isArray(products) || products.length === 0) {
      return NextResponse.json({ error: "Invalid products data" }, { status: 400 })
    }

    // Validate each product - only P.Code, Name, and Pack Size are required
    const validProducts = products.filter((product) => {
      return (
        product.product_code && // Required & Unique
        product.name && // Required
        product.unit // Required (Pack Size)
      )
    })

    if (validProducts.length === 0) {
      return NextResponse.json({ error: "No valid products found" }, { status: 400 })
    }

    // Prepare products for insertion
    const productsToInsert = validProducts.map((product) => ({
      name: product.name,
      category: product.category || null,
      unit: product.unit,
      current_stock: Number(product.current_stock),
      min_stock_level: Number(product.min_stock_level),
      cost_price: Number(product.cost_price),
      selling_price: Number(product.selling_price),
      product_code: product.product_code || null,
      pv: product.pv ? Number(product.pv) : null,
      distributor_price: product.distributor_price ? Number(product.distributor_price) : null,
    }))

    // Insert products
    const { data, error } = await supabase.from("products").insert(productsToInsert).select()

    if (error) throw error

    return NextResponse.json({
      success: true,
      imported: data.length,
      total: products.length,
      skipped: products.length - validProducts.length,
    })
  } catch (error) {
    console.error("Error bulk importing products:", error)
    return NextResponse.json({ error: "Failed to import products" }, { status: 500 })
  }
}
