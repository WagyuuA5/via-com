import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function CatalogPageSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Memuat katalog"
      className="vcom-container space-y-6 py-8 md:py-12"
    >
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="hidden space-y-4 lg:col-span-3 lg:block">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-9 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx}>
              <CardHeader className="space-y-3">
                <Skeleton className="aspect-[16/10] w-full" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-4/5" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-6 w-1/2" />
              </CardContent>
              <CardFooter>
                <Skeleton className="h-11 w-full" />
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

export function WizardPageSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Memuat formulir"
      className="vcom-container py-10 md:py-14"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-9 w-72 max-w-full" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-2 flex-1" />
          <Skeleton className="h-2 flex-1" />
          <Skeleton className="h-2 flex-1" />
          <Skeleton className="h-2 flex-1" />
        </div>
        <Card className="min-h-[520px] sm:min-h-[600px] md:min-h-[640px]">
          <CardContent className="space-y-4 p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
            <div className="flex justify-end gap-3 pt-2">
              <Skeleton className="h-11 w-32" />
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

export function AccountListSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Memuat akun"
      className="vcom-container space-y-6 py-8 md:py-12"
    >
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    </section>
  );
}

export function CartCheckoutSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Memuat keranjang"
      className="vcom-container space-y-6 py-10 md:py-14"
    >
      <div className="space-y-2">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <div className="lg:col-span-4">
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    </section>
  );
}
