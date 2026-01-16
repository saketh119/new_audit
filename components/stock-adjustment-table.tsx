"use client"

import { useState, useEffect } from "react"
import { supabase } from "@/lib/supabase/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, RefreshCw, Package, Users, AlertTriangle } from "lucide-react"
import { toast } from "sonner"

interface ExcessStockRecord {
  id: string
  product_id: string
  product_name: string
  excess_quantity: number
  available_quantity: number
  expiry_date: string | null
  recorded_by_name: string
  recorded_date: string
  notes: string | null
  status: "fully_used" | "expired" | "expiring_soon" | "available"
}

interface SubstitutionRecord {
  id: string
  customer_name: string
  customer_mobile: string | null
  customer_address: string | null
  substitution_date: string
  billed_products: Array<{ product_name: string; quantity: number }>
  given_products: Array<{ product_name: string; quantity: number }>
  notes: string | null
  created_at: string
}

export function StockAdjustmentTable() {
  const [excessStock, setExcessStock] = useState<ExcessStockRecord[]>([])
  const [substitutions, setSubstitutions] = useState<SubstitutionRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [excessDateFrom, setExcessDateFrom] = useState("")
  const [excessDateTo, setExcessDateTo] = useState("")
  const [substitutionDateFrom, setSubstitutionDateFrom] = useState("")
  const [substitutionDateTo, setSubstitutionDateTo] = useState("")

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setIsLoading(true)
    await Promise.all([loadExcessStock(), loadSubstitutions()])
    setIsLoading(false)
  }

  const loadExcessStock = async () => {
    try {
      let query = supabase
        .from("excess_stock_details")
        .select("*")
        .order("recorded_date", { ascending: false })

      const { data, error } = await query

      if (error) throw error
      setExcessStock(data || [])
    } catch (error) {
      console.error("Error loading excess stock:", error)
      toast.error("Failed to load excess stock")
    }
  }

  const loadSubstitutions = async () => {
    try {
      const { data, error } = await supabase
        .from("product_substitutions")
        .select("*")
        .order("substitution_date", { ascending: false })

      if (error) throw error
      setSubstitutions(data || [])
    } catch (error) {
      console.error("Error loading substitutions:", error)
      toast.error("Failed to load substitutions")
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "fully_used":
        return <Badge variant="secondary">Fully Used</Badge>
      case "expired":
        return <Badge className="bg-red-600 text-white">Expired</Badge>
      case "expiring_soon":
        return <Badge className="bg-amber-600 text-white">Expiring Soon</Badge>
      case "available":
        return <Badge className="bg-green-600 text-white">Available</Badge>
      default:
        return <Badge>{status}</Badge>
    }
  }

  const filteredExcessStock = excessStock.filter(record => {
    if (excessDateFrom && record.recorded_date < excessDateFrom) return false
    if (excessDateTo && record.recorded_date > excessDateTo) return false
    return true
  })

  const filteredSubstitutions = substitutions.filter(record => {
    if (substitutionDateFrom && record.substitution_date < substitutionDateFrom) return false
    if (substitutionDateTo && record.substitution_date > substitutionDateTo) return false
    return true
  })

  return (
    <div className="space-y-4">
      <Tabs defaultValue="excess" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="excess" className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            Excess Stock
          </TabsTrigger>
          <TabsTrigger value="substitutions" className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4" />
            Substitutions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="excess" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Filter by Recorded Date
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="excess-date-from">From</Label>
                  <Input
                    id="excess-date-from"
                    type="date"
                    value={excessDateFrom}
                    onChange={(e) => setExcessDateFrom(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="excess-date-to">To</Label>
                  <Input
                    id="excess-date-to"
                    type="date"
                    value={excessDateTo}
                    onChange={(e) => setExcessDateTo(e.target.value)}
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setExcessDateFrom("")
                      setExcessDateTo("")
                    }}
                    className="w-full"
                  >
                    Clear Filter
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Excess Stock Records</CardTitle>
              <CardDescription>
                Total: {filteredExcessStock.length} records
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8 text-slate-500">Loading...</div>
              ) : filteredExcessStock.length === 0 ? (
                <div className="text-center py-8 text-slate-500">No excess stock records found</div>
              ) : (
                <div className="max-h-[320px] overflow-x-scroll overflow-y-scroll w-full">
                  <div style={{ minWidth: '1800px' }}>
                    <table className="w-full text-sm overflow-visible">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="text-left p-3 font-medium">Product</th>
                        <th className="text-center p-3 font-medium">Excess Qty</th>
                        <th className="text-center p-3 font-medium">Available</th>
                        <th className="text-center p-3 font-medium">Status</th>
                        <th className="text-center p-3 font-medium">Expiry</th>
                        <th className="text-left p-3 font-medium">Recorded By</th>
                        <th className="text-center p-3 font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredExcessStock.map((record) => (
                        <tr key={record.id} className="border-t hover:bg-slate-50">
                          <td className="p-3">{record.product_name}</td>
                          <td className="p-3 text-center">{record.excess_quantity}</td>
                          <td className="p-3 text-center font-medium">{record.available_quantity}</td>
                          <td className="p-3 text-center">{getStatusBadge(record.status)}</td>
                          <td className="p-3 text-center">
                            {record.expiry_date ? (
                              <span className={record.status === "expired" || record.status === "expiring_soon" ? "text-red-600 font-medium" : ""}>
                                {new Date(record.expiry_date).toLocaleDateString()}
                              </span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="p-3">{record.recorded_by_name}</td>
                          <td className="p-3 text-center">
                            {new Date(record.recorded_date).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="substitutions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Filter by Substitution Date
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="sub-date-from">From</Label>
                  <Input
                    id="sub-date-from"
                    type="date"
                    value={substitutionDateFrom}
                    onChange={(e) => setSubstitutionDateFrom(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sub-date-to">To</Label>
                  <Input
                    id="sub-date-to"
                    type="date"
                    value={substitutionDateTo}
                    onChange={(e) => setSubstitutionDateTo(e.target.value)}
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSubstitutionDateFrom("")
                      setSubstitutionDateTo("")
                    }}
                    className="w-full"
                  >
                    Clear Filter
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Product Substitution Records</CardTitle>
              <CardDescription>
                Total: {filteredSubstitutions.length} records
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8 text-slate-500">Loading...</div>
              ) : filteredSubstitutions.length === 0 ? (
                <div className="text-center py-8 text-slate-500">No substitution records found</div>
              ) : (
                <div className="space-y-4">
                  {filteredSubstitutions.map((record) => (
                    <Card key={record.id} className="border-l-4 border-l-blue-600">
                      <CardContent className="pt-6">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-3">
                            <div>
                              <div className="text-sm font-medium text-slate-500 mb-1 flex items-center gap-2">
                                <Users className="h-4 w-4" />
                                Customer
                              </div>
                              <div className="font-medium">{record.customer_name}</div>
                              {record.customer_mobile && (
                                <div className="text-sm text-slate-600">{record.customer_mobile}</div>
                              )}
                              {record.customer_address && (
                                <div className="text-sm text-slate-600">{record.customer_address}</div>
                              )}
                            </div>
                            <div>
                              <div className="text-sm font-medium text-slate-500 mb-1">Date</div>
                              <div>{new Date(record.substitution_date).toLocaleDateString()}</div>
                            </div>
                          </div>
                          
                          <div className="space-y-3">
                            <div>
                              <div className="text-sm font-medium text-slate-500 mb-2 flex items-center gap-2">
                                <AlertTriangle className="h-4 w-4" />
                                Billed Products
                              </div>
                              <div className="space-y-1">
                                {record.billed_products.map((item, idx) => (
                                  <div key={idx} className="text-sm bg-red-50 p-2 rounded">
                                    {item.product_name} × {item.quantity}
                                  </div>
                                ))}
                              </div>
                            </div>
                            
                            <div>
                              <div className="text-sm font-medium text-slate-500 mb-2 flex items-center gap-2">
                                <Package className="h-4 w-4" />
                                Given Products
                              </div>
                              <div className="space-y-1">
                                {record.given_products.map((item, idx) => (
                                  <div key={idx} className="text-sm bg-green-50 p-2 rounded">
                                    {item.product_name} × {item.quantity}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        {record.notes && (
                          <div className="mt-4 pt-4 border-t">
                            <div className="text-sm font-medium text-slate-500 mb-1">Notes</div>
                            <div className="text-sm text-slate-600">{record.notes}</div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end">
        <Button onClick={loadData} variant="outline" disabled={isLoading}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>
    </div>
  )
}
