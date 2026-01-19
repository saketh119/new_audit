import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const category = searchParams.get("category")

    let query = supabase.from("products").select("*").order("name")

    if (category && category !== "all") {
      query = query.eq("category", category)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error fetching products:", error)
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    // Check if product code already exists
    if (body.product_code) {
      const { data: existing } = await supabase
        .from("products")
        .select("id")
        .eq("product_code", body.product_code)
        .single()

      if (existing) {
        return NextResponse.json(
          { error: `Product code "${body.product_code}" already exists. Please use a unique code.` },
          { status: 400 }
        )
      }
    }

    const { data, error } = await supabase
      .from("products")
      .insert({
        name: body.name,
        category: body.category || null,
        unit: body.unit,
        current_stock: body.current_stock,
        min_stock_level: body.min_stock_level,
        cost_price: body.cost_price,
        selling_price: body.selling_price,
        product_code: body.product_code || null,
        barcode: body.barcode || null,
        pv: body.pv || null,
        distributor_price: body.distributor_price || null,
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error creating product:", error)
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { id, ...updateData } = body

    if (!id) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 })
    }

    // Check if product code already exists (excluding current product)
    if (updateData.product_code) {
      const { data: existing } = await supabase
        .from("products")
        .select("id")
        .eq("product_code", updateData.product_code)
        .neq("id", id)
        .single()

      if (existing) {
        return NextResponse.json(
          { error: `Product code "${updateData.product_code}" already exists. Please use a unique code.` },
          { status: 400 }
        )
      }
    }

    const { data, error } = await supabase.from("products").update(updateData).eq("id", id).select().single()

    if (error) throw error

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error updating product:", error)
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 })
    }

    const { error } = await supabase.from("products").delete().eq("id", id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting product:", error)
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 })
  }
}
