import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-bold cursor-pointer transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground brutal-border brutal-shadow-sm brutal-press",
        destructive:
          "bg-destructive text-destructive-foreground brutal-border brutal-shadow-sm brutal-press",
        outline:
          "bg-paper text-ink brutal-border brutal-shadow-sm hover:bg-brand-yellow brutal-press",
        secondary:
          "bg-secondary text-secondary-foreground brutal-border brutal-shadow-sm brutal-press",
        ghost: "hover:bg-brand-yellow/60 text-ink",
        link: "text-ink underline underline-offset-4 font-bold",
        brutalYellow:
          "bg-brand-yellow text-ink brutal-border brutal-shadow uppercase tracking-wider font-display brutal-press",
        brutalPink:
          "bg-brand-pink text-paper brutal-border brutal-shadow uppercase tracking-wider font-display brutal-press",
        brutalCyan:
          "bg-brand-cyan text-ink brutal-border brutal-shadow uppercase tracking-wider font-display brutal-press",
        brutalLime:
          "bg-brand-lime text-ink brutal-border brutal-shadow uppercase tracking-wider font-display brutal-press",
        brutalOrange:
          "bg-brand-orange text-ink brutal-border brutal-shadow uppercase tracking-wider font-display brutal-press",
        brutalBlack:
          "bg-ink text-brand-yellow brutal-border brutal-shadow uppercase tracking-wider font-display hover:bg-brand-lime hover:text-ink brutal-press",
        google:
          "bg-[#FFFFFF] text-[#1F1F1F] border border-[#747775] font-medium text-[14px] leading-5 px-3 gap-2.5 hover:bg-[#F2F2F2]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
