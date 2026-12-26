"use client";

import { useAdminPath } from "@/components/admin/admin-surface-context";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, MapPin, Plus, Printer } from "lucide-react";
import { FormSection } from "@/components/admin/form-section";
import { ToastBanner } from "@/components/admin/status-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  adminConfirmCityZoneFeesAction,
  adminConfirmDeliveryAction,
  adminSetZoneActiveAction,
  adminUpsertDeliveryZoneAction,
} from "@/features/admin/actions-9b";
import type {
  AdminDeliveryZoneRow,
  AdminOrderDetail,
  DeliveryScheduleSetting,
} from "@/features/admin/types";
import { formatRupiah } from "@/features/catalog/utils";

type Props = {
  zones: AdminDeliveryZoneRow[];
  boardOrders: AdminOrderDetail[];
  schedule: DeliveryScheduleSetting;
  initialTab: "zones" | "board";
  filters: {
    dateFrom: string;
    dateTo: string;
    city: string;
  };
};

export function DeliveryAdminClient({
  zones,
  boardOrders,
  schedule,
  initialTab,
  filters,
}: Props) {
  const toAdmin = useAdminPath();
  const router = useRouter();
  const [tab, setTab] = useState<"zones" | "board">(initialTab);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  // Filter papan jadwal
  const [dateFrom, setDateFrom] = useState(filters.dateFrom);
  const [dateTo, setDateTo] = useState(filters.dateTo);
  const [cityFilter, setCityFilter] = useState(filters.city);
  const [printDate, setPrintDate] = useState(
    filters.dateFrom ||
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
        new Date()
      )
  );

  // Form tambah/edit zona
  const [editingId, setEditingId] = useState<string | null>(null);
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [province, setProvince] = useState("DKI Jakarta");
  const [baseFee, setBaseFee] = useState("25000");
  const [etaMin, setEtaMin] = useState("1");
  const [etaMax, setEtaMax] = useState("2");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [feeConfirmed, setFeeConfirmed] = useState(false);

  const distinctCities = Array.from(new Set(zones.map((z) => z.city))).sort();

  function loadZoneForEdit(z: AdminDeliveryZoneRow) {
    setEditingId(z.id);
    setCity(z.city);
    setDistrict(z.district);
    setProvince(z.province);
    setBaseFee(String(z.baseFee));
    setEtaMin(String(z.etaDaysMin));
    setEtaMax(String(z.etaDaysMax));
    setLat(z.latitude !== null ? String(z.latitude) : "");
    setLng(z.longitude !== null ? String(z.longitude) : "");
    setIsActive(z.isActive);
    setFeeConfirmed(z.feeConfirmed);
  }

  function resetZoneForm() {
    setEditingId(null);
    setCity("");
    setDistrict("");
    setProvince("DKI Jakarta");
    setBaseFee("25000");
    setEtaMin("1");
    setEtaMax("2");
    setLat("");
    setLng("");
    setIsActive(true);
    setFeeConfirmed(false);
  }

  function handleBulkConfirmCity(targetCity: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminConfirmCityZoneFeesAction(targetCity, true);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message ?? "Tarif kota dikonfirmasi." });
      router.refresh();
    });
  }

  function handleSaveZone(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await adminUpsertDeliveryZoneAction({
        id: editingId,
        city,
        district,
        province,
        baseFee: Number(baseFee),
        perKmFee: 0,
        etaDaysMin: Number(etaMin),
        etaDaysMax: Number(etaMax),
        latitude: lat.trim() ? Number(lat) : null,
        longitude: lng.trim() ? Number(lng) : null,
        isActive,
        feeConfirmed,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message ?? "Zona disimpan." });
      resetZoneForm();
      router.refresh();
    });
  }

  function handleToggleZone(id: string, nextActive: boolean) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminSetZoneActiveAction(id, nextActive);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
      } else {
        setFeedback({ ok: true, text: res.message ?? "Status zona diperbarui." });
        router.refresh();
      }
    });
  }

  function handleQuickConfirm(order: AdminOrderDetail) {
    const targetDate =
      order.confirmedDeliveryDate ??
      order.preferredDeliveryDate ??
      printDate;
    const targetWindow =
      order.confirmedDeliveryWindow ??
      order.preferredDeliveryWindow ??
      schedule.windows[0]?.key ??
      "pagi";
    setFeedback(null);
    startTransition(async () => {
      const res = await adminConfirmDeliveryAction({
        orderId: order.id,
        date: targetDate,
        window: targetWindow,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
      } else {
        setFeedback({
          ok: true,
          text: `Jadwal ${order.orderNumber} dikonfirmasi (${targetDate}, ${targetWindow}).`,
        });
        router.refresh();
      }
    });
  }

  function applyBoardFilter() {
    const qs = new URLSearchParams();
    qs.set("tab", "board");
    if (dateFrom) qs.set("dateFrom", dateFrom);
    if (dateTo) qs.set("dateTo", dateTo);
    if (cityFilter !== "all") qs.set("city", cityFilter);
    router.push(toAdmin(`/pengantaran?${qs.toString()}`));
  }

  return (
    <div className="space-y-6">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            type="button"
            variant={tab === "board" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("board")}
          >
            <CalendarClock className="h-4 w-4" />
            <span>Papan Jadwal ({boardOrders.length})</span>
          </Button>
          <Button
            type="button"
            variant={tab === "zones" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("zones")}
          >
            <MapPin className="h-4 w-4" />
            <span>Zona Pengantaran ({zones.length})</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            aria-label="Tanggal cetak harian"
            value={printDate}
            onChange={(e) => setPrintDate(e.target.value)}
            className="w-40"
          />
          <Button variant="outline" size="sm" asChild>
            <Link href={toAdmin(`/pengantaran/cetak?date=${printDate}`)}>
              <Printer className="h-4 w-4" />
              <span>Cetak Daftar Harian</span>
            </Link>
          </Button>
        </div>
      </div>

      {tab === "board" ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="bd-from">Dari Tanggal</Label>
                <Input
                  id="bd-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="bd-to">Sampai Tanggal</Label>
                <Input
                  id="bd-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="bd-city">Kota</Label>
                <select
                  id="bd-city"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="all">Semua Kota</option>
                  {distinctCities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  className="w-full"
                  onClick={applyBoardFilter}
                >
                  Terapkan Filter
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-muted/20 p-3 text-xs">
            <span className="font-semibold text-foreground">
              Konfirmasi massal ongkir per kota:
            </span>
            {distinctCities.map((c) => {
              const unconfirmed = zones.filter(
                (z) => z.city === c && !z.feeConfirmed
              ).length;
              return (
                <Button
                  key={c}
                  type="button"
                  size="sm"
                  variant={unconfirmed > 0 ? "outline" : "ghost"}
                  disabled={isPending || unconfirmed === 0}
                  onClick={() => handleBulkConfirmCity(c)}
                >
                  {c} {unconfirmed > 0 ? `(${unconfirmed} belum)` : "(OK)"}
                </Button>
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Pesanan & Status</th>
                  <th className="px-4 py-3">Penerima & Kota</th>
                  <th className="px-4 py-3">Preferensi Pelanggan</th>
                  <th className="px-4 py-3">Jadwal Terkonfirmasi</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {boardOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-muted-foreground"
                    >
                      Tidak ada pesanan processing/shipped pada filter ini.
                    </td>
                  </tr>
                ) : (
                  boardOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <Link
                          href={toAdmin(`/pesanan/${o.id}`)}
                          className="font-mono text-xs font-semibold text-primary hover:underline"
                        >
                          {o.orderNumber}
                        </Link>
                        <div className="mt-1">
                          <Badge variant="secondary">{o.status}</Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-foreground">
                          {o.addressSnapshot?.recipient ?? o.customerName}
                        </p>
                        <p className="text-muted-foreground">
                          {o.addressSnapshot?.district},{" "}
                          {o.addressSnapshot?.city}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {o.preferredDeliveryDate
                          ? `${o.preferredDeliveryDate} (${o.preferredDeliveryWindow ?? "-"})`
                          : "Belum dipilih"}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {o.confirmedDeliveryDate ? (
                          <Badge variant="success">
                            {o.confirmedDeliveryDate} (
                            {o.confirmedDeliveryWindow ?? "-"})
                          </Badge>
                        ) : (
                          <Badge variant="warning">Belum dikonfirmasi</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {!o.confirmedDeliveryDate ? (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              isLoading={isPending}
                              onClick={() => handleQuickConfirm(o)}
                            >
                              Konfirmasi
                            </Button>
                          ) : null}
                          <Button variant="outline" size="sm" asChild>
                            <Link href={toAdmin(`/pesanan/${o.id}/surat-jalan`)}>
                              Surat Jalan
                            </Link>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form onSubmit={handleSaveZone}>
            <FormSection
              title={
                editingId
                  ? "Ubah Zona Pengantaran"
                  : "Tambah Zona Pengantaran Baru"
              }
              description="Zona tidak dihapus permanen agar riwayat alamat & pesanan tetap konsisten; gunakan status aktif/nonaktif."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="zn-city">Kota / Kabupaten</Label>
                  <Input
                    id="zn-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Jakarta Selatan"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="zn-dist">Kecamatan</Label>
                  <Input
                    id="zn-dist"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Kebayoran Baru"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="zn-prov">Provinsi</Label>
                  <Input
                    id="zn-prov"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="zn-fee">Ongkos Kirim Dasar (IDR)</Label>
                  <Input
                    id="zn-fee"
                    type="number"
                    min={0}
                    value={baseFee}
                    onChange={(e) => setBaseFee(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="zn-emin">ETA Min (Hari)</Label>
                  <Input
                    id="zn-emin"
                    type="number"
                    min={1}
                    max={30}
                    value={etaMin}
                    onChange={(e) => setEtaMin(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="zn-emax">ETA Maks (Hari)</Label>
                  <Input
                    id="zn-emax"
                    type="number"
                    min={1}
                    max={30}
                    value={etaMax}
                    onChange={(e) => setEtaMax(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="zn-lat">Latitude (Opsional)</Label>
                  <Input
                    id="zn-lat"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    placeholder="-6.2442"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="zn-lng">Longitude (Opsional)</Label>
                  <Input
                    id="zn-lng"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    placeholder="106.7981"
                  />
                </div>
                <div className="flex flex-wrap items-end gap-4">
                  <label className="flex h-10 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                    />
                    <span>Zona Aktif</span>
                  </label>
                  <label className="flex h-10 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={feeConfirmed}
                      onChange={(e) => setFeeConfirmed(e.target.checked)}
                    />
                    <span>Biaya sudah benar</span>
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isPending}
                >
                  <Plus className="h-4 w-4" />
                  <span>{editingId ? "Perbarui Zona" : "Simpan Zona"}</span>
                </Button>
                {editingId ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetZoneForm}
                  >
                    Batal Edit
                  </Button>
                ) : null}
              </div>
            </FormSection>
          </form>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-muted/20 p-3 text-xs">
            <span className="font-semibold text-foreground">
              Konfirmasi massal ongkir per kota:
            </span>
            {distinctCities.map((c) => {
              const unconfirmed = zones.filter(
                (z) => z.city === c && !z.feeConfirmed
              ).length;
              return (
                <Button
                  key={c}
                  type="button"
                  size="sm"
                  variant={unconfirmed > 0 ? "outline" : "ghost"}
                  disabled={isPending || unconfirmed === 0}
                  onClick={() => handleBulkConfirmCity(c)}
                >
                  {c} {unconfirmed > 0 ? `(${unconfirmed} belum)` : "(OK)"}
                </Button>
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Kecamatan / Kota</th>
                  <th className="px-4 py-3">Ongkir</th>
                  <th className="px-4 py-3">ETA</th>
                  <th className="px-4 py-3">Koordinat</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {zones.map((z) => (
                  <tr key={z.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <p className="font-medium">{z.district}</p>
                      <p className="text-xs text-muted-foreground">
                        {z.city}, {z.province}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums">
                      <div>{formatRupiah(z.baseFee)}</div>
                      {!z.feeConfirmed ? (
                        <Badge variant="warning" className="mt-1">
                          Biaya belum dikonfirmasi
                        </Badge>
                      ) : (
                        <Badge variant="success" className="mt-1">
                          Biaya terkonfirmasi
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {z.etaDaysMin}–{z.etaDaysMax} hari
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                      {z.latitude !== null && z.longitude !== null
                        ? `${z.latitude.toFixed(4)}, ${z.longitude.toFixed(4)}`
                        : "-"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={z.isActive ? "success" : "outline"}>
                        {z.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => loadZoneForEdit(z)}
                        >
                          Ubah
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          isLoading={isPending}
                          onClick={() => handleToggleZone(z.id, !z.isActive)}
                        >
                          {z.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
