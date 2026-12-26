import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

export default function DevUiShowcasePage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <div className="vcom-container py-12 space-y-12">
      <header className="space-y-2">
        <Badge>Internal · Development Only</Badge>
        <h1 className="vcom-h1 font-bold text-foreground">
          Via Computama Design System (/dev/ui)
        </h1>
        <p className="vcom-prose text-sm text-muted-foreground">
          Referensi komponen UI, token warna, tipografi Plus Jakarta Sans, dan
          state aksesibilitas.
        </p>
      </header>

      <Separator />

      <section className="space-y-4">
        <p className="vcom-eyebrow">Design Tokens · Fase 13A</p>
        <h2 className="vcom-h2 font-bold">Elevations &amp; Gradients</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="vcom-elev-1 rounded-2xl border border-border bg-surface p-5 text-sm font-medium">
            Elevation 1 (Card)
          </div>
          <div className="vcom-elev-2 rounded-2xl border border-border bg-surface p-5 text-sm font-medium">
            Elevation 2 (Hover / CTA)
          </div>
          <div className="vcom-elev-3 rounded-2xl border border-border bg-surface p-5 text-sm font-medium">
            Elevation 3 (Popover / Bar)
          </div>
          <div className="vcom-elev-2 rounded-2xl bg-gradient-to-br from-primary via-blue-600 to-sky-600 p-5 text-sm font-semibold text-white">
            Accent Blue → Sky
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="vcom-h2 font-bold">Buttons</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="primary" size="sm">
            Small (44px tap)
          </Button>
          <Button variant="primary" size="lg">
            Large
          </Button>
          <Button variant="primary" isLoading>
            Loading
          </Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="vcom-h2 font-bold">Badges</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="success">Sukses</Badge>
          <Badge variant="warning">Peringatan</Badge>
          <Badge variant="destructive">Bahaya</Badge>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="vcom-h2 font-bold">Form Controls</h2>
        <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="dev-input">Input</Label>
            <Input id="dev-input" placeholder="PT Maju Bersama" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dev-select">Select</Label>
            <Select defaultValue="30">
              <SelectTrigger id="dev-select">
                <SelectValue placeholder="Pilih durasi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">30 Hari</SelectItem>
                <SelectItem value="90">90 Hari</SelectItem>
                <SelectItem value="365">12 Bulan</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="dev-textarea">Textarea</Label>
            <Textarea id="dev-textarea" placeholder="Catatan kebutuhan..." />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="vcom-h2 font-bold">Card & Skeleton</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Lenovo ThinkPad T14 Gen 4</CardTitle>
              <CardDescription>
                Intel Core i5 · 16GB RAM · 512GB NVMe SSD
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Kartu standar Via Computama dengan sudut rounded-2xl dan border tipis.
              </p>
            </CardContent>
            <CardFooter className="gap-2">
              <Button size="sm">Minta Penawaran</Button>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="vcom-h2 font-bold">Accordion & Sheet</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="item-1">
              <AccordionTrigger>
                Berapa minimal durasi sewa laptop korporat?
              </AccordionTrigger>
              <AccordionContent>
                Durasi sewa fleksibel mulai dari harian hingga kontrak tahunan.
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <div className="flex items-start">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline">Buka Contoh Sheet</Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>Menu Mobile Via Computama</SheetTitle>
                  <SheetDescription>
                    Contoh panel samping responsif.
                  </SheetDescription>
                </SheetHeader>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </section>
    </div>
  );
}
