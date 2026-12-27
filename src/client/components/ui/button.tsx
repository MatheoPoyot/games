import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

// The taste skill's "pill" button look: one filled primary, tonal secondaries (8% ink);
// hover steps the fill 14% toward the ink and lifts 1px, press sinks 1px.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-base font-semibold whitespace-nowrap transition-[background-color,color,text-decoration-color,transform] duration-150 ease-[cubic-bezier(.2,.8,.2,1)] outline-none active:translate-y-px active:scale-[0.985] active:duration-90 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground [@media(hover:hover)and(pointer:fine)]:hover:-translate-y-px [@media(hover:hover)and(pointer:fine)]:hover:bg-[color-mix(in_oklab,var(--primary)_86%,var(--foreground))]",
        destructive:
          "bg-destructive text-white [@media(hover:hover)and(pointer:fine)]:hover:-translate-y-px [@media(hover:hover)and(pointer:fine)]:hover:bg-[color-mix(in_oklab,var(--destructive)_86%,black)]",
        outline:
          "border border-input bg-transparent hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]",
        secondary:
          "bg-secondary text-secondary-foreground [@media(hover:hover)and(pointer:fine)]:hover:-translate-y-px hover:bg-[color-mix(in_oklab,var(--foreground)_14%,var(--card))]",
        ghost:
          "hover:bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)]",
        link: "text-primary underline underline-offset-4",
      },
      size: {
        default: "h-11 px-6 has-[>svg]:px-5",
        xs: "h-8 gap-1 px-2 text-sm has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-10 gap-1.5 px-4 text-sm has-[>svg]:px-3",
        lg: "h-auto min-h-12 py-2 whitespace-normal px-6 has-[>svg]:px-5",
        xl: "h-auto min-h-12 py-2 whitespace-normal px-6 has-[>svg]:px-5",
        icon: "size-11 rounded-full",
        "icon-xs": "size-8 rounded-full [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-10 rounded-full",
        "icon-lg": "size-12 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
