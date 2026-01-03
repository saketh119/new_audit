/**
 * Currency formatting utilities for Indian Rupees (INR)
 * 
 * ALL CALCULATIONS IN THIS APPLICATION ARE IN INDIAN RUPEES (₹) ONLY
 * 
 * This module provides consistent formatting for monetary values across the application.
 * Uses the Indian numbering system (Lakhs and Crores) for large amounts.
 */

/**
 * Format a number as Indian Rupees with proper Indian number system formatting
 * @param amount - The amount to format
 * @param decimals - Number of decimal places (default: 2)
 * @returns Formatted string with ₹ symbol
 */
export function formatINR(amount: number | null | undefined, decimals: number = 2): string {
  if (amount === null || amount === undefined) {
    return '₹0.00'
  }

  // Use Indian number system (lakhs and crores)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount)
}

/**
 * Format a number as Indian Rupees without decimals
 * @param amount - The amount to format
 * @returns Formatted string with ₹ symbol (no decimals)
 */
export function formatINRCompact(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) {
    return '₹0'
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

/**
 * Format large amounts in Indian shorthand (Lakhs/Crores)
 * @param amount - The amount to format
 * @returns Formatted string with L/Cr suffix
 */
export function formatINRShorthand(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) {
    return '₹0'
  }

  if (amount >= 10000000) {
    // 1 Crore or more
    return `₹${(amount / 10000000).toFixed(2)} Cr`
  } else if (amount >= 100000) {
    // 1 Lakh or more
    return `₹${(amount / 100000).toFixed(2)} L`
  } else if (amount >= 1000) {
    // 1 Thousand or more
    return `₹${(amount / 1000).toFixed(2)} K`
  }

  return formatINR(amount, 2)
}

/**
 * Parse INR string back to number
 * @param inrString - The INR formatted string
 * @returns Parsed number
 */
export function parseINR(inrString: string): number {
  return parseFloat(inrString.replace(/[₹,]/g, '')) || 0
}
