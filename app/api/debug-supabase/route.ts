import { createClient, createAdminClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function GET() {
    try {
        const supabase = await createClient()

        // Test 1: Check if we can get user
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        // Test 2: Try a simple query without any select fields (with user's session)
        const { data: countData, error: countError, count } = await supabase
            .from("staff_usage")
            .select("*", { count: "exact", head: true })

        // Test 3: Full query like the page uses (with user's session)
        const { data: staffUsage, error: staffUsageError } = await supabase
            .from("staff_usage")
            .select("*")
            .limit(10)

        // Test 4: Try with ADMIN client (bypasses RLS)
        let adminCount = 0
        let adminError = null
        let adminSample = null
        try {
            const adminClient = createAdminClient()
            const { data: adminData, error: adminErr, count: adminCnt } = await adminClient
                .from("staff_usage")
                .select("*", { count: "exact" })
                .limit(5)

            adminCount = adminCnt || adminData?.length || 0
            adminError = adminErr?.message || null
            adminSample = adminData?.[0] || null

            // Test 5: Run raw SQL to check table count
            const { data: rawSqlData, error: rawSqlError } = await adminClient
                .rpc('to_regclass', { arg: 'public.staff_usage' })

            // Direct count query
            const { count: directCount } = await adminClient
                .from('staff_usage')
                .select('id', { count: 'exact', head: true })

            // List all tables
            const { data: tablesData } = await adminClient
                .from('pg_tables')
                .select('tablename')
                .eq('schemaname', 'public')
                .limit(20)

            Object.assign(adminSample || {}, {
                directCount,
                tables: tablesData?.map(t => t.tablename) || []
            })
        } catch (e: any) {
            adminError = e.message
        }

        return NextResponse.json({
            success: true,
            user: user ? { id: user.id, email: user.email } : null,
            userError: userError?.message || null,

            // Regular query (with user session - affected by RLS)
            regularQuery: {
                count: count,
                countError: countError?.message || null,
                recordsReturned: staffUsage?.length || 0,
                queryError: staffUsageError?.message || null,
                sampleRecord: staffUsage?.[0] || null,
            },

            // Admin query (bypasses RLS)
            adminQuery: {
                count: adminCount,
                error: adminError,
                sampleRecord: adminSample,
            },

            supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
            hasServiceRoleKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
        })
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message,
        })
    }
}
