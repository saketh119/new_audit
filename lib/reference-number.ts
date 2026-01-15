/**
 * Utility functions for generating unique reference numbers
 */

/**
 * Generates an unbilled stock reference number in format: UBS-YYYYMMDD-XXXXXX
 * @param sequence - Optional sequence number (if not provided, generates random)
 * @returns Generated reference number string
 */
export function generateUnbilledStockReference(sequence?: number): string {
  const today = new Date()
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '')
  
  // Use provided sequence or generate random 6-digit number
  const seqNum = sequence ?? Math.floor(Math.random() * 999999)
  const paddedSeq = String(seqNum).padStart(6, '0')
  
  return `UBS-${dateStr}-${paddedSeq}`
}

/**
 * Validates if a string matches the unbilled stock reference number format
 * @param reference - Reference number to validate
 * @returns true if valid, false otherwise
 */
export function isValidUnbilledStockReference(reference: string): boolean {
  const pattern = /^UBS-\d{8}-\d{6}$/
  return pattern.test(reference)
}

/**
 * Extracts date from unbilled stock reference number
 * @param reference - Reference number in format UBS-YYYYMMDD-XXXXXX
 * @returns Date object or null if invalid
 */
export function getDateFromReference(reference: string): Date | null {
  const match = reference.match(/^UBS-(\d{4})(\d{2})(\d{2})-\d{6}$/)
  if (!match) return null
  
  const [, year, month, day] = match
  return new Date(`${year}-${month}-${day}`)
}
