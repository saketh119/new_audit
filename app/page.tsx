import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Package, BarChart3, Users, TrendingUp } from "lucide-react"

export default function HomePage() {
  return (
    <div className="flex min-h-svh flex-col bg-gradient-to-br from-slate-50 via-white to-blue-50">
      <header className="border-b bg-white/80 backdrop-blur-sm">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600">
              <Package className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold text-slate-900">Stock Audit</span>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" asChild>
              <Link href="/auth/login">Login</Link>
            </Button>
            <Button asChild>
              <Link href="/auth/sign-up">Sign Up</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="container mx-auto px-4 py-16 md:py-24">
          <div className="flex flex-col items-center text-center space-y-8">
            <div className="space-y-4 max-w-3xl">
              <h1 className="text-4xl md:text-6xl font-bold text-slate-900 text-balance">
                Complete Stock & Finance Audit System
              </h1>
              <p className="text-lg md:text-xl text-slate-600 text-balance">
                Streamline your retail operations with powerful inventory tracking, bill management, and financial
                reconciliation tools.
              </p>
            </div>
            <div className="flex gap-4">
              <Button size="lg" asChild>
                <Link href="/auth/sign-up">Get Started</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/auth/login">Login</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="container mx-auto px-4 py-16">
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col items-center text-center p-6 rounded-lg bg-white shadow-sm border">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100 mb-4">
                <Package className="h-6 w-6 text-blue-600" />
              </div>
              <h3 className="font-semibold text-lg mb-2 text-slate-900">Stock Management</h3>
              <p className="text-sm text-slate-600">Track unbilled stock, warehouse due, and closing stock with ease</p>
            </div>

            <div className="flex flex-col items-center text-center p-6 rounded-lg bg-white shadow-sm border">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-100 mb-4">
                <BarChart3 className="h-6 w-6 text-green-600" />
              </div>
              <h3 className="font-semibold text-lg mb-2 text-slate-900">Bill Editing</h3>
              <p className="text-sm text-slate-600">Manage and edit bills efficiently with detailed item tracking</p>
            </div>

            <div className="flex flex-col items-center text-center p-6 rounded-lg bg-white shadow-sm border">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-100 mb-4">
                <Users className="h-6 w-6 text-purple-600" />
              </div>
              <h3 className="font-semibold text-lg mb-2 text-slate-900">Staff Usage</h3>
              <p className="text-sm text-slate-600">Monitor and approve staff product usage with approval workflows</p>
            </div>

            <div className="flex flex-col items-center text-center p-6 rounded-lg bg-white shadow-sm border">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-100 mb-4">
                <TrendingUp className="h-6 w-6 text-orange-600" />
              </div>
              <h3 className="font-semibold text-lg mb-2 text-slate-900">Analytics</h3>
              <p className="text-sm text-slate-600">Get insights with comprehensive transaction records and reports</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-white/80 backdrop-blur-sm py-8">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-slate-600">&copy; 2026 Stock Audit. All rights reserved.</p>
            <div className="flex gap-6">
              <Link href="/policies/privacy" className="text-sm text-slate-600 hover:text-blue-600 transition-colors">
                Privacy Policy
              </Link>
              <Link href="/policies/terms" className="text-sm text-slate-600 hover:text-blue-600 transition-colors">
                Terms of Service
              </Link>
              <Link href="/policies/refund" className="text-sm text-slate-600 hover:text-blue-600 transition-colors">
                Refund Policy
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
