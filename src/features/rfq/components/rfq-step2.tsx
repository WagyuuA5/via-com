"use client";

import type { Dispatch, SetStateAction } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MAX_RFQ_DURATION_DAYS, getTodayIsoDate } from "../constants";
import type { RfqDraftState } from "../types";

export const OUTSIDE_OPTION = "__outside__";

type RfqStep2Props = {
  draft: RfqDraftState;
  setDraft: Dispatch<SetStateAction<RfqDraftState>>;
  cities: string[];
  durationDays: number;
  requiredMinDurationDays: number;
  isOutside: boolean;
  fieldErrors: Record<string, string>;
};

export function RfqStep2({
  draft,
  setDraft,
  cities,
  durationDays,
  requiredMinDurationDays,
  isOutside,
  fieldErrors,
}: RfqStep2Props) {
  const t = useTranslations("rfq");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="rfq-start-date">{t("wizard.startDateLabel")}</Label>
          <Input
            id="rfq-start-date"
            data-field="startDate"
            type="date"
            min={getTodayIsoDate()}
            value={draft.startDate}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                startDate: e.target.value,
              }))
            }
            aria-describedby={
              fieldErrors.startDate ? "err-startDate" : undefined
            }
          />
          {fieldErrors.startDate ? (
            <p id="err-startDate" className="text-xs text-destructive">
              {fieldErrors.startDate}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rfq-duration">{t("wizard.durationLabel")}</Label>
          <div className="flex gap-2">
            <Input
              id="rfq-duration"
              data-field="durationDays"
              type="number"
              min={1}
              max={
                draft.durationUnit === "months" ? 36 : MAX_RFQ_DURATION_DAYS
              }
              value={draft.durationValue}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  durationValue: Math.max(1, Number(e.target.value) || 1),
                }))
              }
              className="w-28"
              aria-describedby={
                fieldErrors.durationDays ? "err-durationDays" : undefined
              }
            />
            <Select
              value={draft.durationUnit}
              onValueChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  durationUnit: val as "days" | "months",
                }))
              }
            >
              <SelectTrigger aria-label={t("wizard.durationLabel")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="months">
                  {t("wizard.durationMonths")}
                </SelectItem>
                <SelectItem value="days">{t("wizard.durationDays")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">
            Total: {durationDays} hari (min. {requiredMinDurationDays} hari)
          </p>
          {fieldErrors.durationDays ? (
            <p id="err-durationDays" className="text-xs text-destructive">
              {fieldErrors.durationDays}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="rfq-city">{t("wizard.cityLabel")}</Label>
        <Select
          value={draft.city}
          onValueChange={(val) => setDraft((prev) => ({ ...prev, city: val }))}
        >
          <SelectTrigger
            id="rfq-city"
            data-field="city"
            aria-describedby={fieldErrors.city ? "err-city" : undefined}
          >
            <SelectValue placeholder={t("wizard.cityPlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            {cities.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
            <SelectItem value={OUTSIDE_OPTION}>
              {t("wizard.outsideJabodetabekOption")}
            </SelectItem>
          </SelectContent>
        </Select>
        {fieldErrors.city ? (
          <p id="err-city" className="text-xs text-destructive">
            {fieldErrors.city}
          </p>
        ) : null}
      </div>

      {isOutside ? (
        <div className="space-y-2 rounded-xl border border-warning/40 bg-warning-subtle/50 p-4">
          <p className="text-xs font-medium text-warning-foreground">
            {t("wizard.outsideNotice")}
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="rfq-custom-city">
              {t("wizard.customCityLabel")}
            </Label>
            <Input
              id="rfq-custom-city"
              value={draft.customCity}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  customCity: e.target.value,
                }))
              }
              placeholder={t("wizard.customCityPlaceholder")}
            />
          </div>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="rfq-address">{t("wizard.addressLabel")}</Label>
        <Textarea
          id="rfq-address"
          data-field="deliveryAddress"
          value={draft.deliveryAddress}
          onChange={(e) =>
            setDraft((prev) => ({
              ...prev,
              deliveryAddress: e.target.value,
            }))
          }
          placeholder={t("wizard.addressPlaceholder")}
          aria-describedby={
            fieldErrors.deliveryAddress ? "err-deliveryAddress" : undefined
          }
        />
        {fieldErrors.deliveryAddress ? (
          <p id="err-deliveryAddress" className="text-xs text-destructive">
            {fieldErrors.deliveryAddress}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="rfq-notes">{t("wizard.notesLabel")}</Label>
        <Textarea
          id="rfq-notes"
          data-field="notes"
          value={draft.notes}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, notes: e.target.value }))
          }
          placeholder={t("wizard.notesPlaceholder")}
          aria-describedby={fieldErrors.notes ? "err-notes" : undefined}
        />
        {fieldErrors.notes ? (
          <p id="err-notes" className="text-xs text-destructive">
            {fieldErrors.notes}
          </p>
        ) : null}
      </div>
    </div>
  );
}
