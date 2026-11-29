import { forwardRef } from 'react'

// Local shadcn-style primitive: project components share one accessible button base.
export const Button = forwardRef(function Button({ className = '', type = 'button', ...props }, ref) {
  return <button ref={ref} type={type} className={`inline-flex items-center justify-center rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${className}`} {...props} />
})
