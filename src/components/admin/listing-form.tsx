"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";

import { saveListingAction } from "@/app/admin/actions/listings";
import { PhotoUploadProvider } from "@/components/admin/photo-upload-context";
import { UnitEditor } from "@/components/admin/unit-editor";
import {
  PhotoManager,
  type PhotoManagerImage,
} from "@/components/admin/photo-manager";
import { StatusBadge } from "@/components/admin/status-badge";
import { VideoManager } from "@/components/admin/video-manager";
import { SubmitButton } from "@/components/admin/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ADMIN_FORM_IDLE } from "@/lib/admin/action-types";
import { LocationPicker } from "@/components/admin/location-picker";
import type { AdminLocale, AdminMessages } from "@/lib/admin/messages";
import type { AdminListing, AdminMediaJob } from "@/lib/admin/types";
import {
  AMENITY_GROUPS,
  AMENITY_LABELS,
  PROPERTY_TYPE_LABELS,
  VIEW_GROUPS,
  VIEW_LABELS,
} from "@/lib/data/taxonomy";
import { DISTRICTS, getDistrict } from "@/lib/data/districts";
import { cn } from "@/lib/utils";
import type { Amenity, PropertyType, ViewId } from "@/types/listing";

export interface ListingFormProps {
  mode: "create" | "edit";
  listing: AdminListing;
  locale: AdminLocale;
  t: AdminMessages;
  /** Today's date for a new draft, resolved on the server. */
  today: string;
  images: PhotoManagerImage[];
  mediaJobs: AdminMediaJob[];
  uploadEnabled: boolean;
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

const inputClassName = "min-h-9";

export function ListingForm({
  mode,
  listing,
  locale,
  t,
  today,
  images,
  mediaJobs,
  uploadEnabled,
}: ListingFormProps) {
  const router = useRouter();
  const [state, formAction, isSaving] = useActionState(
    saveListingAction,
    ADMIN_FORM_IDLE,
  );
  const [pendingUploads, setPendingUploads] = useState(0);
  const [waitingForUploads, setWaitingForUploads] = useState(false);
  const pendingSubmitterRef = useRef<HTMLElement | null>(null);
  const deferredSubmitRef = useRef(false);
  const [listingType, setListingType] = useState(listing.listingType);
  const [propertyType, setPropertyType] = useState<PropertyType>(
    listing.propertyType,
  );
  const [districtId, setDistrictId] = useState(listing.districtId);
  const [ward, setWard] = useState(() => {
    const options = getDistrict(listing.districtId)?.wards ?? [];

    return options.includes(listing.ward)
      ? listing.ward
      : (options[0] ?? listing.ward);
  });
  const wards = getDistrict(districtId)?.wards ?? [];
  const dirtyRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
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
  const photoUploads = useMemo(
    () => ({
      begin: () => setPendingUploads((current) => current + 1),
      end: () => setPendingUploads((current) => Math.max(0, current - 1)),
      markDirty: () => {
        dirtyRef.current = true;
      },
    }),
    [],
  );

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state, router]);

  // If Save was clicked while a photo was uploading, submit once the upload
  // has finished so the new image is part of the form payload.
  useEffect(() => {
    if (!deferredSubmitRef.current || pendingUploads > 0) {
      return;
    }

    deferredSubmitRef.current = false;
    setWaitingForUploads(false);

    const submitter = pendingSubmitterRef.current;
    pendingSubmitterRef.current = null;

    const frame = requestAnimationFrame(() => {
      formRef.current?.requestSubmit(
        submitter instanceof HTMLButtonElement ? submitter : undefined,
      );
    });

    return () => cancelAnimationFrame(frame);
  }, [pendingUploads]);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      if (pendingUploads > 0) {
        event.preventDefault();
        deferredSubmitRef.current = true;
        const submitter = (event.nativeEvent as SubmitEvent).submitter;

        if (submitter instanceof HTMLElement) {
          pendingSubmitterRef.current = submitter;
        }

        setWaitingForUploads(true);

        return;
      }

      dirtyRef.current = false;
    },
    [pendingUploads],
  );

  // A failed save can originate from the photos callout at the bottom of the
  // page; bring the first problem into view instead of leaving it off-screen.
  useEffect(() => {
    if (state.status !== "error") {
      return;
    }

    const target = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"], [role="alert"]',
    );

    target?.scrollIntoView?.({ block: "center" });
  }, [state]);

  // Explicit Save is the contract; warn before a tab close loses unsaved
  // edits. A ref keeps this out of the render/effect state cascade.
  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (
        !dirtyRef.current &&
        pendingUploads === 0 &&
        !waitingForUploads &&
        !isSaving
      ) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", onBeforeUnload);

    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [pendingUploads, waitingForUploads, isSaving]);

  return (
    <PhotoUploadProvider value={photoUploads}>
      <form
        ref={formRef}
        action={formAction}
        className="space-y-6"
        onChange={() => {
          dirtyRef.current = true;
        }}
        onSubmit={handleSubmit}
      >
        <input type="hidden" name="version" value={version} />
        {mode === "edit" ? (
          <input type="hidden" name="id" value={listing.id} />
        ) : null}

        <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
          <h2 className="font-display text-lg font-semibold text-ink">
            {t.editor.sections.basics}
          </h2>

          <div className="mt-4">
            <Field
              id="slug"
              label={t.editor.fields.slug}
              hint={t.editor.help.slugHint}
              error={error("slug")}
              className="md:max-w-md"
            >
              <Input
                id="slug"
                name="slug"
                defaultValue={listing.slug}
                className={cn(inputClassName, "font-mono")}
                aria-invalid={error("slug") ? true : undefined}
              />
            </Field>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Field id="kind" label={t.editor.fields.kind} error={error("kind")}>
              <NativeSelect
                id="kind"
                name="kind"
                defaultValue={listing.kind}
                className="min-h-9"
              >
                <option value="sale">{t.listings.kind.sale}</option>
                <option value="rent">{t.listings.kind.rent}</option>
              </NativeSelect>
            </Field>

            <Field
              id="listingType"
              label={t.editor.fields.listingType}
              error={error("listingType")}
            >
              <NativeSelect
                id="listingType"
                name="listingType"
                value={listingType}
                onChange={(event) =>
                  setListingType(
                    event.target.value as AdminListing["listingType"],
                  )
                }
                className="min-h-9"
              >
                <option value="single">{t.listings.listingType.single}</option>
                <option value="building">
                  {t.listings.listingType.building}
                </option>
              </NativeSelect>
            </Field>

            <Field
              id="propertyType"
              label={t.editor.fields.propertyType}
              error={error("propertyType")}
            >
              <NativeSelect
                id="propertyType"
                name="propertyType"
                value={propertyType}
                onChange={(event) =>
                  setPropertyType(event.target.value as PropertyType)
                }
                className="min-h-9"
              >
                {Object.entries(PROPERTY_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label[locale]}
                  </option>
                ))}
              </NativeSelect>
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
              id="districtId"
              label={t.editor.fields.district}
              error={error("districtId")}
            >
              <NativeSelect
                id="districtId"
                name="districtId"
                value={districtId}
                onChange={(event) => {
                  const next = event.target.value as AdminListing["districtId"];
                  const nextWards = getDistrict(next)?.wards ?? [];

                  setDistrictId(next);
                  setWard((current) =>
                    nextWards.includes(current)
                      ? current
                      : (nextWards[0] ?? ""),
                  );
                }}
                className="min-h-9"
              >
                {DISTRICTS.map((district) => (
                  <option key={district.id} value={district.id}>
                    {district.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <Field id="ward" label={t.editor.fields.ward} error={error("ward")}>
              <NativeSelect
                id="ward"
                name="ward"
                value={ward}
                onChange={(event) => setWard(event.target.value)}
                className="min-h-9"
              >
                {wards.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <div className="mt-4">
            <Field
              id="street"
              label={t.editor.fields.street}
              error={error("street")}
            >
              <Input
                id="street"
                name="street"
                defaultValue={listing.street}
                className={inputClassName}
              />
            </Field>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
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
            <div className="mt-2 space-y-4">
              {AMENITY_GROUPS.map((group) => (
                <div key={group.id}>
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {group.label[locale]}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-5 gap-y-2">
                    {group.amenities.map((value) => (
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
                          defaultChecked={listing.amenities.includes(
                            value as Amenity,
                          )}
                          className="size-4 rounded border-input accent-[var(--brand)]"
                        />
                        {AMENITY_LABELS[value][locale]}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium">
              {t.editor.fields.views}
            </legend>
            <div className="mt-2 space-y-4">
              {VIEW_GROUPS.map((group) => (
                <div key={group.id}>
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {group.label[locale]}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-5 gap-y-2">
                    {group.views.map((value) => (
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
                          defaultChecked={listing.views.includes(
                            value as ViewId,
                          )}
                          className="size-4 rounded border-input accent-[var(--brand)]"
                        />
                        {VIEW_LABELS[value][locale]}
                      </label>
                    ))}
                  </div>
                </div>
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

        {listingType === "building" ? (
          <UnitEditor
            key={`units-${listing.version}`}
            listingId={listing.id}
            units={listing.units}
            mediaJobs={mediaJobs}
            availableViews={listing.views}
            uploadEnabled={uploadEnabled}
            locale={locale}
            t={t}
          />
        ) : null}

        <PhotoManager
          key={`photos-${listing.version}`}
          mode={mode}
          listingId={listing.id}
          images={images}
          jobs={mediaJobs.filter((job) => job.unitId === null)}
          t={t}
          uploadEnabled={uploadEnabled}
        />

        <VideoManager
          key={`videos-${listing.version}-${listing.videos.map((video) => video.id).join("-")}`}
          videos={listing.videos}
          t={t}
        />

        <div className="sticky bottom-0 z-30 rounded-xl border border-border bg-card/95 p-4 shadow-[0_-12px_32px_-16px_rgba(0,0,0,0.35)] backdrop-blur sm:p-6">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">
              {t.publish.currentStatus}:
            </span>
            <StatusBadge
              status={listing.status}
              label={t.listings.status[listing.status]}
            />
            <span className="text-xs text-muted-foreground">
              {t.editor.fields.version} {version}
            </span>
          </div>

          {waitingForUploads ? (
            <p
              role="status"
              className="mt-3 rounded-md border border-border bg-muted/50 px-3 py-2 text-sm font-medium text-ink"
            >
              {t.photos.waitingForUpload}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {mode === "create" ? (
              <>
                <SubmitButton
                  size="lg"
                  name="intent"
                  value="draft-photos"
                  pendingLabel={t.editor.savingChanges}
                >
                  {t.editor.saveAndAddPhotos}
                </SubmitButton>
                <SubmitButton
                  size="lg"
                  name="intent"
                  value="draft"
                  variant="outline"
                  pendingLabel={t.editor.savingChanges}
                >
                  {t.editor.saveDraft}
                </SubmitButton>
              </>
            ) : listing.status === "draft" ? (
              <SubmitButton
                size="lg"
                name="intent"
                value="draft"
                pendingLabel={t.editor.savingChanges}
              >
                {t.editor.saveDraft}
              </SubmitButton>
            ) : null}

            {mode === "edit" && listing.status !== "draft" ? (
              <SubmitButton
                size="lg"
                name="intent"
                value="save"
                variant={listing.status === "published" ? "default" : "outline"}
                pendingLabel={t.editor.savingChanges}
              >
                {t.editor.saveChanges}
              </SubmitButton>
            ) : null}

            {mode === "edit" &&
            (listing.status === "draft" || listing.status === "archived") ? (
              <SubmitButton
                size="lg"
                name="intent"
                value="publish"
                pendingLabel={t.publish.publishing}
              >
                {t.publish.publish}
              </SubmitButton>
            ) : null}

            {listing.status === "published" ? (
              <>
                <SubmitButton
                  size="lg"
                  name="intent"
                  value="unpublish"
                  variant="outline"
                  pendingLabel={t.publish.unpublishing}
                  onClick={(event) => {
                    if (!window.confirm(t.publish.confirmUnpublish)) {
                      event.preventDefault();
                    }
                  }}
                >
                  {t.publish.unpublish}
                </SubmitButton>
                <SubmitButton
                  size="lg"
                  name="intent"
                  value="archive"
                  variant="outline"
                  pendingLabel={t.publish.archiving}
                  onClick={(event) => {
                    if (!window.confirm(t.publish.confirmArchive)) {
                      event.preventDefault();
                    }
                  }}
                >
                  {t.publish.archive}
                </SubmitButton>
              </>
            ) : null}

            {mode === "create" ? (
              <p className="text-xs text-muted-foreground">
                {t.editor.createFlowHint}
              </p>
            ) : null}
          </div>

          {state.problems && state.problems.length > 0 ? (
            <ul
              role="alert"
              className="mt-3 list-disc rounded-md border border-destructive/30 bg-destructive/5 py-2 pr-3 pl-8 text-sm text-destructive"
            >
              {state.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          ) : null}

          {state.status === "success" && state.message ? (
            <p role="status" className="mt-3 text-sm font-medium text-success">
              {state.message}
            </p>
          ) : null}

          {state.status === "error" && state.message ? (
            <p
              role="alert"
              className="mt-3 text-sm font-medium text-destructive"
            >
              {state.message}
            </p>
          ) : null}

          <p className="mt-3 text-xs text-muted-foreground">
            {listing.status === "published"
              ? t.publish.publishedHint
              : listing.status === "archived"
                ? t.publish.archivedHint
                : t.publish.draftHint}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t.publish.publishHint}
          </p>
        </div>
      </form>
    </PhotoUploadProvider>
  );
}
