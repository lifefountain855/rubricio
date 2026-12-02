import { Label as LabelPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Label({ className, ...props }) {
  return <LabelPrimitive.Root data-slot="label" className={cn('text-sm font-semibold text-foreground', className)} {...props} />
}
