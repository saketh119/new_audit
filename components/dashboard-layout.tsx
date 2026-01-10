"use client"

import type React from "react"

import { useState, useEffect, useMemo, useCallback } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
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
  ChevronDown,
  ChevronRight,
  BarChart3,
  FileSpreadsheet,
  History,
  GitCompare,
  TrendingUp,
  ShoppingCart,
  Clock,
  Download,
  Shield,
  Settings,
  HelpCircle,
  AlertTriangle,
} from "lucide-react"
import { supabase } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import type { User as SupabaseUser } from "@supabase/supabase-js"
import { Badge } from "@/components/ui/badge"

// Navigation structure with dropdowns
interface NavItem {
  name: string
  href?: string
  icon: any
  badge?: string
  badgeType?: 'info' | 'warning' | 'critical'
  tooltip?: string
  color?: string
  children?: NavItem[]
}

const navigationGroups: NavItem[] = [
  {
    name: "Stock Management",
    icon: Package,
    color: "emerald",
    tooltip: "Manage inventory and products",
    children: [
      { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, tooltip: "Business health overview" },
      { name: "Manage Stock", href: "/dashboard/manage-stock", icon: Warehouse, tooltip: "Add/remove stock" },
      { name: "Closing Stock", href: "/dashboard/closing-stock", icon: ClipboardList, tooltip: "End-of-day stock count" },
      { name: "Products", href: "/dashboard/products", icon: FileText, tooltip: "Product master list" },
      { name: "Import/Export", href: "/dashboard/import-export", icon: ArrowUpDown, tooltip: "Bulk data operations" },
    ]
  },
  {
    name: "Finance",
    icon: DollarSign,
    color: "violet",
    tooltip: "Financial management",
    children: [
      { name: "Store Expenses", href: "/dashboard/store-expenses", icon: Receipt, tooltip: "Track operational expenses" },
      { name: "Transactions", href: "/dashboard/transactions", icon: TrendingUp, tooltip: "View transaction history" },
      { name: "Bill Editing", href: "/dashboard/bills", icon: FileEdit, tooltip: "Edit and manage bills" },
    ]
  },
  {
    name: "Customers",
    icon: Users,
    color: "amber",
    tooltip: "Customer management",
    children: [
      { name: "Customers List", href: "/dashboard/customers", icon: UserCircle, tooltip: "Customer master" },
      { name: "Unbilled / Due Stock", href: "/dashboard/due-stock", icon: Truck, tooltip: "Stock given without billing" },
    ]
  },
  {
    name: "Audit & Control",
    icon: Calculator,
    color: "blue",
    badge: "Core",
    badgeType: "info",
    tooltip: "Stock audit and reconciliation",
    children: [
      { name: "Audit Dashboard", href: "/dashboard/audit", icon: BarChart3, tooltip: "Audit overview and history" },
      { name: "Start Audit", href: "/dashboard/audit/comprehensive", icon: ClipboardList, tooltip: "Begin new audit session" },
      { name: "Staff Usage", href: "/dashboard/staff-usage", icon: Users, tooltip: "Track staff consumption" },
      { name: "Warehouse Due", href: "/dashboard/warehouse-due", icon: Warehouse, tooltip: "Stock due from warehouse" },
      { name: "Loss / Damage", href: "/dashboard/loss-damage", icon: AlertTriangle, tooltip: "Report confirmed losses" },
      { name: "Dynamic Adjustment", href: "/dashboard/dynamic-adjustment", icon: GitCompare, tooltip: "Stock corrections" },
    ]
  },
  {
    name: "Reports",
    icon: FileSpreadsheet,
    color: "rose",
    tooltip: "Analytics and exports",
    children: [
      { name: "All Reports", href: "/dashboard/reports", icon: BarChart3, tooltip: "Generate reports" },
      { name: "Import/Export", href: "/dashboard/import-export", icon: Download, tooltip: "Bulk data operations" },
    ]
  },
]

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [user, setUser] = useState<SupabaseUser | null>(null)
  const [profile, setProfile] = useState<{ full_name?: string; role?: string } | null>(null)
  const [isClient, setIsClient] = useState(false)
  
  // Store open state for each dropdown - initialize with default, load from localStorage in useEffect
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Stock Management': true,
    'Audit & Control': true
  })

  // Mark as client-side and load localStorage state
  useEffect(() => {
    setIsClient(true)
    const saved = localStorage.getItem('sidebar-open-groups')
    if (saved) {
      try {
        setOpenGroups(JSON.parse(saved))
      } catch (e) {
        // Invalid JSON, use defaults
      }
    }
  }, [])

  // Save open groups to localStorage when changed (only on client)
  useEffect(() => {
    if (isClient) {
      localStorage.setItem('sidebar-open-groups', JSON.stringify(openGroups))
    }
  }, [openGroups, isClient])

  // Auto-open group when navigating to a child page
  useEffect(() => {
    navigationGroups.forEach(group => {
      if (group.children?.some(child => child.href && (pathname === child.href || pathname.startsWith(child.href + '/')))) {
        setOpenGroups(prev => ({ ...prev, [group.name]: true }))
      }
    })
  }, [pathname])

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

  const userDisplayName = useMemo(() => {
    return profile?.full_name || user?.email || 'User'
  }, [profile?.full_name, user?.email])

  const toggleGroup = (groupName: string) => {
    setOpenGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }))
  }

  const isChildActive = (group: NavItem) => {
    return group.children?.some(child => child.href && (pathname === child.href || pathname.startsWith(child.href + '/')))
  }

  const renderNavItem = (item: NavItem, isNested: boolean = false) => {
    const Icon = item.icon
    const isActive = item.href && (pathname === item.href || pathname.startsWith(item.href + '/'))
    
    // Color mappings for navigation groups - vibrant colors for better visibility
    const colorStyles: Record<string, { bg: string; iconBg: string; iconColor: string; textColor: string; borderColor: string; activeBg: string }> = {
      emerald: { bg: '#ecfdf5', iconBg: '#10b981', iconColor: '#ffffff', textColor: '#065f46', borderColor: '#6ee7b7', activeBg: '#d1fae5' },
      violet: { bg: '#f5f3ff', iconBg: '#8b5cf6', iconColor: '#ffffff', textColor: '#5b21b6', borderColor: '#c4b5fd', activeBg: '#ede9fe' },
      amber: { bg: '#fffbeb', iconBg: '#f59e0b', iconColor: '#ffffff', textColor: '#92400e', borderColor: '#fcd34d', activeBg: '#fef3c7' },
      blue: { bg: '#eff6ff', iconBg: '#3b82f6', iconColor: '#ffffff', textColor: '#1e40af', borderColor: '#93c5fd', activeBg: '#dbeafe' },
      rose: { bg: '#fff1f2', iconBg: '#f43f5e', iconColor: '#ffffff', textColor: '#9f1239', borderColor: '#fda4af', activeBg: '#ffe4e6' },
    }
    const styles = item.color ? colorStyles[item.color] : colorStyles.blue
    
    if (item.children) {
      const hasActiveChild = isChildActive(item)
      const isOpen = openGroups[item.name]
      
      return (
        <Collapsible key={item.name} open={isOpen} onOpenChange={() => toggleGroup(item.name)}>
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <CollapsibleTrigger asChild>
                  <button
                    className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold transition-all hover:bg-slate-100"
                    style={hasActiveChild ? { 
                      backgroundColor: styles.activeBg, 
                      color: styles.textColor,
                    } : { color: '#334155' }}
                  >
                    <div className="flex items-center gap-3">
                      <div 
                        className="flex items-center justify-center w-9 h-9 rounded-xl shadow-sm"
                        style={{ backgroundColor: styles.iconBg }}
                      >
                        <Icon className="h-5 w-5" style={{ color: styles.iconColor }} />
                      </div>
                      <span>{item.name}</span>
                      {item.badge && (
                        <Badge 
                          variant="secondary" 
                          className="text-xs font-semibold py-0.5 px-2 rounded-full"
                          style={{ backgroundColor: styles.iconBg, color: '#ffffff' }}
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </div>
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    )}
                  </button>
                </CollapsibleTrigger>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                {item.tooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <CollapsibleContent className="pl-4 pt-1 space-y-1">
            {item.children.map(child => renderNavItem(child, true))}
          </CollapsibleContent>
        </Collapsible>
      )
    }
    
    return (
      <TooltipProvider key={item.name} delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href={item.href || '#'}
              prefetch={true}
              onClick={() => setMobileMenuOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-all",
                isNested && "ml-2",
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <Icon className={cn("h-4 w-4", isNested && "h-4 w-4")} />
              <span>{item.name}</span>
              {item.badge && (
                <Badge variant="secondary" className={cn(
                  "text-xs py-0 px-1.5 ml-auto",
                  item.badgeType === 'critical' && "bg-red-100 text-red-700",
                  item.badgeType === 'warning' && "bg-orange-100 text-orange-700",
                  item.badgeType === 'info' && "bg-blue-100 text-blue-700",
                )}>
                  {item.badge}
                </Badge>
              )}
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right" className="text-xs">
            {item.tooltip}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  return (
    <div className="flex min-h-svh flex-col bg-slate-50">
      {/* Mobile Header */}
      <header className="sticky top-0 z-50 flex h-16 items-center gap-4 border-b bg-white px-4 lg:hidden shadow-sm">
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <div className="flex h-full flex-col">
              <div className="flex h-16 items-center gap-3 border-b px-6 bg-gradient-to-r from-blue-600 to-blue-700">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20">
                  <Shield className="h-5 w-5 text-white" />
                </div>
                <div>
                  <span className="font-bold text-white">Stock Audit Pro</span>
                  <p className="text-[10px] text-blue-100">Enterprise Stock Management</p>
                </div>
              </div>
              <nav className="flex-1 space-y-2 p-4 overflow-y-auto">
                {navigationGroups.map((group) => renderNavItem(group))}
              </nav>
              <div className="border-t p-4 space-y-2">
                <Link
                  href="/dashboard/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  <Settings className="h-4 w-4" />
                  Settings
                </Link>
                <Link
                  href="/dashboard/help"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  <HelpCircle className="h-4 w-4" />
                  Help & Support
                </Link>
                <Button variant="ghost" className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50" onClick={handleLogout}>
                  <LogOut className="mr-3 h-5 w-5" />
                  Logout
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-blue-700">
            <Shield className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold text-slate-800">Stock Audit Pro</span>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden w-72 flex-col border-r bg-white lg:flex shadow-sm">
          <div className="flex h-16 items-center gap-3 border-b px-6 bg-gradient-to-r from-blue-600 to-blue-700">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-white">Stock Audit Pro</span>
              <p className="text-[10px] text-blue-100">Enterprise Stock Management</p>
            </div>
          </div>
          <nav className="flex-1 space-y-2 p-4 overflow-y-auto">
            {navigationGroups.map((group) => renderNavItem(group))}
          </nav>
          <div className="border-t p-4 space-y-2">
            {profile && (
              <div className="mb-3 px-3 py-2.5 bg-gradient-to-r from-slate-50 to-slate-100 rounded-lg border border-slate-200">
                <div className="flex items-center gap-2 mb-1">
                  <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                    <User className="h-4 w-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{userDisplayName}</p>
                    {profile.role && (
                      <p className="text-xs text-slate-500 capitalize">{profile.role}</p>
                    )}
                  </div>
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href="/dashboard/settings"
                      className="flex-1 flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 border border-slate-200"
                    >
                      <Settings className="h-4 w-4" />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent>Settings</TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href="/dashboard/help"
                      className="flex-1 flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 border border-slate-200"
                    >
                      <HelpCircle className="h-4 w-4" />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent>Help & Support</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Button variant="ghost" className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50" onClick={handleLogout}>
              <LogOut className="mr-3 h-5 w-5" />
              Logout
            </Button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <div className="container mx-auto p-6 md:p-8 lg:p-10 max-w-[1600px]">{children}</div>
        </main>
      </div>
    </div>
  )
}
