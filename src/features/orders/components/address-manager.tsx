"use client";

import { useState, useTransition } from "react";
import { MapPin, Plus, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { deleteAddressAction, setDefaultAddressAction } from "../actions";
import type { AddressRow, DeliveryZoneOption } from "../types";
import { AddressForm } from "./address-form";

type AddressManagerProps = {
  addresses: AddressRow[];
  zones: DeliveryZoneOption[];
};

export function AddressManager({ addresses, zones }: AddressManagerProps) {
  const [showAdd, setShowAdd] = useState(addresses.length === 0);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        {!showAdd ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowAdd(true)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Alamat Baru</span>
          </Button>
        ) : null}
      </div>

      {showAdd ? (
        <Card>
          <CardContent className="p-6">
            <h2 className="mb-4 text-base font-bold text-foreground">
              Tambah Alamat Pengiriman
            </h2>
            <AddressForm
              zones={zones}
              onSaved={() => setShowAdd(false)}
              onCancel={
                addresses.length > 0 ? () => setShowAdd(false) : undefined
              }
            />
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-3">
        {addresses.map((addr) => (
          <Card key={addr.id}>
            <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start">
              <div className="space-y-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <MapPin
                    className="h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                  <span className="font-bold text-foreground">
                    {addr.label}
                  </span>
                  {addr.isDefault ? <Badge>Utama</Badge> : null}
                </div>
                <p className="font-medium text-foreground">
                  {addr.recipient} · {addr.phone}
                </p>
                <p className="text-muted-foreground">{addr.street}</p>
                <p className="text-xs text-muted-foreground">
                  {addr.district}, {addr.city}, {addr.province}{" "}
                  {addr.postalCode}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {!addr.isDefault ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await setDefaultAddressAction(addr.id);
                      })
                    }
                  >
                    <Star className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Jadikan Utama</span>
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isPending}
                  aria-label={`Hapus alamat ${addr.label}`}
                  onClick={() =>
                    startTransition(async () => {
                      await deleteAddressAction(addr.id);
                    })
                  }
                >
                  <Trash2
                    className="h-4 w-4 text-destructive"
                    aria-hidden="true"
                  />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
