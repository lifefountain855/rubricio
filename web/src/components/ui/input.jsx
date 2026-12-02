import { cn } from '@/lib/utils'

const fieldClass = 'w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:opacity-50'

export function Input({ className, type, ...props }) {
  return <input type={type} data-slot="input" className={cn(fieldClass, 'h-10', className)} {...props} />
}

export function Textarea({ className, ...props }) {
  return <textarea data-slot="textarea" className={cn(fieldClass, 'min-h-18 resize-y', className)} {...props} />
}

export function NativeSelect({ className, ...props }) {
  return <select data-slot="native-select" className={cn(fieldClass, 'h-10', className)} {...props} />
}
