import { cva } from "class-variance-authority";

export const buttonVariants = cva(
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
          "bg-brand-pink text-ink brutal-border brutal-shadow uppercase tracking-wider font-display brutal-press",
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

export const toggleVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium cursor-pointer transition-colors hover:bg-muted hover:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed data-[state=on]:bg-accent data-[state=on]:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline:
          "border border-input bg-transparent shadow-sm hover:bg-accent hover:text-accent-foreground",
      },
      size: {
        default: "h-9 px-2 min-w-9",
        sm: "h-8 px-1.5 min-w-8",
        lg: "h-10 px-2.5 min-w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
