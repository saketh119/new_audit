export function formatDateDDMMYYYY(date: string | Date): string {
  if (!date) return "-"
  const str = typeof date === "string" ? date : date.toISOString()
  // If we have a simple date (YYYY-MM-DD), avoid timezone shifts and format directly
  const m = str.match(/^\d{4}-\d{2}-\d{2}$/)
  if (m) {
    const [y, mo, d] = str.split("-")
    return `${d}/${mo}/${y}`
  }
  // For ISO strings with time, normalize and format
  try {
    const dt = new Date(str)
    const y = dt.getFullYear()
    const mo = String(dt.getMonth() + 1).padStart(2, "0")
    const d = String(dt.getDate()).padStart(2, "0")
    return `${d}/${mo}/${y}`
  } catch {
    return str
  }
}
