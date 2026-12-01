"use client";

import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";

import { PhotoManager } from "@/components/admin/photo-manager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { AdminLocale, AdminMessages } from "@/lib/admin/messages";
import type { AdminImage, AdminMediaJob, AdminUnit } from "@/lib/admin/types";
import type { UnitInput } from "@/lib/admin/validation";
import {
  UNIT_FEATURE_HINTS,
  UNIT_FEATURE_LABELS,
  VIEW_LABELS,
} from "@/lib/data/taxonomy";
import { VIEWS } from "@/lib/filters/schema";
import {
  UNIT_FEATURES,
  UNIT_OWNER_TYPES,
  UNIT_STATUSES,
  type ViewId,
} from "@/types/listing";

interface Row extends UnitInput {
  key: string;
  images: AdminImage[];
}

interface FloorGroup {
  key: string;
  floor: number;
  rows: { row: Row; index: number }[];
}

function toRows(units: AdminUnit[]): Row[] {
  return units.map((unit) => ({
    key: unit.id,
    id: unit.id,
    name: unit.name,
    floor: unit.floor,
    descriptionVi: unit.descriptionVi,
    descriptionEn: unit.descriptionEn,
    beds: unit.beds,
    baths: unit.baths,
    areaM2: unit.areaM2,
    priceVnd: unit.priceVnd,
    status: unit.status,
    ownerType: unit.ownerType,
    views: unit.views,
    features: unit.features,
    images: unit.images,
  }));
}

const numberClass = "min-h-9 text-right tabular-nums";
const FLOORS_PER_PAGE = 8;

function floorKey(floor: number): string {
  return String(floor);
}

function initialOpenFloors(units: AdminUnit[]): Set<string> {
  const keys = [...new Set(units.map((unit) => floorKey(unit.floor)))];

  if (keys.length <= 3 && units.length <= 20) {
    return new Set(keys);
  }

  const firstFloor = [...units].sort(
    (left, right) => left.floor - right.floor,
  )[0]?.floor;

  return new Set([floorKey(firstFloor ?? 1)]);
}

/**
 * Units are local editor state. The hidden `units` input is submitted with the
 * page's single Save action; nothing is written per row.
 *
 * Rows are grouped by floor so a 50-floor building stays navigable. Floors are
 * collapsible and the sticky floor bar can jump straight to one.
 */
export function UnitEditor({
  listingId,
  units,
  mediaJobs,
  availableViews,
  uploadEnabled,
  locale,
  t,
}: {
  listingId: string;
  units: AdminUnit[];
  mediaJobs: AdminMediaJob[];
  availableViews: ViewId[];
  uploadEnabled: boolean;
  locale: AdminLocale;
  t: AdminMessages;
}) {
  const [rows, setRows] = useState<Row[]>(() => toRows(units));
  const [openFloors, setOpenFloors] = useState<Set<string>>(() =>
    initialOpenFloors(units),
  );
  const [floorPage, setFloorPage] = useState(0);

  function openFloor(key: string) {
    setOpenFloors((current) => {
      if (current.has(key)) {
        return current;
      }

      return new Set(current).add(key);
    });
  }

  function revealFloor(floor: number) {
    const floors = [...new Set([...rows.map((row) => row.floor), floor])].sort(
      (left, right) => left - right,
    );

    setFloorPage(Math.floor(floors.indexOf(floor) / FLOORS_PER_PAGE));
    openFloor(floorKey(floor));
    requestAnimationFrame(() => {
      document
        .getElementById(`unit-floor-${floorKey(floor)}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function update(index: number, patch: Partial<UnitInput>) {
    setRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    );

    if (patch.floor !== undefined) {
      revealFloor(patch.floor);
    }
  }

  function move(index: number, direction: -1 | 1) {
    setRows((current) => {
      const next = [...current];
      const target = index + direction;

      if (target < 0 || target >= next.length) {
        return current;
      }

      const [item] = next.splice(index, 1);

      if (!item) {
        return current;
      }

      next.splice(target, 0, item);

      return next;
    });
  }

  function add(floor: number) {
    setRows((current) => [
      ...current,
      {
        key: crypto.randomUUID(),
        name: "",
        floor,
        descriptionVi: "",
        descriptionEn: "",
        beds: 1,
        baths: 1,
        areaM2: 0,
        priceVnd: 0,
        status: "available",
        ownerType: "developer",
        views: [],
        features: [],
        images: [],
      },
    ]);
    revealFloor(floor);
  }

  function remove(index: number) {
    setRows((current) => current.filter((_, rowIndex) => rowIndex !== index));
  }

  function toggleFloor(key: string) {
    setOpenFloors((current) => {
      const next = new Set(current);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  }

  function jumpToFloor(key: string) {
    const index = groups.findIndex((group) => group.key === key);

    if (index < 0) {
      return;
    }

    setFloorPage(Math.floor(index / FLOORS_PER_PAGE));
    openFloor(key);
    requestAnimationFrame(() => {
      document
        .getElementById(`unit-floor-${key}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const groups: FloorGroup[] = (() => {
    const byFloor = new Map<string, FloorGroup>();

    rows.forEach((row, index) => {
      const key = floorKey(row.floor);
      const group = byFloor.get(key) ?? {
        key,
        floor: row.floor,
        rows: [],
      };

      group.rows.push({ row, index });
      byFloor.set(key, group);
    });

    return [...byFloor.values()].sort(
      (left, right) => left.floor - right.floor,
    );
  })();

  const pageCount = Math.max(1, Math.ceil(groups.length / FLOORS_PER_PAGE));
  const safePage = Math.min(floorPage, pageCount - 1);
  const visibleGroups = groups.slice(
    safePage * FLOORS_PER_PAGE,
    (safePage + 1) * FLOORS_PER_PAGE,
  );

  const totalAvailable = rows.filter(
    (row) => row.status === "available",
  ).length;
  const serialized = rows.map((row) => ({
    id: row.id,
    name: row.name,
    floor: row.floor,
    descriptionVi: row.descriptionVi,
    descriptionEn: row.descriptionEn,
    beds: row.beds,
    baths: row.baths,
    areaM2: row.areaM2,
    priceVnd: row.priceVnd,
    status: row.status,
    ownerType: row.ownerType,
    views: row.views,
    features: row.features,
  }));

  function floorLabel(floor: number): string {
    return t.units.floorLabel.replace("{floor}", String(floor));
  }

  function renderRow(row: Row, index: number) {
    return (
      <li key={row.key} className="rounded-lg border border-border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">
            {row.name || t.units.nameFallback}
          </p>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t.units.moveUp}
              disabled={index === 0}
              onClick={() => move(index, -1)}
            >
              <ArrowUpIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t.units.moveDown}
              disabled={index === rows.length - 1}
              onClick={() => move(index, 1)}
            >
              <ArrowDownIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t.units.remove}
              onClick={() => remove(index)}
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-name`}>{t.units.name}</Label>
            <Input
              id={`unit-${row.key}-name`}
              value={row.name}
              required
              placeholder={t.units.nameHint}
              onChange={(event) => update(index, { name: event.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-floor`}>{t.units.floor}</Label>
            <Input
              id={`unit-${row.key}-floor`}
              type="number"
              min={0}
              max={500}
              step={1}
              required
              className={numberClass}
              value={row.floor}
              onChange={(event) =>
                update(index, {
                  floor: Number(event.target.value),
                })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-beds`}>{t.units.beds}</Label>
            <Input
              id={`unit-${row.key}-beds`}
              type="number"
              min={0}
              max={50}
              step={1}
              className={numberClass}
              value={row.beds}
              onChange={(event) =>
                update(index, { beds: Number(event.target.value) })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-baths`}>{t.units.baths}</Label>
            <Input
              id={`unit-${row.key}-baths`}
              type="number"
              min={0}
              max={50}
              step="0.5"
              className={numberClass}
              value={row.baths}
              onChange={(event) =>
                update(index, { baths: Number(event.target.value) })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-area`}>{t.units.area}</Label>
            <Input
              id={`unit-${row.key}-area`}
              type="number"
              min={0.01}
              step="0.01"
              required
              className={numberClass}
              value={row.areaM2}
              onChange={(event) =>
                update(index, { areaM2: Number(event.target.value) })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-price`}>{t.units.price}</Label>
            <Input
              id={`unit-${row.key}-price`}
              type="number"
              min={0}
              step={1}
              className={numberClass}
              value={row.priceVnd}
              onChange={(event) =>
                update(index, { priceVnd: Number(event.target.value) })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-status`}>{t.units.status}</Label>
            <NativeSelect
              id={`unit-${row.key}-status`}
              value={row.status}
              onChange={(event) =>
                update(index, {
                  status: event.target.value as UnitInput["status"],
                })
              }
            >
              {UNIT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t.units.statuses[status]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-owner`}>{t.units.ownerType}</Label>
            <NativeSelect
              id={`unit-${row.key}-owner`}
              value={row.ownerType}
              onChange={(event) =>
                update(index, {
                  ownerType: event.target.value as UnitInput["ownerType"],
                })
              }
            >
              {UNIT_OWNER_TYPES.map((owner) => (
                <option key={owner} value={owner}>
                  {t.units.owners[owner]}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-description-vi`}>
              {t.units.descriptionVi}
            </Label>
            <Textarea
              id={`unit-${row.key}-description-vi`}
              rows={3}
              value={row.descriptionVi}
              placeholder={t.units.descriptionHint}
              onChange={(event) =>
                update(index, { descriptionVi: event.target.value })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`unit-${row.key}-description-en`}>
              {t.units.descriptionEn}
            </Label>
            <Textarea
              id={`unit-${row.key}-description-en`}
              rows={3}
              value={row.descriptionEn}
              placeholder={t.units.descriptionHint}
              onChange={(event) =>
                update(index, { descriptionEn: event.target.value })
              }
            />
          </div>
        </div>

        <fieldset className="mt-3">
          <legend className="text-sm font-medium">{t.units.views}</legend>
          {availableViews.length === 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {t.units.noViews}
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {VIEWS.filter((view) => availableViews.includes(view)).map(
                (view) => (
                  <label
                    key={view}
                    className="flex items-center gap-2 text-sm"
                    htmlFor={`unit-${row.key}-view-${view}`}
                  >
                    <input
                      id={`unit-${row.key}-view-${view}`}
                      type="checkbox"
                      checked={row.views.includes(view)}
                      onChange={(event) =>
                        update(index, {
                          views: event.target.checked
                            ? [...row.views, view]
                            : row.views.filter(
                                (candidate) => candidate !== view,
                              ),
                        })
                      }
                      className="size-4 rounded border-input accent-[var(--brand)]"
                    />
                    {VIEW_LABELS[view][locale]}
                  </label>
                ),
              )}
            </div>
          )}
        </fieldset>

        <fieldset className="mt-3">
          <legend className="text-sm font-medium">{t.units.features}</legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {UNIT_FEATURES.map((feature) => (
              <label
                key={feature}
                className="flex items-center gap-2 text-sm"
                htmlFor={`unit-${row.key}-feature-${feature}`}
                title={UNIT_FEATURE_HINTS[feature][locale]}
              >
                <input
                  id={`unit-${row.key}-feature-${feature}`}
                  type="checkbox"
                  checked={row.features.includes(feature)}
                  onChange={(event) =>
                    update(index, {
                      features: event.target.checked
                        ? [...row.features, feature]
                        : row.features.filter(
                            (candidate) => candidate !== feature,
                          ),
                    })
                  }
                  className="size-4 rounded border-input accent-[var(--brand)]"
                />
                {UNIT_FEATURE_LABELS[feature][locale]}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t.units.featuresHint}
          </p>
        </fieldset>

        {row.id ? (
          <div className="mt-3">
            <PhotoManager
              mode="edit"
              listingId={listingId}
              unitId={row.id}
              images={row.images}
              jobs={mediaJobs.filter((job) => job.unitId === row.id)}
              uploadEnabled={uploadEnabled}
              t={t}
            />
          </div>
        ) : (
          <p className="mt-3 rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
            {t.units.saveFirstForPhotos}
          </p>
        )}
      </li>
    );
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
      <input type="hidden" name="units" value={JSON.stringify(serialized)} />

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            {t.units.title}
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            {t.units.description}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => add(groups[0]?.floor ?? 1)}
        >
          <PlusIcon aria-hidden="true" />
          {t.units.add}
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          {t.units.empty}
        </p>
      ) : (
        <>
          <div className="sticky top-0 z-10 mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/95 px-3 py-2 backdrop-blur">
            <span className="text-sm font-medium tabular-nums">
              {t.units.totalUnits}: {rows.length} · {t.units.totalAvailable}:{" "}
              {totalAvailable}
            </span>
            <div className="w-44">
              <NativeSelect
                aria-label={t.units.jumpToFloor}
                value=""
                className="min-h-8"
                onChange={(event) => {
                  if (event.target.value) {
                    jumpToFloor(event.target.value);
                  }
                }}
              >
                <option value="">{t.units.jumpToFloor}</option>
                {groups.map((group) => (
                  <option key={group.key} value={group.key}>
                    {floorLabel(group.floor)} ({group.rows.length})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                setOpenFloors((current) => {
                  const next = new Set(current);

                  for (const group of visibleGroups) {
                    next.add(group.key);
                  }

                  return next;
                })
              }
            >
              {t.units.expandPage}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpenFloors(new Set())}
            >
              {t.units.collapsePage}
            </Button>
          </div>

          {pageCount > 1 ? (
            <nav
              aria-label={t.units.floorPagination}
              className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
            >
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={safePage === 0}
                onClick={() => setFloorPage(Math.max(0, safePage - 1))}
              >
                <ChevronLeftIcon aria-hidden="true" />
                {t.units.previousPage}
              </Button>
              <span className="text-muted-foreground tabular-nums">
                {t.units.floorPage
                  .replace("{current}", String(safePage + 1))
                  .replace("{total}", String(pageCount))}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={safePage === pageCount - 1}
                onClick={() =>
                  setFloorPage(Math.min(pageCount - 1, safePage + 1))
                }
              >
                {t.units.nextPage}
                <ChevronRightIcon aria-hidden="true" />
              </Button>
            </nav>
          ) : null}

          <div className="mt-3 space-y-3">
            {visibleGroups.map((group) => {
              const available = group.rows.filter(
                ({ row }) => row.status === "available",
              ).length;
              const open = openFloors.has(group.key);

              return (
                <section
                  key={group.key}
                  id={`unit-floor-${group.key}`}
                  className="scroll-mt-20 overflow-hidden rounded-lg border border-border"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 px-3 py-2">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => toggleFloor(group.key)}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                    >
                      {open ? (
                        <ChevronUpIcon
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                      ) : (
                        <ChevronDownIcon
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                      )}
                      <span className="font-medium text-ink">
                        {floorLabel(group.floor)}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {t.units.floorSummary
                          .replace("{total}", String(group.rows.length))
                          .replace("{available}", String(available))}
                      </span>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => add(group.floor)}
                    >
                      <PlusIcon aria-hidden="true" />
                      {t.units.addToFloor}
                    </Button>
                  </div>

                  {open ? (
                    <ol className="space-y-3 p-3">
                      {group.rows.map(({ row, index }) =>
                        renderRow(row, index),
                      )}
                    </ol>
                  ) : null}
                </section>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
