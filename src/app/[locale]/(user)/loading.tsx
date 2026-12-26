import { Skeleton } from "@/components/ui/skeleton";

export default function UserLoading() {
  return (
    <div className="vcom-container py-10 space-y-6">
      <Skeleton className="h-10 w-64 rounded-xl" />
      <Skeleton className="h-44 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    </div>
  );
}
