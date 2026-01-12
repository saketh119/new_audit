import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Edit, User, Phone, CreditCard, TrendingUp, Package } from "lucide-react"
import Link from "next/link"
import { formatINR } from "@/lib/currency"

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login")
  }

  // Fetch customer details
  const { data: customer, error } = await supabase
    .from("customers")
    .select("*")
    .eq("id", id)
    .single()

  if (error || !customer) {
    redirect("/dashboard/customers")
  }

  // Fetch customer's unbilled stock
  const { data: unbilledStock } = await supabase
    .from("unbilled_stock")
    .select(`
      *,
      products (name, unit)
    `)
    .eq("customer_id", id)
    .eq("status", "pending")

  // Fetch customer's due stock
  const { data: dueStock } = await supabase
    .from("customer_due_stock")
    .select(`
      *,
      products (name, unit)
    `)
    .eq("customer_id", id)
    .eq("is_delivered", false)

  const totalUnbilled = unbilledStock?.reduce((sum, item) => sum + item.total_value, 0) || 0
  const totalDue = dueStock?.reduce((sum, item) => sum + item.total_amount, 0) || 0
  const availableCredit = customer.credit_limit - customer.current_outstanding

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500">Active</Badge>
      case "blocked":
        return <Badge variant="destructive">Blocked</Badge>
      case "inactive":
        return <Badge variant="secondary">Inactive</Badge>
      default:
        return <Badge>{status}</Badge>
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/customers">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold">{customer.name}</h1>
            <p className="text-slate-600">Customer Details</p>
          </div>
        </div>
        <Button asChild>
          <Link href={`/dashboard/customers/${id}/edit`}>
            <Edit className="h-4 w-4 mr-2" />
            Edit Customer
          </Link>
        </Button>
      </div>

      {/* Customer Info Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Credit Limit</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatINR(customer.credit_limit)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${customer.current_outstanding > 0 ? 'text-red-600' : ''}`}>
              {formatINR(customer.current_outstanding)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available Credit</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${availableCredit < 0 ? 'text-red-600' : 'text-green-600'}`}>
              {formatINR(availableCredit)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <User className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="pt-1">{getStatusBadge(customer.status)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Customer Details */}
      <Card>
        <CardHeader>
          <CardTitle>Contact Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-sm text-slate-500">Name</p>
              <p className="font-medium">{customer.name}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Mobile Number</p>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-slate-400" />
                <p className="font-medium">{customer.mobile_number}</p>
              </div>
            </div>
            {customer.email && (
              <div>
                <p className="text-sm text-slate-500">Email</p>
                <p className="font-medium">{customer.email}</p>
              </div>
            )}
            {customer.address && (
              <div className="md:col-span-2">
                <p className="text-sm text-slate-500">Address</p>
                <p className="font-medium">{customer.address}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pending Transactions */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Unbilled Stock */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Pending Unbilled Stock
            </CardTitle>
            <CardDescription>
              Items provided but not yet billed
            </CardDescription>
          </CardHeader>
          <CardContent>
            {unbilledStock && unbilledStock.length > 0 ? (
              <div className="space-y-3">
                <div className="text-2xl font-bold text-orange-600">
                  {formatINR(totalUnbilled)}
                </div>
                <div className="space-y-2">
                  {unbilledStock.slice(0, 5).map((item) => (
                    <div key={item.id} className="flex justify-between text-sm border-b pb-2">
                      <span>{item.products?.name}</span>
                      <span className="font-medium">
                        {item.quantity} {item.products?.unit} - {formatINR(item.total_value)}
                      </span>
                    </div>
                  ))}
                  {unbilledStock.length > 5 && (
                    <p className="text-sm text-slate-500">
                      +{unbilledStock.length - 5} more items
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-slate-500">No pending unbilled stock</p>
            )}
          </CardContent>
        </Card>

        {/* Due Stock */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Pending Due Stock
            </CardTitle>
            <CardDescription>
              Items paid but not yet delivered
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dueStock && dueStock.length > 0 ? (
              <div className="space-y-3">
                <div className="text-2xl font-bold text-blue-600">
                  {formatINR(totalDue)}
                </div>
                <div className="space-y-2">
                  {dueStock.slice(0, 5).map((item) => (
                    <div key={item.id} className="flex justify-between text-sm border-b pb-2">
                      <span>{item.products?.name}</span>
                      <span className="font-medium">
                        {item.quantity} {item.products?.unit} - {formatINR(item.total_amount)}
                      </span>
                    </div>
                  ))}
                  {dueStock.length > 5 && (
                    <p className="text-sm text-slate-500">
                      +{dueStock.length - 5} more items
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-slate-500">No pending due stock</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
