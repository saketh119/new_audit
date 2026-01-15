import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Fetch distinct categories
    const { data: categoriesData, error: categoriesError } = await supabase
      .from("products")
      .select("category")
      .not("category", "is", null)
      .order("category")

    if (categoriesError && categoriesError.code !== "PGRST116") {
      console.error("Error fetching categories:", categoriesError)
    }

    // Fetch distinct pack sizes (units)
    const { data: unitsData, error: unitsError } = await supabase
      .from("products")
      .select("unit")
      .order("unit")

    if (unitsError && unitsError.code !== "PGRST116") {
      console.error("Error fetching units:", unitsError)
    }

    // Remove duplicates
    const categories = Array.from(new Set((categoriesData || []).map((p: any) => p.category).filter(Boolean)))
    const packSizes = Array.from(new Set((unitsData || []).map((p: any) => p.unit).filter(Boolean)))

    return NextResponse.json({
      data: {
        categories: categories.sort(),
        packSizes: packSizes.sort(),
      },
    })
  } catch (error) {
    console.error("Error fetching product metadata:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "An error occurred" },
      { status: 500 },
    )
  }
}
