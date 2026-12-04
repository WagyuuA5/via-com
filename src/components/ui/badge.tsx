import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-150",
  {
    variants: {
      variant: {
        default: "border-transparent bg-surface-subtle text-primary",
        secondary: "border-transparent bg-muted text-muted-foreground",
        outline: "border-border bg-background text-foreground",
        success:
          "border-transparent bg-success-subtle text-success-foreground",
        warning:
          "border-transparent bg-warning-subtle text-warning-foreground",
        destructive:
          "border-transparent bg-destructive-subtle text-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
