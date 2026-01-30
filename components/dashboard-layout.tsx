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
  RefreshCw,
} from "lucide-react"
import { supabase } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import type { User as SupabaseUser } from "@supabase/supabase-js"
import { Badge } from "@/components/ui/badge"
import { IndianRupee } from "@/components/ui/rupee-icon"
import { Toaster } from "sonner"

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
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    color: "cyan",
    tooltip: "Business health overview",
  },
  {
    name: "Stock",
    icon: Package,
    color: "emerald",
    tooltip: "Inventory management",
    children: [
      { name: "Products", href: "/dashboard/products", icon: FileText, tooltip: "Product master list" },
      { name: "Manage Stock", href: "/dashboard/manage-stock", icon: Warehouse, tooltip: "Unbilled, staff usage, expired/damaged" },
      { name: "Due Stock", href: "/dashboard/due-stock", icon: Truck, tooltip: "Customer & warehouse due" },
      { name: "Stock Adjustment", href: "/dashboard/stock-adjustment", icon: RefreshCw, tooltip: "Excess stock & substitutions" },
    ]
  },
  {
    name: "Finance",
    icon: IndianRupee,
    color: "violet",
    tooltip: "Financial management",
    children: [
      { name: "Store Expenses", href: "/dashboard/store-expenses", icon: Receipt, tooltip: "Track operational expenses" },
    ]
  },
  {
    name: "Customers",
    icon: Users,
    color: "amber",
    tooltip: "Customer management",
    children: [
      { name: "All Customers", href: "/dashboard/customers", icon: UserCircle, tooltip: "Customer master" },
      { name: "Add Customer", href: "/dashboard/customers/new", icon: User, tooltip: "Add new customer" },
    ]
  },
  {
    name: "Staff",
    icon: Users,
    color: "teal",
    tooltip: "Staff & salary management",
    children: [
      { name: "Staff List", href: "/dashboard/salary/staff", icon: UserCircle, tooltip: "View all staff" },
      { name: "Add Staff", href: "/dashboard/salary/staff/new", icon: User, tooltip: "Add new staff" },
      { name: "Process Salary", href: "/dashboard/salary/process", icon: IndianRupee, tooltip: "Monthly salary processing" },
      { name: "Salary Dashboard", href: "/dashboard/salary", icon: BarChart3, tooltip: "Salary overview" },
    ]
  },
  {
    name: "Audit",
    icon: Calculator,
    color: "blue",
    badge: "Core",
    badgeType: "info",
    tooltip: "Stock audit & control",
    children: [
      { name: "Audit Dashboard", href: "/dashboard/audit", icon: BarChart3, tooltip: "Audit overview and history" },
      { name: "Start New Audit", href: "/dashboard/audit/comprehensive", icon: ClipboardList, tooltip: "Begin new audit session" },
    ]
  },
  {
    name: "Reports & Data",
    icon: FileSpreadsheet,
    color: "rose",
    tooltip: "Analytics and data operations",
    children: [
      { name: "Reports", href: "/dashboard/reports", icon: BarChart3, tooltip: "Generate reports" },
      { name: "Import/Export", href: "/dashboard/import-export", icon: ArrowUpDown, tooltip: "Bulk data operations" },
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
  const [mounted, setMounted] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [hoverExpanded, setHoverExpanded] = useState(false) // Temporarily expand on hover

  // Effective collapsed state (collapsed but not hovered)
  const isEffectivelyCollapsed = sidebarCollapsed && !hoverExpanded

  // Store open state for each dropdown - initialize with default, load from localStorage in useEffect
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Stock': true,
    'Audit': true
  })

  // Mark as client-side and load localStorage state
  useEffect(() => {
    setIsClient(true)
    setMounted(true)
    const saved = localStorage.getItem('sidebar-open-groups')
    if (saved) {
      try {
        setOpenGroups(JSON.parse(saved))
      } catch (e) {
        // Invalid JSON, use defaults
      }
    }
    const savedCollapsed = localStorage.getItem('sidebar-collapsed')
    if (savedCollapsed) {
      setSidebarCollapsed(savedCollapsed === 'true')
    }
  }, [])

  // Save open groups to localStorage when changed (only on client)
  useEffect(() => {
    if (isClient) {
      localStorage.setItem('sidebar-open-groups', JSON.stringify(openGroups))
    }
  }, [openGroups, isClient])

  // Save sidebar collapsed state to localStorage
  useEffect(() => {
    if (isClient) {
      localStorage.setItem('sidebar-collapsed', String(sidebarCollapsed))
    }
  }, [sidebarCollapsed, isClient])

  // Auto-collapse sidebar when navigating (on path change) and reset hover
  useEffect(() => {
    // Only auto-collapse if not on dashboard home
    if (pathname !== '/dashboard') {
      setSidebarCollapsed(true)
      setHoverExpanded(false)
    }
  }, [pathname])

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
      // Always log the full error object for better debugging
      if (error instanceof Error) {
        console.error('Error fetching profile:', error.message, error)
      } else {
        console.error('Error fetching profile:', error)
      }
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

  // Avoid SSR/CSR ID mismatches from Radix components by delaying render until mounted
  if (!mounted) return null

  const isChildActive = (group: NavItem) => {
    return group.children?.some(child => child.href && (pathname === child.href || pathname.startsWith(child.href + '/')))
  }

  const renderNavItem = (item: NavItem, isNested: boolean = false) => {
    const Icon = item.icon
    const isActive = item.href && (pathname === item.href || pathname.startsWith(item.href + '/'))

    // Dynamic color theming based on nav item color
    const getAccentStyles = (color: string = 'cyan') => {
      const colorThemes: Record<string, { iconBg: string; iconBgActive: string; ring: string; activeBg: string; textColorActive: string }> = {
        cyan: {
          iconBg: 'linear-gradient(145deg, #0891b2 0%, #0e7490 100%)',
          iconBgActive: 'linear-gradient(145deg, #06b6d4 0%, #0891b2 100%)',
          ring: '#06b6d4',
          activeBg: 'linear-gradient(135deg, #ecfeff 0%, #cffafe 100%)',
          textColorActive: '#0e7490',
        },
        emerald: {
          iconBg: 'linear-gradient(145deg, #059669 0%, #047857 100%)',
          iconBgActive: 'linear-gradient(145deg, #10b981 0%, #059669 100%)',
          ring: '#10b981',
          activeBg: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
          textColorActive: '#047857',
        },
        violet: {
          iconBg: 'linear-gradient(145deg, #7c3aed 0%, #6d28d9 100%)',
          iconBgActive: 'linear-gradient(145deg, #8b5cf6 0%, #7c3aed 100%)',
          ring: '#8b5cf6',
          activeBg: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
          textColorActive: '#6d28d9',
        },
        amber: {
          iconBg: 'linear-gradient(145deg, #d97706 0%, #b45309 100%)',
          iconBgActive: 'linear-gradient(145deg, #f59e0b 0%, #d97706 100%)',
          ring: '#f59e0b',
          activeBg: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
          textColorActive: '#b45309',
        },
        teal: {
          iconBg: 'linear-gradient(145deg, #0d9488 0%, #0f766e 100%)',
          iconBgActive: 'linear-gradient(145deg, #14b8a6 0%, #0d9488 100%)',
          ring: '#14b8a6',
          activeBg: 'linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 100%)',
          textColorActive: '#0f766e',
        },
        blue: {
          iconBg: 'linear-gradient(145deg, #2563eb 0%, #1d4ed8 100%)',
          iconBgActive: 'linear-gradient(145deg, #3b82f6 0%, #2563eb 100%)',
          ring: '#3b82f6',
          activeBg: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
          textColorActive: '#1d4ed8',
        },
        rose: {
          iconBg: 'linear-gradient(145deg, #e11d48 0%, #be123c 100%)',
          iconBgActive: 'linear-gradient(145deg, #f43f5e 0%, #e11d48 100%)',
          ring: '#f43f5e',
          activeBg: 'linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)',
          textColorActive: '#be123c',
        },
      }
      return colorThemes[color] || colorThemes.cyan
    }

    const accentStyles = getAccentStyles(item.color)
    const styles = {
      iconBg: accentStyles.iconBg,
      iconBgActive: accentStyles.iconBgActive,
      iconBgHover: accentStyles.iconBg,
      iconColor: '#ffffff',
      iconColorActive: '#ffffff',
      textColor: '#475569',
      textColorActive: accentStyles.textColorActive,
      borderColor: '#e2e8f0',
      activeBg: accentStyles.activeBg,
      hoverBg: '#f8fafc',
      ring: accentStyles.ring,
    }

    // Collapsed mode: show only icon with tooltip
    if (isEffectivelyCollapsed && !isNested) {
      if (item.children) {
        const hasActiveChild = isChildActive(item)
        return (
          <TooltipProvider key={item.name} delayDuration={100}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => toggleGroup(item.name)}
                  className="group flex w-full items-center justify-center transition-all duration-200 relative my-0.5"
                >
                  <div
                    className={cn(
                      "flex items-center justify-center w-10 h-10 rounded-xl shadow-md transition-all duration-200",
                      "group-hover:shadow-lg group-hover:scale-110",
                      hasActiveChild && "ring-2 ring-white/30 ring-offset-1 ring-offset-slate-900"
                    )}
                    style={{
                      background: styles.iconBg,
                    }}
                  >
                    <Icon className="h-5 w-5 text-white transition-all duration-200" />
                  </div>
                  {openGroups[item.name] && (
                    <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white/80" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs font-medium bg-slate-800 text-white border-slate-700">
                <p className="font-semibold">{item.name}</p>
                {item.badge && <span className="ml-2 text-[10px] bg-white/20 px-1.5 py-0.5 rounded">{item.badge}</span>}
                {item.tooltip && <p className="text-slate-300 text-xs mt-0.5">{item.tooltip}</p>}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )
      }
      return (
        <TooltipProvider key={item.name} delayDuration={100}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href={item.href || '#'}
                prefetch={true}
                className="group flex items-center justify-center transition-all duration-200 my-0.5"
              >
                <div
                  className={cn(
                    "flex items-center justify-center w-10 h-10 rounded-xl shadow-md transition-all duration-200",
                    "group-hover:shadow-lg group-hover:scale-110",
                    isActive && "ring-2 ring-white/30 ring-offset-1 ring-offset-slate-900"
                  )}
                  style={{
                    background: styles.iconBg,
                  }}
                >
                  <Icon className="h-5 w-5 text-white transition-all duration-200" />
                </div>
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs font-medium bg-slate-800 text-white border-slate-700">
              <p className="font-semibold">{item.name}</p>
              {item.tooltip && <p className="text-slate-300 text-xs mt-0.5">{item.tooltip}</p>}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )
    }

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
                    className={cn(
                      "group flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold transition-all",
                      hasActiveChild
                        ? "shadow-sm"
                        : "hover:shadow-sm"
                    )}
                    style={hasActiveChild ? {
                      background: styles.activeBg,
                      color: styles.textColor,
                      borderLeft: `3px solid transparent`,
                      borderLeftColor: styles.textColor,
                    } : {
                      color: '#475569',
                      background: 'transparent',
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex items-center justify-center w-10 h-10 rounded-xl shadow-sm group-hover:shadow-md transition-all"
                        style={{ background: styles.iconBg }}
                      >
                        <Icon className="h-5 w-5 group-hover:scale-110 transition-transform" style={{ color: styles.iconColor }} />
                      </div>
                      <span className="text-[15px] tracking-tight">{item.name}</span>
                      {item.badge && (
                        <Badge
                          variant="secondary"
                          className="text-[10px] font-bold py-0.5 px-2 rounded-md shadow-sm"
                          style={{ background: styles.iconBg, color: '#ffffff' }}
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </div>
                    <div className={cn(
                      "transition-transform duration-200",
                      isOpen && "rotate-180"
                    )}>
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    </div>
                  </button>
                </CollapsibleTrigger>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                {item.tooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <CollapsibleContent className="pl-3 pt-1.5 pb-1 space-y-1">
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
                "group flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all relative",
                isNested && "ml-10 rounded-lg py-2.5",
                !isNested && "shadow-sm",
                isActive
                  ? "text-white shadow-lg"
                  : isNested
                    ? "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                    : "text-slate-700 hover:shadow-md",
              )}
              style={isActive ? {
                background: styles.iconBg,
              } : !isNested ? {
                background: styles.hoverBg,
                borderLeft: `3px solid transparent`,
              } : {}}
            >
              <div
                className={cn(
                  "flex items-center justify-center rounded-xl shadow-sm transition-all",
                  isNested ? "w-4 h-4" : "w-10 h-10"
                )}
                style={isNested ? {} : { background: isActive ? 'transparent' : styles.iconBg }}
              >
                <Icon className={cn(
                  "transition-transform group-hover:scale-110",
                  isNested ? "h-4 w-4" : "h-5 w-5",
                  isActive && "text-white",
                  !isActive && !isNested && "text-white"
                )} />
              </div>
              <span className={cn("text-[14px]", !isNested && "text-[15px] tracking-tight")}>{item.name}</span>
              {item.badge && (
                <Badge variant="secondary" className={cn(
                  "text-[10px] py-0 px-1.5 ml-auto font-bold",
                  item.badgeType === 'critical' && "bg-red-100 text-red-700",
                  item.badgeType === 'warning' && "bg-orange-100 text-orange-700",
                  item.badgeType === 'info' && "bg-blue-100 text-blue-700",
                )}>
                  {item.badge}
                </Badge>
              )}
              {isActive && !isNested && (
                <div
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-r-full"
                  style={{ background: 'rgba(255,255,255,0.8)' }}
                />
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
    <div className="flex h-screen flex-col bg-slate-50 overflow-hidden">
      {/* Mobile Header */}
      <header className="sticky top-0 z-50 flex h-16 items-center gap-4 border-b bg-white px-4 lg:hidden shadow-md shrink-0">
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="hover:bg-slate-100">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <div className="flex h-full flex-col">
              <div className="flex h-16 items-center gap-3 border-b px-6 bg-linear-to-r from-slate-900 via-cyan-900 to-slate-900 shadow-lg">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-cyan-400 to-cyan-500 shadow-lg backdrop-blur-sm">
                  <Shield className="h-5 w-5 text-white" />
                </div>
                <div>
                  <span className="font-bold text-white text-lg tracking-tight">Stock Audit Pro</span>
                  <p className="text-[10px] text-cyan-100 font-medium">Enterprise Stock Management</p>
                </div>
              </div>
              <nav className="flex-1 p-3 overflow-y-auto bg-linear-to-b from-white to-slate-50/50">
                <div className="space-y-1.5">
                  {/* Dashboard - standalone item */}
                  {renderNavItem(navigationGroups[0])}
                </div>
                <div className="my-3 mx-2 border-t border-slate-200" />
                <div className="space-y-1.5">
                  {/* Other navigation groups */}
                  {navigationGroups.slice(1).map((group) => renderNavItem(group))}
                </div>
              </nav>
              <div className="border-t p-4 space-y-2 bg-slate-50/50">
                {profile && (
                  <div className="mb-3 px-3 py-3 bg-linear-to-br from-slate-100 to-slate-50 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-full bg-linear-to-br from-slate-700 to-cyan-800 flex items-center justify-center shadow-md ring-2 ring-cyan-100">
                        <User className="h-4 w-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{userDisplayName}</p>
                        {profile.role && (
                          <p className="text-xs text-slate-500 capitalize font-medium">{profile.role}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                <Link
                  href="/dashboard/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200 hover:border-slate-300 transition-all"
                >
                  <Settings className="h-4 w-4" />
                  Settings
                </Link>
                <Link
                  href="/dashboard/help"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200 hover:border-slate-300 transition-all"
                >
                  <HelpCircle className="h-4 w-4" />
                  Help & Support
                </Link>
                <Button variant="ghost" className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200 font-semibold transition-all" onClick={handleLogout}>
                  <LogOut className="mr-3 h-4 w-4" />
                  Logout
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-slate-800 to-cyan-900 shadow-md">
            <Shield className="h-4 w-4 text-cyan-400" />
          </div>
          <span className="font-bold text-slate-800 text-base">Stock Audit Pro</span>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "hidden flex-col lg:flex transition-all duration-300 relative shrink-0",
            isEffectivelyCollapsed
              ? "w-16 bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900"
              : "w-72 bg-gradient-to-b from-white to-slate-50/50 border-r shadow-lg"
          )}
          onMouseEnter={() => sidebarCollapsed && setHoverExpanded(true)}
          onMouseLeave={() => setHoverExpanded(false)}
        >
          <div className={cn(
            "flex h-14 items-center gap-3 border-b shadow-lg",
            isEffectivelyCollapsed
              ? "justify-center bg-gradient-to-b from-slate-800 to-slate-900 border-slate-700"
              : "px-6 bg-gradient-to-r from-slate-900 via-cyan-900 to-slate-900"
          )}>
            {!isEffectivelyCollapsed && (
              <>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-500 shadow-lg backdrop-blur-sm">
                  <Shield className="h-4 w-4 text-white" />
                </div>
                <div>
                  <span className="font-bold text-white text-base tracking-tight">Stock Audit Pro</span>
                  <p className="text-[10px] text-cyan-100 font-medium">Enterprise Stock Management</p>
                </div>
              </>
            )}
            {isEffectivelyCollapsed && (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-600 shadow-lg">
                <Shield className="h-4 w-4 text-white" />
              </div>
            )}
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                  className={cn(
                    "absolute -right-3.5 top-24 rounded-full p-1.5 transition-all shadow-xl z-50 hover:scale-110 hover:shadow-2xl",
                    isEffectivelyCollapsed
                      ? "bg-slate-700 border-2 border-cyan-500 hover:bg-slate-600"
                      : "bg-white border-2 border-cyan-500 hover:bg-cyan-50"
                  )}
                >
                  <ChevronRight className={cn(
                    "h-4 w-4 transition-transform duration-300",
                    isEffectivelyCollapsed ? "text-cyan-400" : "text-cyan-600",
                    !sidebarCollapsed && "rotate-180"
                  )} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="font-medium bg-slate-800 text-white border-slate-700">
                {sidebarCollapsed ? "Pin sidebar open" : "Collapse sidebar"}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <nav className={cn(
            "flex-1 overflow-y-auto py-3",
            isEffectivelyCollapsed ? "px-1.5" : "px-3"
          )}>
            <div className="space-y-0.5">
              {/* Dashboard - standalone item */}
              {renderNavItem(navigationGroups[0])}
            </div>
            <div className={cn(
              "my-3 mx-2 border-t",
              isEffectivelyCollapsed ? "border-slate-700/50" : "border-slate-200"
            )} />
            <div className="space-y-0.5">
              {/* Other navigation groups */}
              {navigationGroups.slice(1).map((group) => renderNavItem(group))}
            </div>
          </nav>
          <div className={cn(
            "border-t space-y-1.5 backdrop-blur-sm",
            isEffectivelyCollapsed ? "p-1.5 bg-slate-900/50 border-slate-700/50" : "p-4 bg-slate-50/50"
          )}>
            {!isEffectivelyCollapsed && profile && (
              <div className="mb-3 px-3 py-3 bg-gradient-to-br from-slate-100 to-slate-50 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-slate-700 to-cyan-800 flex items-center justify-center shadow-md ring-2 ring-cyan-100">
                    <User className="h-4 w-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{userDisplayName}</p>
                    {profile.role && (
                      <p className="text-xs text-slate-500 capitalize font-medium">{profile.role}</p>
                    )}
                  </div>
                </div>
              </div>
            )}
            {isEffectivelyCollapsed && profile && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center justify-center mb-1">
                      <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center shadow-md">
                        <User className="h-4 w-4 text-slate-300" />
                      </div>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="bg-slate-800 text-white border-slate-700">
                    <p className="font-semibold">{userDisplayName}</p>
                    {profile.role && <p className="text-slate-300 capitalize">{profile.role}</p>}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            <div className={cn("flex", isEffectivelyCollapsed ? "flex-col gap-1" : "gap-2")}>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href="/dashboard/settings"
                      className={cn(
                        "flex items-center gap-2 transition-all duration-200",
                        isEffectivelyCollapsed
                          ? "justify-center p-1.5"
                          : "flex-1 justify-center rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200 hover:border-slate-300 hover:shadow-sm"
                      )}
                    >
                      <div className={cn(
                        isEffectivelyCollapsed && "flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 shadow-md hover:from-slate-600 hover:to-slate-700 transition-all duration-200 hover:shadow-lg hover:scale-105"
                      )}>
                        <Settings className={cn("h-4 w-4", isEffectivelyCollapsed && "text-slate-400")} />
                      </div>
                      {!isEffectivelyCollapsed && <span className="text-xs font-semibold">Settings</span>}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side={isEffectivelyCollapsed ? "right" : "top"} className={isEffectivelyCollapsed ? "bg-slate-800 text-white border-slate-700" : ""}>Settings</TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href="/dashboard/help"
                      className={cn(
                        "flex items-center gap-2 transition-all duration-200",
                        isEffectivelyCollapsed
                          ? "justify-center p-1.5"
                          : "flex-1 justify-center rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200 hover:border-slate-300 hover:shadow-sm"
                      )}
                    >
                      <div className={cn(
                        isEffectivelyCollapsed && "flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 shadow-md hover:from-slate-600 hover:to-slate-700 transition-all duration-200 hover:shadow-lg hover:scale-105"
                      )}>
                        <HelpCircle className={cn("h-4 w-4", isEffectivelyCollapsed && "text-slate-400")} />
                      </div>
                      {!isEffectivelyCollapsed && <span className="text-xs font-semibold">Help</span>}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side={isEffectivelyCollapsed ? "right" : "top"} className={isEffectivelyCollapsed ? "bg-slate-800 text-white border-slate-700" : ""}>Help & Support</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  {isEffectivelyCollapsed ? (
                    <button
                      className="flex items-center justify-center p-1.5 w-full"
                      onClick={handleLogout}
                    >
                      <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-b from-red-600/30 to-red-700/40 shadow-md hover:from-red-500/50 hover:to-red-600/60 transition-all duration-200 hover:shadow-lg hover:scale-105">
                        <LogOut className="h-4 w-4 text-red-400" />
                      </div>
                    </button>
                  ) : (
                    <Button
                      variant="ghost"
                      className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200 font-semibold transition-all hover:shadow-sm"
                      onClick={handleLogout}
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Logout
                    </Button>
                  )}
                </TooltipTrigger>
                {isEffectivelyCollapsed && <TooltipContent side="right" className="bg-slate-800 text-white border-slate-700">Logout</TooltipContent>}
              </Tooltip>
            </TooltipProvider>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="container mx-auto p-6 md:p-8 lg:p-10 max-w-400">{children}</div>
        </main>
      </div>
      <Toaster richColors position="top-right" />
    </div>
  )
}
