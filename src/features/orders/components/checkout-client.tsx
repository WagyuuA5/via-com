"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Link } from "@/lib/i18n/navigation";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertCircle,
  CalendarClock,
  MapPin,
  MessageCircle,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { hydrateCartAction } from "@/features/cart/actions";
import { useCart } from "@/features/cart/components/cart-provider";
import type { HydratedCartItem } from "@/features/cart/types";
import { formatRupiah } from "@/features/catalog/utils";
import { setDeliveryPreferenceAction } from "@/features/delivery/actions";
import {
  addDaysIso,
  getDayOfWeekUtc,
  getJakartaTodayIso,
} from "@/features/delivery/schemas";
import type { DeliveryWindow } from "@/features/delivery/types";
import { env } from "@/lib/env";
import { SITE_CONFIG } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import { placeOrderAction } from "../actions";
import { getShippingQuote } from "../shipping";
import type { AddressRow, DeliveryZoneOption } from "../types";
import { AddressForm } from "./address-form";

type CheckoutClientProps = {
  addresses: AddressRow[];
  zones: DeliveryZoneOption[];
  whatsappNumber?: string;
};

export function CheckoutClient({
  addresses,
  zones,
  whatsappNumber,
}: CheckoutClientProps) {
  const t = useTranslations("orders");
  const tCart = useTranslations("cart");
  const tDel = useTranslations("delivery");
  const locale = useLocale() === "en" ? "en" : "id";
  const router = useRouter();
  const { items, hydrated, clearCart } = useCart();

  const [serverItems, setServerItems] = useState<HydratedCartItem[]>([]);
  const [loadingCart, setLoadingCart] = useState(true);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? ""
  );
  const [showAddAddress, setShowAddAddress] = useState(addresses.length === 0);
  const [note, setNote] = useState("");
  const [prefDate, setPrefDate] = useState("");
  const [prefWindow, setPrefWindow] = useState<DeliveryWindow>("pagi");
  const [consent, setConsent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!hydrated) return;
    if (items.length === 0) {
      setServerItems([]);
      setLoadingCart(false);
      return;
    }
    setLoadingCart(true);
    hydrateCartAction(items)
      .then((res) => setServerItems(res))
      .finally(() => setLoadingCart(false));
  }, [items, hydrated]);

  useEffect(() => {
    if (!selectedAddressId && addresses[0]?.id) {
      setSelectedAddressId(addresses[0].id);
    }
  }, [addresses, selectedAddressId]);

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) ?? null,
    [addresses, selectedAddressId]
  );

  const shippingQuote = useMemo(() => {
    if (!selectedAddress) return null;
    return getShippingQuote(
      selectedAddress.city,
      selectedAddress.district,
      zones
    );
  }, [selectedAddress, zones]);

  const { minPrefDate, maxPrefDate } = useMemo(() => {
    const today = getJakartaTodayIso();
    const etaMin = shippingQuote?.supported ? shippingQuote.etaDaysMin : 1;
    return {
      minPrefDate: addDaysIso(today, Math.max(1, etaMin)),
      maxPrefDate: addDaysIso(today, 30),
    };
  }, [shippingQuote]);

  const isPrefSunday = Boolean(prefDate) && getDayOfWeekUtc(prefDate) === 0;

  if (!hydrated || loadingCart) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-4 py-12 text-center">
          <p className="text-base font-semibold text-foreground">
            {tCart("emptyTitle")}
          </p>
          <Button variant="primary" size="md" asChild>
            <Link href="/beli">{tCart("browseBuyCatalog")}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const hasUnavailable = serverItems.some((i) => !i.isAvailable);
  const subtotal = serverItems.reduce(
    (s, i) => s + (i.isAvailable ? i.salePrice * i.qty : 0),
    0
  );
  const shippingFee = shippingQuote?.supported ? shippingQuote.fee : 0;
  const estimatedTotal = subtotal + shippingFee;

  const rawPhone = whatsappNumber?.trim() ? whatsappNumber : env.whatsappNumber;
  const cleanPhone = rawPhone.replace(/\D/g, "");
  const waOutsideHref = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
        "Halo tim V-com, saya ingin membeli laptop untuk pengiriman di luar area Jabodetabek."
      )}`
    : "/kontak";

  const handlePlaceOrder = () => {
    setErrorMsg(null);
    if (!selectedAddress) {
      setErrorMsg("Pilih alamat pengiriman terlebih dahulu.");
      return;
    }
    if (!shippingQuote?.supported) {
      setErrorMsg(t("outsideZoneDesc"));
      return;
    }
    if (!consent) {
      setErrorMsg(
        "Anda wajib menyetujui Syarat & Ketentuan serta Kebijakan Privasi."
      );
      return;
    }
    if (isPrefSunday) {
      setErrorMsg(tDel("prefSundayError"));
      return;
    }

    startTransition(async () => {
      const res = await placeOrderAction({
        addressId: selectedAddress.id,
        items: items.map((i) => ({ product_id: i.productId, qty: i.qty })),
        note,
        consentAccepted: true,
      });

      if (!res.success || !res.orderId) {
        setErrorMsg(res.message ?? "Gagal membuat pesanan.");
        // Refresh cart data bila stok berubah
        const refreshed = await hydrateCartAction(items);
        setServerItems(refreshed);
        return;
      }

      // Simpan preferensi jadwal opsional SETELAH create_order berhasil (tidak mengubah create_order)
      if (prefDate) {
        await setDeliveryPreferenceAction({
          orderId: res.orderId,
          date: prefDate,
          window: prefWindow,
          etaDaysMin: shippingQuote.etaDaysMin,
        });
      }

      clearCart();
      router.push(`/akun/pesanan/${res.orderId}/bayar`);
    });
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive-subtle/60 px-4 py-3 text-sm text-destructive"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {/* 1. Alamat */}
        <Card>
          <CardContent className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">
                {t("stepAddressTitle")}
              </h2>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddAddress((v) => !v)}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{t("addAddressBtn")}</span>
                </Button>
                <Link
                  href="/akun/alamat"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  {t("manageAddressesLink")}
                </Link>
              </div>
            </div>

            {showAddAddress ? (
              <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
                <AddressForm
                  zones={zones}
                  onSaved={(newId) => {
                    if (newId) setSelectedAddressId(newId);
                    setShowAddAddress(false);
                    router.refresh();
                  }}
                  onCancel={
                    addresses.length > 0
                      ? () => setShowAddAddress(false)
                      : undefined
                  }
                />
              </div>
            ) : null}

            {addresses.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("noAddressYet")}
              </p>
            ) : (
              <div className="space-y-2.5" role="radiogroup">
                {addresses.map((addr) => {
                  const selected = addr.id === selectedAddressId;
                  return (
                    <label
                      key={addr.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                        selected
                          ? "border-primary bg-surface-subtle/50"
                          : "border-border hover:bg-muted/40"
                      )}
                    >
                      <input
                        type="radio"
                        name="checkout-address"
                        value={addr.id}
                        checked={selected}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-1 h-4 w-4 text-primary"
                      />
                      <div className="space-y-0.5 text-sm">
                        <p className="font-semibold text-foreground">
                          <MapPin
                            className="mr-1 inline h-3.5 w-3.5 text-primary"
                            aria-hidden="true"
                          />
                          {addr.label} — {addr.recipient} ({addr.phone})
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {addr.street}, {addr.district}, {addr.city},{" "}
                          {addr.province} {addr.postalCode}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            {selectedAddress && shippingQuote && !shippingQuote.supported ? (
              <div className="space-y-3 rounded-xl border border-warning/40 bg-warning-subtle/60 p-4">
                <p className="text-sm font-semibold text-warning-foreground">
                  {t("outsideZoneTitle")}
                </p>
                <p className="text-xs leading-relaxed text-warning-foreground">
                  {t("outsideZoneDesc")}
                </p>
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={waOutsideHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>{t("contactWaBtn")}</span>
                  </a>
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* 2. Daftar Item & Catatan */}
        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="text-base font-bold text-foreground">
              2. Ringkasan Unit
            </h2>
            <ul className="divide-y divide-border text-sm">
              {serverItems.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-foreground">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.qty} × {formatRupiah(item.salePrice)}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums text-foreground">
                    {formatRupiah(item.salePrice * item.qty)}
                  </span>
                </li>
              ))}
            </ul>

            <Separator />

            <div className="space-y-1.5">
              <Label htmlFor="checkout-note">{t("orderNoteLabel")}</Label>
              <Textarea
                id="checkout-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("orderNotePlaceholder")}
                rows={3}
              />
            </div>

            <Separator />

            {/* Preferensi Jadwal Pengantaran (Opsional) */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CalendarClock
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-foreground">
                  {tDel("prefTitle")} (Opsional)
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                {tDel("prefDisclaimer")}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="checkout-pref-date">
                    {tDel("prefDateLabel")}
                  </Label>
                  <Input
                    id="checkout-pref-date"
                    type="date"
                    min={minPrefDate}
                    max={maxPrefDate}
                    value={prefDate}
                    onChange={(e) => setPrefDate(e.target.value)}
                  />
                  {isPrefSunday ? (
                    <p role="alert" className="text-xs text-destructive">
                      {tDel("prefSundayError")}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label>{tDel("prefWindowLabel")}</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {SITE_CONFIG.deliveryWindows.map((slot) => {
                      const active = prefWindow === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setPrefWindow(slot.id)}
                          aria-pressed={active}
                          className={cn(
                            "rounded-xl border px-2 py-2 text-left text-xs transition",
                            active
                              ? "border-primary bg-primary/10 font-semibold text-primary"
                              : "border-border bg-surface text-foreground hover:bg-muted/40"
                          )}
                        >
                          <span className="block">
                            {locale === "en" ? slot.labelEn : slot.labelId}
                          </span>
                          <span className="block text-[10px] text-muted-foreground">
                            {slot.hours.replace(" WIB", "")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Ringkasan Biaya & Tombol Buat Pesanan */}
      <div className="lg:col-span-4">
        <Card className="sticky top-24">
          <CardContent className="space-y-4 p-6">
            <h2 className="text-base font-bold text-foreground">
              {tCart("summaryTitle")}
            </h2>
            <Separator />
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {tCart("subtotal")}
                </span>
                <span className="font-medium tabular-nums">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {t("shippingFeeLabel")}
                </span>
                <span className="font-medium tabular-nums">
                  {shippingQuote?.supported
                    ? formatRupiah(shippingQuote.fee)
                    : "-"}
                </span>
              </div>
              {shippingQuote?.supported ? (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{t("shippingEtaLabel")}</span>
                  <span>
                    {t("etaDays", {
                      min: shippingQuote.etaDaysMin,
                      max: shippingQuote.etaDaysMax,
                    })}
                  </span>
                </div>
              ) : null}
              <Separator />
              <div className="flex justify-between text-base font-bold">
                <span>Estimasi Total</span>
                <span className="tabular-nums text-primary">
                  {formatRupiah(estimatedTotal)}
                </span>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("uniqueCodeHint")}
            </p>

            {SITE_CONFIG.pricesIncludeTax !== null ? (
              <p className="text-xs text-muted-foreground">
                {SITE_CONFIG.pricesIncludeTax
                  ? tCart("taxIncludedNote")
                  : tCart("taxExcludedNote")}
              </p>
            ) : null}

            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-foreground">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-input text-primary"
              />
              <span>
                {t("consentPrefix")}{" "}
                <Link
                  href="/syarat-ketentuan"
                  className="font-semibold text-primary underline"
                >
                  {t("termsLink")}
                </Link>{" "}
                &{" "}
                <Link
                  href="/kebijakan-privasi"
                  className="font-semibold text-primary underline"
                >
                  {t("privacyLink")}
                </Link>
                .
              </span>
            </label>

            <Button
              type="button"
              variant="primary"
              size="lg"
              isLoading={isPending}
              disabled={
                isPending ||
                hasUnavailable ||
                !selectedAddress ||
                !shippingQuote?.supported
              }
              onClick={handlePlaceOrder}
              className="w-full"
            >
              {isPending ? t("placingOrderBtn") : t("placeOrderBtn")}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
