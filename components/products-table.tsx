"use client"

import { useState } from "react"
import type { Product } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, Pencil, Trash2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { formatINR } from "@/lib/currency"

interface ProductsTableProps {
  data: Product[]
}

export function ProductsTable({ data }: ProductsTableProps) {
  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [isDeleting, setIsDeleting] = useState<string | null>(null)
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
    if (!confirm("Are you sure you want to delete this product?")) {
      return
    }

    setIsDeleting(id)
    try {
      const response = await fetch(`/api/products?id=${id}`, {
        method: "DELETE",
      })

      if (!response.ok) throw new Error("Failed to delete product")

      router.refresh()
    } catch (error) {
      console.error("Error deleting product:", error)
      alert("Failed to delete product")
    } finally {
      setIsDeleting(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Filter by category" />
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
      </div>

      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap">P.Code</TableHead>
              <TableHead className="whitespace-nowrap">Product Description</TableHead>
              <TableHead className="whitespace-nowrap">Category</TableHead>
              <TableHead className="whitespace-nowrap">Pack Size</TableHead>
              <TableHead className="whitespace-nowrap">PV</TableHead>
              <TableHead className="whitespace-nowrap">DP(₹)</TableHead>
              <TableHead className="whitespace-nowrap">Qty.</TableHead>
              <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                  No products found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((product) => {
                const isLowStock = product.current_stock <= product.min_stock_level
                return (
                  <TableRow key={product.id}>
                    <TableCell className="font-mono text-xs whitespace-nowrap">{product.product_code || "—"}</TableCell>
                    <TableCell className="font-medium min-w-[200px]">{product.name}</TableCell>
                    <TableCell className="whitespace-nowrap">{product.category || "N/A"}</TableCell>
                    <TableCell className="whitespace-nowrap">{product.unit}</TableCell>
                    <TableCell className="whitespace-nowrap">{product.pv?.toFixed(2) || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">{product.distributor_price ? formatINR(product.distributor_price) : "—"}</TableCell>
                    <TableCell className={`whitespace-nowrap ${isLowStock ? "text-orange-600 font-semibold" : ""}`}>
                      {product.current_stock}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/dashboard/products/${product.id}`}>
                            <Pencil className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(product.id)}
                          disabled={isDeleting === product.id}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
