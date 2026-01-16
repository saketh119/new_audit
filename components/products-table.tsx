"use client"

import { useState } from "react"
import type { Product } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, Pencil, Trash2, LayoutGrid, List } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { formatINR } from "@/lib/currency"
import { cn } from "@/lib/utils"

interface ProductsTableProps {
  data: Product[]
}

export function ProductsTable({ data }: ProductsTableProps) {
  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [isDeleting, setIsDeleting] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
  const router = useRouter()

  // Get unique categories
  const categories = Array.from(new Set(data.map((item) => item.category).filter(Boolean))) as string[]

  const filtered = data.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.category?.toLowerCase().includes(search.toLowerCase()) ||
      item.product_code?.toLowerCase().includes(search.toLowerCase())

    const matchesCategory = categoryFilter === "all" || item.category === categoryFilter

    return matchesSearch && matchesCategory
  })

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this product? This action cannot be undone.")) {
      return
    }

    setIsDeleting(id)
    try {
      const response = await fetch(`/api/products?id=${id}`, {
        method: "DELETE",
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Failed to delete product")
      }

      // Show success message
      alert("Product deleted successfully")
      router.refresh()
    } catch (error) {
      console.error("Error deleting product:", error)
      alert(error instanceof Error ? error.message : "Failed to delete product")
    } finally {
      setIsDeleting(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-3 px-6 pt-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-9"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-50 h-9">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category} value={category}>
                {category}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('grid')}
            className={cn(
              "h-9 rounded-none border-r",
              viewMode === 'grid' ? "bg-blue-50 text-blue-600" : "text-slate-600"
            )}
            title="Grid view"
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('table')}
            className={cn(
              "h-9 rounded-none",
              viewMode === 'table' ? "bg-blue-50 text-blue-600" : "text-slate-600"
            )}
            title="Table view"
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Grid View */}
      {viewMode === 'grid' && (
        <div className="max-h-[320px] overflow-x-scroll overflow-y-scroll w-full">
          <div style={{ minWidth: '1800px' }}>
            <div className="p-6">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500">
              <Search className="h-12 w-12 text-slate-300 mb-3" />
              <p className="text-sm font-medium">No products found</p>
              <p className="text-xs text-slate-400">Try adjusting your search or filter</p>
            </div>
          ) : (
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((product) => (
                <div
                  key={product.id}
                  className="group relative bg-white border border-slate-200 rounded-xl p-4 hover:shadow-lg hover:border-blue-200 transition-all duration-200"
                >
                  <div className="flex flex-col h-full">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="text-xs font-mono text-slate-500 mb-1">
                          [{product.product_code || "N/A"}]
                        </div>
                        <h3 className="font-semibold text-slate-900 text-sm leading-tight mb-1 line-clamp-2">
                          {product.name}
                        </h3>
                        {product.category && (
                          <Badge variant="secondary" className="text-xs">
                            {product.category}
                          </Badge>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex-1 space-y-2 text-xs text-slate-600 mb-3">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Pack Size:</span>
                        <span className="font-medium">{product.unit}</span>
                      </div>
                      {product.pv != null && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">PV:</span>
                          <span className="font-medium">{product.pv?.toFixed(2)}</span>
                        </div>
                      )}
                      {product.distributor_price != null && (
                        <div className="flex justify-between items-center pt-1 border-t border-slate-100">
                          <span className="text-slate-500">DP:</span>
                          <span className="text-base font-bold text-blue-600">
                            {formatINR(product.distributor_price)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2 pt-3 border-t border-slate-100">
                      <Link href={`/dashboard/products/${product.id}`} className="flex-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full h-8 text-xs hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300"
                        >
                          <Pencil className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(product.id)}
                        disabled={isDeleting === product.id}
                        className="h-8 w-8 p-0 text-red-600 hover:bg-red-50 hover:border-red-300 disabled:opacity-50"
                      >
                        {isDeleting === product.id ? (
                          <div className="h-3 w-3 animate-spin rounded-full border-2 border-red-600 border-t-transparent" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
            </div>
          </div>
        </div>
      )}

      {/* Table View */}
      {viewMode === 'table' && (
        <div className="border-t border-slate-200">
          <div style={{ minWidth: '1800px' }}>
            <Table className="overflow-visible">
            <TableHeader>
              <TableRow className="bg-linear-r from-slate-50 to-slate-100/50 border-b-2 border-slate-200">
                <TableHead className="font-bold text-slate-700">P.Code</TableHead>
                <TableHead className="font-bold text-slate-700">Product Description</TableHead>
                <TableHead className="font-bold text-slate-700">Category</TableHead>
                <TableHead className="font-bold text-slate-700">Pack Size</TableHead>
                <TableHead className="font-bold text-slate-700">PV</TableHead>
                <TableHead className="font-bold text-slate-700">DP(₹)</TableHead>
                <TableHead className="text-right font-bold text-slate-700">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16">
                    <div className="flex flex-col items-center gap-2">
                      <Search className="h-12 w-12 text-slate-300" />
                      <p className="text-sm font-medium text-slate-600">No products found</p>
                      <p className="text-xs text-slate-400">Try adjusting your search or filter</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((product) => (
                  <TableRow 
                    key={product.id} 
                    className="hover:bg-linear-to-r hover:from-blue-50/50 hover:to-transparent border-b border-slate-100 transition-colors"
                  >
                    <TableCell className="font-mono text-xs text-slate-600 font-medium">
                      {product.product_code || "—"}
                    </TableCell>
                    <TableCell className="font-semibold text-slate-900">{product.name}</TableCell>
                    <TableCell>
                      {product.category ? (
                        <Badge variant="secondary" className="text-xs">
                          {product.category}
                        </Badge>
                      ) : (
                        <span className="text-slate-400">N/A</span>
                      )}
                    </TableCell>
                    <TableCell className="text-slate-700">{product.unit}</TableCell>
                    <TableCell className="text-slate-700 font-medium">
                      {product.pv?.toFixed(2) || "—"}
                    </TableCell>
                    <TableCell className="text-blue-600 font-bold">
                      {product.distributor_price ? formatINR(product.distributor_price) : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Link href={`/dashboard/products/${product.id}`}>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 hover:bg-blue-50 hover:text-blue-600"
                            title="Edit product"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(product.id)}
                          disabled={isDeleting === product.id}
                          className="h-8 w-8 p-0 text-red-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                          title="Delete product"
                        >
                          {isDeleting === product.id ? (
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-red-600 border-t-transparent" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </div>
        </div>
      )}
    </div>
  )
}
