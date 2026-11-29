import { forwardRef } from 'react'

// Local shadcn-style Card primitive for consistent surfaces and focus treatment.
export const Card = forwardRef(function Card({ className = '', ...props }, ref) {
  return <article ref={ref} className={`rounded-xl border border-slate-200 bg-white text-slate-950 shadow-sm ${className}`} {...props} />
})
