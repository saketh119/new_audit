"use client"

import { format } from "date-fns"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, XCircle, Clock } from "lucide-react"

interface Import {
  id: string
  file_name: string
  import_type: string
  records_imported: number
  status: string
  error_message: string | null
  created_at: string
}

export function ImportHistory({ data }: { data: Import[] }) {
  if (data.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-slate-500">No import history available</div>
    )
  }

  return (
    <div className="space-y-3">
      {data.map((item) => (
        <div key={item.id} className="flex items-center justify-between rounded-lg border p-4">
          <div className="flex items-center gap-4">
            {item.status === "completed" && <CheckCircle2 className="h-5 w-5 text-green-600" />}
            {item.status === "failed" && <XCircle className="h-5 w-5 text-red-600" />}
            {item.status === "processing" && <Clock className="h-5 w-5 text-orange-600" />}

            <div>
              <p className="font-medium text-slate-900">{item.file_name}</p>
              <p className="text-sm text-slate-600">
                {format(new Date(item.created_at), "MMM dd, yyyy hh:mm a")} • {item.records_imported} records
              </p>
              {item.error_message && <p className="text-sm text-red-600 mt-1">{item.error_message}</p>}
            </div>
          </div>

          <Badge
            variant={item.status === "completed" ? "default" : item.status === "failed" ? "destructive" : "secondary"}
          >
            {item.import_type}
          </Badge>
        </div>
      ))}
    </div>
  )
}
