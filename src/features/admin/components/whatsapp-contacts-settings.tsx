"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { FormSection } from "@/components/admin/form-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  buildWaLink,
  DEFAULT_WHATSAPP_CONTACTS,
  normalizeWhatsAppNumber,
  type WhatsAppContact,
} from "@/lib/whatsapp";

type Props = {
  initialContacts: WhatsAppContact[] | null;
  isPending: boolean;
  onSave: (contacts: WhatsAppContact[]) => void;
};

export function WhatsAppContactsSettings({
  initialContacts,
  isPending,
  onSave,
}: Props) {
  const usingFallback = initialContacts === null;
  const [contacts, setContacts] = useState<WhatsAppContact[]>(
    initialContacts !== null
      ? [...initialContacts].sort((a, b) => a.order - b.order)
      : [...DEFAULT_WHATSAPP_CONTACTS]
  );

  function addContact() {
    if (contacts.length >= 5) return;
    const nextIdx = contacts.length + 1;
    setContacts((prev) => [
      ...prev,
      {
        id: `admin-${Date.now()}`,
        label: `Admin ${nextIdx}`,
        number: "",
        role: "",
        active: true,
        order: nextIdx,
      },
    ]);
  }

  function updateField<K extends keyof WhatsAppContact>(
    idx: number,
    field: K,
    val: WhatsAppContact[K]
  ) {
    setContacts((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  }

  function move(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= contacts.length) return;
    setContacts((prev) => {
      const next = [...prev];
      const temp = next[idx]!;
      next[idx] = next[target]!;
      next[target] = temp;
      return next.map((c, i) => ({ ...c, order: i + 1 }));
    });
  }

  function remove(idx: number) {
    setContacts((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((c, i) => ({ ...c, order: i + 1 }))
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const normalized = contacts.map((c, i) => ({
      ...c,
      label: c.label.trim(),
      role: c.role.trim(),
      number: normalizeWhatsAppNumber(c.number) ?? c.number.trim(),
      order: i + 1,
    }));
    onSave(normalized);
  }

  return (
    <form onSubmit={handleSubmit}>
      <FormSection
        title="Kontak WhatsApp Resmi (Click-to-Chat)"
        description="Maksimal 5 nomor admin. Bila 2 atau lebih aktif, tombol WhatsApp di situs pelanggan menampilkan pilihan kontak; bila 1 aktif langsung membuka chat; bila 0 aktif tombol mengarah ke /kontak."
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant={usingFallback ? "warning" : "success"}>
            {usingFallback
              ? "Memakai cadangan awal (Admin 1 & Admin 2)"
              : `Tersimpan di Database (${contacts.filter((c) => c.active).length} aktif)`}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addContact}
            disabled={contacts.length >= 5 || isPending}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Kontak ({contacts.length}/5)</span>
          </Button>
        </div>

        <div className="space-y-3">
          {contacts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              Belum ada kontak WhatsApp. Tombol FAB akan disembunyikan dan tautan mengarah ke halaman /kontak.
            </p>
          ) : (
            contacts.map((c, idx) => {
              const testUrl = buildWaLink(
                c.number,
                `Halo ${c.label || "Admin"}, ini pengujian tautan WhatsApp dari panel admin V-com.id.`
              );
              return (
                <div
                  key={c.id}
                  className="space-y-3 rounded-xl border border-border bg-surface-subtle/40 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Kontak #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={idx === 0 || isPending}
                        onClick={() => move(idx, -1)}
                        aria-label={`Naikkan ${c.label}`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={idx === contacts.length - 1 || isPending}
                        onClick={() => move(idx, 1)}
                        aria-label={`Turunkan ${c.label}`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      {testUrl ? (
                        <Button type="button" variant="outline" size="sm" asChild>
                          <a
                            href={testUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Uji buka WhatsApp</span>
                          </a>
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => remove(idx)}
                        aria-label={`Hapus ${c.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor={`wa-label-${idx}`}>Label</Label>
                      <Input
                        id={`wa-label-${idx}`}
                        value={c.label}
                        maxLength={50}
                        required
                        placeholder="Admin 1"
                        onChange={(e) =>
                          updateField(idx, "label", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`wa-number-${idx}`}>
                        Nomor (08 / +62 / 62)
                      </Label>
                      <Input
                        id={`wa-number-${idx}`}
                        value={c.number}
                        maxLength={25}
                        required
                        placeholder="+62 856-9454-0860"
                        onChange={(e) =>
                          updateField(idx, "number", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`wa-role-${idx}`}>Peran / Layanan</Label>
                      <Input
                        id={`wa-role-${idx}`}
                        value={c.role}
                        maxLength={80}
                        placeholder="Sewa Korporat & Penawaran"
                        onChange={(e) =>
                          updateField(idx, "role", e.target.value)
                        }
                      />
                    </div>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={c.active}
                      onChange={(e) =>
                        updateField(idx, "active", e.target.checked)
                      }
                      className="h-4 w-4 rounded border-border"
                    />
                    <span>Aktif (tampil di situs pelanggan & JSON-LD)</span>
                  </label>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" isLoading={isPending}>
            Simpan Kontak WhatsApp
          </Button>
        </div>
      </FormSection>
    </form>
  );
}
