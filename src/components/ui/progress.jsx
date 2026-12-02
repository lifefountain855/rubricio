import { motion } from 'framer-motion'
import { Progress as ProgressPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Progress({ value, className, indicatorClassName, ...props }) {
  return (
    <ProgressPrimitive.Root value={value} className={cn('relative h-2 overflow-hidden rounded-full bg-muted', className)} {...props}>
      <ProgressPrimitive.Indicator asChild>
        <motion.div
          className={cn('h-full w-full origin-left rounded-full bg-primary', indicatorClassName)}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: value / 100 }}
          transition={{ type: 'spring', stiffness: 130, damping: 26 }}
        />
      </ProgressPrimitive.Indicator>
    </ProgressPrimitive.Root>
  )
}
