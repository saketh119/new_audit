"use client"

import { useRouter } from "next/navigation"
import { ChevronLeft } from "lucide-react"

export function StaffUsageBackButton() {
  const router = useRouter()

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => router.back()}
        className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to Staff Usage
      </button>
    </div>
  )
}
