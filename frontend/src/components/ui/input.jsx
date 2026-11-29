import { forwardRef } from 'react'

// Local shadcn-style Input primitive used by search and AI forms.
export const Input = forwardRef(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={`flex h-10 w-full rounded-md bg-transparent px-3 py-2 text-sm outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-emerald-500 ${className}`} {...props} />
})
