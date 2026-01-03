import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()

    // Call the business health dashboard function
    const { data, error } = await supabase.rpc('get_business_health_dashboard')

    if (error) {
      console.error("Error fetching business health:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error("Business health GET error:", error)
    return NextResponse.json(
      { error: "Failed to fetch business health metrics" },
      { status: 500 }
    )
  }
}
