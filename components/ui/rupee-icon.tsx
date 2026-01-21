import React from "react"

interface RupeeIconProps extends React.SVGProps<SVGSVGElement> {
  className?: string
}

export function IndianRupee({ className, ...props }: RupeeIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M6 3h12" />
      <path d="M6 8h12" />
      <path d="m6 21 3-6c2.5-2.5 4.5-4 8-4" />
      <path d="M12 3c-2.5 0-4 2-4 4s1.5 4 4 4c2 0 3.5-1.5 3.5-3.5" />
    </svg>
  )
}
