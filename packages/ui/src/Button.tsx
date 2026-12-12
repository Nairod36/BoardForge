import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

const buttonVariants = cva(
  'btn inline-flex items-center justify-center transition-colors disabled:pointer-events-none disabled:opacity-35',
  {
    variants: {
      variant: {
        default: 'btn-primary',
        outline: 'btn-outline',
        ghost: 'btn-ghost',
        active: 'btn-active',
        danger: 'btn-danger',
      },
      size: { default: 'btn-text', icon: 'btn-icon', small: 'btn-small' },
    },
    defaultVariants: { variant: 'ghost', size: 'default' },
  },
)
export function Button({
  variant,
  size,
  asChild = false,
  className,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Tag = asChild ? Slot : 'button'
  return <Tag className={buttonVariants({ variant, size, className })} {...props} />
}
