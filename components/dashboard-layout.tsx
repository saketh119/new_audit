"use client"

import type React from "react"

import { useState, useEffect, useMemo, useCallback } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import {
  Package,
  LayoutDashboard,
  FileText,
  Users,
  Warehouse,
  FileEdit,
  ClipboardList,
  Receipt,
  Menu,
  LogOut,
  ArrowUpDown,
  User,
  Calculator,
  UserCircle,
  AlertCircle,
  Truck,
  DollarSign,
} from "lucide-react"
import { supabase } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import type { User as SupabaseUser } from "@supabase/supabase-js"

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Audit", href: "/dashboard/audit", icon: Calculator },
  { name: "Customers", href: "/dashboard/customers", icon: UserCircle },
  { name: "Customer Due Stock", href: "/dashboard/due-stock", icon: Truck },
  { name: "Unbilled Stock", href: "/dashboard/unbilled-stock", icon: Package },
  { name: "Staff Usage", href: "/dashboard/staff-usage", icon: Users },
  { name: "Warehouse Due", href: "/dashboard/warehouse-due", icon: Warehouse },
  { name: "Expired/Damaged", href: "/dashboard/expired-damaged", icon: AlertCircle },
  { name: "Bill Editing", href: "/dashboard/bills", icon: FileEdit },
  { name: "Store Expenses", href: "/dashboard/store-expenses", icon: DollarSign },
  { name: "Closing Stock", href: "/dashboard/closing-stock", icon: ClipboardList },
  { name: "Transactions", href: "/dashboard/transactions", icon: Receipt },
  { name: "Products", href: "/dashboard/products", icon: FileText },
  { name: "Import/Export", href: "/dashboard/import-export", icon: ArrowUpDown },
]

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [user, setUser] = useState<SupabaseUser | null>(null)
  const [profile, setProfile] = useState<{ full_name?: string; role?: string } | null>(null)

  useEffect(() => {
    let isMounted = true
    
    // Get initial session - use cached session first
    const initSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (isMounted) {
        setUser(session?.user ?? null)
        if (session?.user) {
          // Fetch profile in background without blocking render
          fetchProfile(session.user.id)
        }
      }
    }
    
    initSession()

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isMounted) {
        setUser(session?.user ?? null)
        if (session?.user) {
          fetchProfile(session.user.id)
        } else {
          setProfile(null)
        }
      }
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, role')
        .eq('id', userId)
        .single()

      if (error) {
        // If profile doesn't exist, create it
        if (error.code === 'PGRST116') {
          const { data: userData } = await supabase.auth.getUser()
          const { error: insertError } = await supabase
            .from('profiles')
            .insert({
              id: userId,
              full_name: userData?.user?.user_metadata?.full_name || null,
              role: userData?.user?.user_metadata?.role || 'staff'
            })
          
          if (!insertError) {
            // Fetch the newly created profile
            const { data: newData } = await supabase
              .from('profiles')
              .select('full_name, role')
              .eq('id', userId)
              .single()
            
            setProfile(newData || null)
          }
        } else {
          throw error
        }
      } else {
        setProfile(data)
      }
    } catch (error) {
      console.error('Error fetching profile:', error)
      // Set profile to null so the app still works
      setProfile(null)
    }
  }, [])

  const handleLogout = useCallback(async () => {
    await supabase.auth.signOut()
    router.push("/auth/login")
  }, [router])

  // Memoize user display info
  const userDisplayName = useMemo(() => {
    return profile?.full_name || user?.email || 'User'
  }, [profile?.full_name, user?.email])

  return (
    <div className="flex min-h-svh flex-col bg-slate-50">
      {/* Mobile Header */}
      <header className="sticky top-0 z-50 flex h-16 items-center gap-4 border-b bg-white px-4 lg:hidden">
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <div className="flex h-full flex-col">
              <div className="flex h-16 items-center gap-2 border-b px-6">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
                  <Package className="h-4 w-4 text-primary-foreground" />
                </div>
                <span className="font-semibold">Stock Audit</span>
              </div>
              <nav className="flex-1 space-y-1 p-4">
                {navigation.map((item) => {
                  const Icon = item.icon
                  const isActive = pathname === item.href
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      prefetch={true}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-primary text-primary-foreground"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      {item.name}
                    </Link>
                  )
                })}
              </nav>
              <div className="border-t p-4">
                <Button variant="ghost" className="w-full justify-start" onClick={handleLogout}>
                  <LogOut className="mr-3 h-5 w-5" />
                  Logout
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Package className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-semibold">Stock Audit</span>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 flex-col border-r bg-white lg:flex">
          <div className="flex h-16 items-center gap-2 border-b px-6">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Package className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-semibold">Stock Audit</span>
          </div>
          <nav className="flex-1 space-y-1 p-4">
            {navigation.map((item) => {
              const Icon = item.icon
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  prefetch={true}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {item.name}
                </Link>
              )
            })}
          </nav>
          <div className="border-t p-4">
            {profile && (
              <div className="mb-3 px-3 py-2 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <User className="h-4 w-4 text-slate-600" />
                  <p className="text-sm font-medium text-slate-900">{userDisplayName}</p>
                </div>
                {profile.role && (
                  <p className="text-xs text-slate-600 ml-6 capitalize">{profile.role}</p>
                )}
              </div>
            )}
            <Button variant="ghost" className="w-full justify-start" onClick={handleLogout}>
              <LogOut className="mr-3 h-5 w-5" />
              Logout
            </Button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <div className="container mx-auto p-4 md:p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </div>
  )
}
