"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type AccordionContextValue = {
  openValues: string[];
  toggle: (value: string) => void;
  idPrefix: string;
};

const AccordionContext = React.createContext<AccordionContextValue | null>(null);
const AccordionItemContext = React.createContext<string>("");

function sanitizeIdPart(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "-");
}

export type AccordionProps = React.HTMLAttributes<HTMLDivElement> & {
  type?: "single" | "multiple";
  collapsible?: boolean;
  defaultValue?: string | string[];
  idPrefix?: string;
};

/**
 * Accordion aksesibel tanpa Radix `useId()` non-deterministik.
 * ID trigger & panel diturunkan secara deterministik dari `value` item + `idPrefix`
 * sehingga 100% identik antara SSR dan hidrasi klien (tanpa suppressHydrationWarning).
 */
const Accordion = React.forwardRef<HTMLDivElement, AccordionProps>(
  (
    {
      type = "single",
      collapsible = true,
      defaultValue,
      idPrefix = "acc",
      className,
      children,
      ...props
    },
    ref
  ) => {
    const [openValues, setOpenValues] = React.useState<string[]>(() => {
      if (!defaultValue) return [];
      return Array.isArray(defaultValue) ? defaultValue : [defaultValue];
    });

    const toggle = React.useCallback(
      (value: string) => {
        setOpenValues((prev) => {
          const isOpen = prev.includes(value);
          if (type === "multiple") {
            return isOpen ? prev.filter((v) => v !== value) : [...prev, value];
          }
          if (isOpen) {
            return collapsible ? [] : prev;
          }
          return [value];
        });
      },
      [type, collapsible]
    );

    const ctx = React.useMemo(
      () => ({ openValues, toggle, idPrefix }),
      [openValues, toggle, idPrefix]
    );

    return (
      <AccordionContext.Provider value={ctx}>
        <div
          ref={ref}
          data-accordion-root=""
          data-orientation="vertical"
          className={className}
          {...props}
        >
          {children}
        </div>
      </AccordionContext.Provider>
    );
  }
);
Accordion.displayName = "Accordion";

export type AccordionItemProps = React.HTMLAttributes<HTMLDivElement> & {
  value: string;
};

const AccordionItem = React.forwardRef<HTMLDivElement, AccordionItemProps>(
  ({ value, className, children, ...props }, ref) => {
    const ctx = React.useContext(AccordionContext);
    const isOpen = ctx ? ctx.openValues.includes(value) : false;

    return (
      <AccordionItemContext.Provider value={value}>
        <div
          ref={ref}
          data-state={isOpen ? "open" : "closed"}
          data-orientation="vertical"
          className={cn("border-b border-border", className)}
          {...props}
        >
          {children}
        </div>
      </AccordionItemContext.Provider>
    );
  }
);
AccordionItem.displayName = "AccordionItem";

export type AccordionTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

const AccordionTrigger = React.forwardRef<
  HTMLButtonElement,
  AccordionTriggerProps
>(({ className, children, onClick, onKeyDown, ...props }, ref) => {
  const ctx = React.useContext(AccordionContext);
  const value = React.useContext(AccordionItemContext);
  const isOpen = ctx ? ctx.openValues.includes(value) : false;
  const safeVal = sanitizeIdPart(value);
  const prefix = ctx?.idPrefix ?? "acc";
  const triggerId = `${prefix}-trigger-${safeVal}`;
  const contentId = `${prefix}-content-${safeVal}`;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const root = e.currentTarget.closest("[data-accordion-root]");
    if (!root) return;
    const triggers = Array.from(
      root.querySelectorAll<HTMLButtonElement>("button[data-accordion-trigger]")
    ).filter((btn) => !btn.disabled);
    const idx = triggers.indexOf(e.currentTarget);
    if (idx === -1 || triggers.length === 0) return;
    e.preventDefault();
    let nextIdx = idx;
    if (e.key === "ArrowDown") nextIdx = (idx + 1) % triggers.length;
    else if (e.key === "ArrowUp")
      nextIdx = (idx - 1 + triggers.length) % triggers.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = triggers.length - 1;
    triggers[nextIdx]?.focus();
  };

  return (
    <h3 className="flex" data-orientation="vertical" data-state={isOpen ? "open" : "closed"}>
      <button
        ref={ref}
        id={triggerId}
        type="button"
        data-accordion-trigger=""
        aria-expanded={isOpen}
        aria-controls={contentId}
        data-state={isOpen ? "open" : "closed"}
        data-orientation="vertical"
        onKeyDown={handleKeyDown}
        onClick={(e) => {
          ctx?.toggle(value);
          onClick?.(e);
        }}
        className={cn(
          "flex min-h-[48px] flex-1 cursor-pointer items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-foreground transition-colors duration-150 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&[data-state=open]>svg]:rotate-180 sm:text-base",
          className
        )}
        {...props}
      >
        {children}
        <ChevronDown
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150"
          aria-hidden="true"
        />
      </button>
    </h3>
  );
});
AccordionTrigger.displayName = "AccordionTrigger";

export type AccordionContentProps = React.HTMLAttributes<HTMLDivElement>;

const AccordionContent = React.forwardRef<
  HTMLDivElement,
  AccordionContentProps
>(({ className, children, ...props }, ref) => {
  const ctx = React.useContext(AccordionContext);
  const value = React.useContext(AccordionItemContext);
  const isOpen = ctx ? ctx.openValues.includes(value) : false;
  const safeVal = sanitizeIdPart(value);
  const prefix = ctx?.idPrefix ?? "acc";
  const triggerId = `${prefix}-trigger-${safeVal}`;
  const contentId = `${prefix}-content-${safeVal}`;

  return (
    <div
      ref={ref}
      id={contentId}
      role="region"
      aria-labelledby={triggerId}
      hidden={!isOpen}
      data-state={isOpen ? "open" : "closed"}
      data-orientation="vertical"
      className="vcom-accordion-content overflow-hidden text-sm leading-relaxed text-muted-foreground"
      {...props}
    >
      <div className="vcom-accordion-inner">
        <div className={cn("pb-4 pt-0", className)}>{children}</div>
      </div>
    </div>
  );
});
AccordionContent.displayName = "AccordionContent";

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
