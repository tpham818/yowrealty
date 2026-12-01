"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { saveListingAction } from "@/app/admin/actions/listings";
import { SubmitButton } from "@/components/admin/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ADMIN_FORM_IDLE } from "@/lib/admin/action-types";
import { LocationPicker } from "@/components/admin/location-picker";
import type { AdminLocale, AdminMessages } from "@/lib/admin/messages";
import type { AdminListing } from "@/lib/admin/types";
import {
  AMENITY_LABELS,
  PROPERTY_TYPE_LABELS,
  VIEW_LABELS,
} from "@/lib/data/taxonomy";
import { DISTRICTS } from "@/lib/data/districts";
import { cn } from "@/lib/utils";
import type { Amenity, PropertyType, ViewId } from "@/types/listing";

export interface ListingFormProps {
  mode: "create" | "edit";
  listing: AdminListing;
  locale: AdminLocale;
  t: AdminMessages;
  /** Today's date for a new draft, resolved on the server. */
  today: string;
}

function Field({
  id,
  label,
  error,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const selectClassName =
  "min-h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

const inputClassName = "min-h-9";

export function ListingForm({
  mode,
  listing,
  locale,
  t,
  today,
}: ListingFormProps) {
  const router = useRouter();
  const [state, formAction] = useActionState(
    saveListingAction,
    ADMIN_FORM_IDLE,
  );
  const [listingType, setListingType] = useState(listing.listingType);
  const [propertyType, setPropertyType] = useState<PropertyType>(
    listing.propertyType,
  );
  const dirtyRef = useRef(false);
  const [coords, setCoords] = useState({
    lat: String(listing.lat),
    lng: String(listing.lng),
  });
  const numericLat = Number(coords.lat);
  const numericLng = Number(coords.lng);
  const pickerLat = Number.isFinite(numericLat) ? numericLat : 16.0544;
  const pickerLng = Number.isFinite(numericLng) ? numericLng : 108.2022;
  const version = state.version ?? listing.version;
  const isSingle = listingType === "single";
  const isLand = propertyType === "land";
  const error = (field: string) => state.fieldErrors[field];

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state, router]);

  // Explicit Save is the contract; warn before a tab close loses unsaved
  // edits. A ref keeps this out of the render/effect state cascade.
  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!dirtyRef.current) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", onBeforeUnload);

    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  return (
    <form
      action={formAction}
      className="space-y-6"
      onChange={() => {
        dirtyRef.current = true;
      }}
      onSubmit={() => {
        dirtyRef.current = false;
      }}
    >
      <input type="hidden" name="version" value={version} />
      {mode === "edit" ? (
        <input type="hidden" name="id" value={listing.id} />
      ) : null}

      <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.editor.sections.basics}
        </h2>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Field id="kind" label={t.editor.fields.kind} error={error("kind")}>
            <select
              id="kind"
              name="kind"
              defaultValue={listing.kind}
              className={selectClassName}
            >
              <option value="sale">{t.listings.kind.sale}</option>
              <option value="rent">{t.listings.kind.rent}</option>
            </select>
          </Field>

          <Field
            id="listingType"
            label={t.editor.fields.listingType}
            error={error("listingType")}
          >
            <select
              id="listingType"
              name="listingType"
              value={listingType}
              onChange={(event) =>
                setListingType(
                  event.target.value as AdminListing["listingType"],
                )
              }
              className={selectClassName}
            >
              <option value="single">{t.listings.listingType.single}</option>
              <option value="building">
                {t.listings.listingType.building}
              </option>
            </select>
          </Field>

          <Field
            id="propertyType"
            label={t.editor.fields.propertyType}
            error={error("propertyType")}
          >
            <select
              id="propertyType"
              name="propertyType"
              value={propertyType}
              onChange={(event) =>
                setPropertyType(event.target.value as PropertyType)
              }
              className={selectClassName}
            >
              {Object.entries(PROPERTY_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label[locale]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field
            id="titleVi"
            label={t.editor.fields.titleVi}
            error={error("titleVi")}
          >
            <Input
              id="titleVi"
              name="titleVi"
              defaultValue={listing.titleVi}
              className={inputClassName}
            />
          </Field>
          <Field
            id="titleEn"
            label={t.editor.fields.titleEn}
            error={error("titleEn")}
          >
            <Input
              id="titleEn"
              name="titleEn"
              defaultValue={listing.titleEn}
              className={inputClassName}
            />
          </Field>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field
            id="slug"
            label={t.editor.fields.slug}
            hint={t.editor.help.slugHint}
            error={error("slug")}
          >
            <Input
              id="slug"
              name="slug"
              defaultValue={listing.slug}
              className={cn(inputClassName, "font-mono")}
              aria-invalid={error("slug") ? true : undefined}
            />
          </Field>
          <Field
            id="districtId"
            label={t.editor.fields.district}
            error={error("districtId")}
          >
            <select
              id="districtId"
              name="districtId"
              defaultValue={listing.districtId}
              className={selectClassName}
            >
              {DISTRICTS.map((district) => (
                <option key={district.id} value={district.id}>
                  {district.name[locale]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field
            id="descriptionVi"
            label={t.editor.fields.descriptionVi}
            error={error("descriptionVi")}
          >
            <Textarea
              id="descriptionVi"
              name="descriptionVi"
              rows={6}
              defaultValue={listing.descriptionVi}
              className="min-h-32"
            />
          </Field>
          <Field
            id="descriptionEn"
            label={t.editor.fields.descriptionEn}
            error={error("descriptionEn")}
          >
            <Textarea
              id="descriptionEn"
              name="descriptionEn"
              rows={6}
              defaultValue={listing.descriptionEn}
              className="min-h-32"
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.editor.sections.location}
        </h2>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field
            id="streetVi"
            label={t.editor.fields.streetVi}
            error={error("streetVi")}
          >
            <Input
              id="streetVi"
              name="streetVi"
              defaultValue={listing.streetVi}
              className={inputClassName}
            />
          </Field>
          <Field
            id="streetEn"
            label={t.editor.fields.streetEn}
            error={error("streetEn")}
          >
            <Input
              id="streetEn"
              name="streetEn"
              defaultValue={listing.streetEn}
              className={inputClassName}
            />
          </Field>
          <Field
            id="wardVi"
            label={t.editor.fields.wardVi}
            error={error("wardVi")}
          >
            <Input
              id="wardVi"
              name="wardVi"
              defaultValue={listing.wardVi}
              className={inputClassName}
            />
          </Field>
          <Field
            id="wardEn"
            label={t.editor.fields.wardEn}
            error={error("wardEn")}
          >
            <Input
              id="wardEn"
              name="wardEn"
              defaultValue={listing.wardEn}
              className={inputClassName}
            />
          </Field>
          <Field
            id="lat"
            label={t.editor.fields.lat}
            hint={t.editor.help.latLngHint}
            error={error("lat")}
          >
            <Input
              id="lat"
              name="lat"
              type="number"
              step="0.000001"
              min={15.85}
              max={16.2}
              value={coords.lat}
              onChange={(event) =>
                setCoords((current) => ({
                  ...current,
                  lat: event.target.value,
                }))
              }
              className={inputClassName}
              aria-invalid={error("lat") ? true : undefined}
            />
          </Field>
          <Field id="lng" label={t.editor.fields.lng} error={error("lng")}>
            <Input
              id="lng"
              name="lng"
              type="number"
              step="0.000001"
              min={107.9}
              max={108.4}
              value={coords.lng}
              onChange={(event) =>
                setCoords((current) => ({
                  ...current,
                  lng: event.target.value,
                }))
              }
              className={inputClassName}
              aria-invalid={error("lng") ? true : undefined}
            />
          </Field>
        </div>

        <div className="mt-4">
          <LocationPicker
            lat={pickerLat}
            lng={pickerLng}
            locale={locale}
            label={t.editor.help.latLngHint}
            onChange={(lat, lng) => {
              dirtyRef.current = true;
              setCoords({
                lat: lat.toFixed(6),
                lng: lng.toFixed(6),
              });
            }}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {t.editor.help.latLngHint}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.editor.sections.pricing}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {listingType === "building"
            ? t.editor.buildingNote
            : isLand
              ? t.editor.landNote
              : t.editor.singleNote}
        </p>

        {isSingle ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field
              id="priceVnd"
              label={t.editor.fields.priceVnd}
              hint={t.editor.help.priceHint}
              error={error("priceVnd")}
            >
              <Input
                id="priceVnd"
                name="priceVnd"
                type="number"
                min={0}
                step={1}
                defaultValue={listing.priceVnd ?? ""}
                className={inputClassName}
                aria-invalid={error("priceVnd") ? true : undefined}
              />
            </Field>
            <Field
              id="areaM2"
              label={t.editor.fields.areaM2}
              hint={t.editor.help.areaHint}
              error={error("areaM2")}
            >
              <Input
                id="areaM2"
                name="areaM2"
                type="number"
                min={0}
                step="0.01"
                defaultValue={listing.areaM2 ?? ""}
                className={inputClassName}
                aria-invalid={error("areaM2") ? true : undefined}
              />
            </Field>
            {!isLand ? (
              <>
                <Field
                  id="beds"
                  label={t.editor.fields.beds}
                  error={error("beds")}
                >
                  <Input
                    id="beds"
                    name="beds"
                    type="number"
                    min={0}
                    max={50}
                    step={1}
                    defaultValue={listing.beds ?? 0}
                    className={inputClassName}
                  />
                </Field>
                <Field
                  id="baths"
                  label={t.editor.fields.baths}
                  error={error("baths")}
                >
                  <Input
                    id="baths"
                    name="baths"
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    defaultValue={listing.baths ?? 0}
                    className={inputClassName}
                  />
                </Field>
              </>
            ) : null}
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field
              id="unitsAvailable"
              label={t.editor.fields.unitsAvailable}
              error={error("unitsAvailable")}
            >
              <Input
                id="unitsAvailable"
                name="unitsAvailable"
                type="number"
                min={0}
                step={1}
                defaultValue={listing.unitsAvailable ?? 0}
                className={inputClassName}
              />
            </Field>
            <Field
              id="websiteUrl"
              label={t.editor.fields.websiteUrl}
              error={error("websiteUrl")}
            >
              <Input
                id="websiteUrl"
                name="websiteUrl"
                type="url"
                defaultValue={listing.websiteUrl ?? ""}
                className={inputClassName}
              />
            </Field>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.editor.sections.features}
        </h2>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium">
            {t.editor.fields.amenities}
          </legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {Object.entries(AMENITY_LABELS).map(([value, label]) => (
              <label
                key={value}
                className="flex items-center gap-2 text-sm"
                htmlFor={`amenity-${value}`}
              >
                <input
                  id={`amenity-${value}`}
                  type="checkbox"
                  name="amenities"
                  value={value}
                  defaultChecked={listing.amenities.includes(value as Amenity)}
                  className="size-4 rounded border-input accent-[var(--brand)]"
                />
                {label[locale]}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium">
            {t.editor.fields.views}
          </legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {Object.entries(VIEW_LABELS).map(([value, label]) => (
              <label
                key={value}
                className="flex items-center gap-2 text-sm"
                htmlFor={`view-${value}`}
              >
                <input
                  id={`view-${value}`}
                  type="checkbox"
                  name="views"
                  value={value}
                  defaultChecked={listing.views.includes(value as ViewId)}
                  className="size-4 rounded border-input accent-[var(--brand)]"
                />
                {label[locale]}
              </label>
            ))}
          </div>
        </fieldset>

        <label
          className="mt-4 flex items-center gap-2 text-sm"
          htmlFor="featured"
        >
          <input
            id="featured"
            type="checkbox"
            name="featured"
            defaultChecked={listing.featured}
            className="size-4 rounded border-input accent-[var(--brand)]"
          />
          {t.editor.fields.featured}
        </label>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t.editor.sections.dates}
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            id="listedAt"
            label={t.editor.fields.listedAt}
            hint={t.editor.help.listedAtHint}
            error={error("listedAt")}
          >
            <Input
              id="listedAt"
              name="listedAt"
              type="date"
              defaultValue={listing.listedAt || today}
              className={inputClassName}
            />
          </Field>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton
          size="lg"
          pendingLabel={t.editor.savingChanges}
          disabled={state.status === "idle" ? false : false}
        >
          {mode === "create" ? t.editor.createButton : t.editor.saveChanges}
        </SubmitButton>

        {state.status === "success" && state.message ? (
          <p role="status" className="text-sm font-medium text-success">
            {state.message}
          </p>
        ) : null}

        {state.status === "error" && state.message ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
