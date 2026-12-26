"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintTriggerButton({ label = "Cetak" }: { label?: string }) {
  return (
    <Button type="button" size="sm" onClick={() => window.print()}>
      <Printer className="mr-1.5 h-4 w-4" />
      {label}
    </Button>
  );
}
