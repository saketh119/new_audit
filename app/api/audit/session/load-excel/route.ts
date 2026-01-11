import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { session_id, excel_file_name, products } = body

    // First, auto-create any new products that don't exist in the products table
    for (const item of products) {
      const { product_code, product_name, category, dp } = item
      
      // Check if product exists
      const { data: existingProduct } = await supabase
        .from('products')
        .select('product_code')
        .eq('product_code', product_code)
        .single()
      
      // If product doesn't exist, create it (NEW PRODUCT AUTO-CREATE)
      if (!existingProduct) {
        console.log(`Auto-creating new product: ${product_code} - ${product_name}`)
        await supabase
          .from('products')
          .insert({
            product_code,
            product_name,
            category: category || 'General',
            distributor_price: dp,
            retail_price: dp * 1.2, // Default 20% markup
            stock_quantity: 0, // Will be updated from closing stock
            created_by: user.id
          })
      }
    }

    // Call function to load Excel data
    const { data, error } = await supabase.rpc("load_excel_audit_data", {
      p_session_id: session_id,
      p_excel_file_name: excel_file_name,
      p_products: products,
      p_user_id: user.id
    })

    if (error) {
      console.error("Load Excel data error:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error("Load Excel API error:", error)
    return NextResponse.json({ error: "Failed to load Excel data" }, { status: 500 })
  }
}
