"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatArea } from "@/lib/format/area";
import { formatPriceShort, formatRentShort } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { NativeSelect } from "@/components/ui/native-select";
import type { ListingKind, UnitStatus } from "@/types/listing";

/**
 * Slim shape sent to the client. Avoid serializing unit photos/descriptions
 * for every unit in a large building; the table only needs these fields.
 */
export interface UnitTableUnit {
  id: string;
  name: string;
  floor: number;
  beds: number;
  baths: number;
  areaM2: number;
  priceVnd: number;
  status: UnitStatus;
}

export interface ListingUnitsListing {
  slug: string;
  kind: ListingKind;
  units: UnitTableUnit[];
}

export interface ListingUnitsProps {
  listing: ListingUnitsListing;
  locale: Locale;
}

const VISIBLE_PER_FLOOR = 8;
const FLOORS_PER_PAGE = 8;
const UNITS_PER_PAGE = 10;
/** A handful of units is always clearer as one list. */
const SINGLE_TABLE_MAX_UNITS = 6;
/** With this many floors and ~2 units per floor, floor sections stop helping. */
const SPARSE_MIN_FLOORS = 4;
const SPARSE_AVG_UNITS_PER_FLOOR = 2;

interface FloorGroup {
  key: string;
  floor: number;
  units: UnitTableUnit[];
}

/**
 * Available units for a building, grouped by floor.
 *
 * A 300-unit building would otherwise produce a 300-row table, so each floor
 * is collapsible and only the first few units are shown until expanded.
 */
export function ListingUnits({ listing, locale }: ListingUnitsProps) {
  const t = useTranslations("listing.detail");
  const isRent = listing.kind === "rent";
  const available = listing.units.filter((unit) => unit.status === "available");
  const floors = useMemo<FloorGroup[]>(() => {
    const byFloor = new Map<string, FloorGroup>();

    for (const unit of available) {
      const key = String(unit.floor);
      const group = byFloor.get(key) ?? {
        key,
        floor: unit.floor,
        units: [],
      };

      group.units.push(unit);
      byFloor.set(key, group);
    }

    return [...byFloor.values()].sort(
      (left, right) => left.floor - right.floor,
    );
  }, [available]);
  const [openFloors, setOpenFloors] = useState<Set<string>>(
    () =>
      new Set(
        floors.length <= 3
          ? floors.map((floor) => floor.key)
          : floors.slice(0, 1).map((floor) => floor.key),
      ),
  );
  const [expandedLists, setExpandedLists] = useState<Set<string>>(
    () => new Set(),
  );
  const [floorPage, setFloorPage] = useState(0);
  const [unitPage, setUnitPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(floors.length / FLOORS_PER_PAGE));
  const safePage = Math.min(floorPage, pageCount - 1);
  const visibleFloors = floors.slice(
    safePage * FLOORS_PER_PAGE,
    (safePage + 1) * FLOORS_PER_PAGE,
  );
  const useSingleTable =
    available.length <= SINGLE_TABLE_MAX_UNITS ||
    (floors.length >= SPARSE_MIN_FLOORS &&
      available.length / floors.length <= SPARSE_AVG_UNITS_PER_FLOOR);
  const sortedUnits = [...available].sort(
    (left, right) =>
      left.floor - right.floor || left.name.localeCompare(right.name),
  );
  const unitPageCount = Math.max(
    1,
    Math.ceil(sortedUnits.length / UNITS_PER_PAGE),
  );
  const safeUnitPage = Math.min(unitPage, unitPageCount - 1);
  const pagedUnits = sortedUnits.slice(
    safeUnitPage * UNITS_PER_PAGE,
    (safeUnitPage + 1) * UNITS_PER_PAGE,
  );
  const groupedColumns = [
    "unit",
    "beds",
    "baths",
    "area",
    "price",
    "view",
  ] as const;
  const singleColumns = [
    "floor",
    "unit",
    "beds",
    "baths",
    "area",
    "price",
    "view",
  ] as const;

  function jumpToFloor(key: string) {
    const index = floors.findIndex((floor) => floor.key === key);

    if (index < 0) {
      return;
    }

    setFloorPage(Math.floor(index / FLOORS_PER_PAGE));
    setOpenFloors((current) => new Set(current).add(key));
    requestAnimationFrame(() => {
      document
        .getElementById(`public-unit-floor-${key}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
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

  function floorLabel(floor: number): string {
    return t("floorLabel", { floor: formatNumber(floor, locale) });
  }

  function renderUnitRow(unit: UnitTableUnit, showFloor: boolean) {
    return (
      <tr key={unit.id} className="transition-colors hover:bg-muted/40">
        {showFloor ? (
          <td className="px-4 py-3 text-muted-foreground tabular-nums">
            {formatNumber(unit.floor, locale)}
          </td>
        ) : null}
        <th
          scope="row"
          className="px-4 py-3 font-medium whitespace-nowrap text-ink"
        >
          <Link
            href={`/homes/${listing.slug}/units/${unit.id}`}
            className="rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {unit.name}
          </Link>
        </th>
        <td className="px-4 py-3 text-muted-foreground tabular-nums">
          {formatNumber(unit.beds, locale)}
        </td>
        <td className="px-4 py-3 text-muted-foreground tabular-nums">
          {formatNumber(unit.baths, locale)}
        </td>
        <td className="px-4 py-3 text-muted-foreground tabular-nums">
          {formatArea(unit.areaM2, locale)}
        </td>
        <td className="px-4 py-3 font-medium text-ink tabular-nums">
          {isRent
            ? formatRentShort(unit.priceVnd, locale)
            : formatPriceShort(unit.priceVnd, locale)}
        </td>
        <td className="px-4 py-3 text-right">
          <Link
            href={`/homes/${listing.slug}/units/${unit.id}`}
            aria-label={`${t("viewUnit")}: ${unit.name}`}
            title={t("viewUnit")}
            className="inline-flex size-8 items-center justify-center rounded-full border border-border bg-card text-ink transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <ArrowUpRightIcon aria-hidden="true" className="size-4" />
          </Link>
        </td>
      </tr>
    );
  }

  if (available.length === 0) {
    return (
      <section
        aria-labelledby="listing-pricing-availability-heading"
        className="space-y-3"
      >
        <h2
          id="listing-pricing-availability-heading"
          className="font-display text-xl font-semibold text-ink"
        >
          {t("pricingAndAvailability")}
        </h2>
        <p className="rounded-xl border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
          {t("noAvailableUnits")}
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="listing-pricing-availability-heading"
      className="space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="listing-pricing-availability-heading"
          className="font-display text-xl font-semibold text-ink"
        >
          {t("pricingAndAvailability")}
        </h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {t("availableUnits", { count: available.length })}
        </p>
      </div>

      {!useSingleTable ? (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
            <div className="w-44">
              <NativeSelect
                aria-label={t("jumpToFloor")}
                value=""
                className="min-h-8"
                onChange={(event) => {
                  if (event.target.value) {
                    jumpToFloor(event.target.value);
                  }
                }}
              >
                <option value="">{t("jumpToFloor")}</option>
                {floors.map((floor) => (
                  <option key={floor.key} value={floor.key}>
                    {floorLabel(floor.floor)} ({floor.units.length})
                  </option>
                ))}
              </NativeSelect>
            </div>

            <button
              type="button"
              onClick={() =>
                setOpenFloors((current) => {
                  const next = new Set(current);

                  for (const floor of visibleFloors) {
                    next.add(floor.key);
                  }

                  return next;
                })
              }
              className="rounded-sm px-2 py-1 text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {t("expandPage")}
            </button>
            <button
              type="button"
              onClick={() => setOpenFloors(new Set())}
              className="rounded-sm px-2 py-1 text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {t("collapsePage")}
            </button>
          </div>

          {pageCount > 1 ? (
            <nav
              aria-label={t("floorPagination")}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm"
            >
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() =>
                  setFloorPage((current) => Math.max(0, current - 1))
                }
                className="inline-flex items-center gap-1 rounded-sm px-2 py-1 font-medium text-ink underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeftIcon aria-hidden="true" className="size-4" />
                {t("previousPage")}
              </button>
              <span className="text-muted-foreground tabular-nums">
                {t("floorPage", {
                  current: safePage + 1,
                  total: pageCount,
                })}
              </span>
              <button
                type="button"
                disabled={safePage === pageCount - 1}
                onClick={() =>
                  setFloorPage((current) =>
                    Math.min(pageCount - 1, current + 1),
                  )
                }
                className="inline-flex items-center gap-1 rounded-sm px-2 py-1 font-medium text-ink underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t("nextPage")}
                <ChevronRightIcon aria-hidden="true" className="size-4" />
              </button>
            </nav>
          ) : null}
        </>
      ) : null}

      {listing.units.length > available.length ? (
        <p className="text-xs text-muted-foreground">
          {t("availableOnlyNote")}
        </p>
      ) : null}

      {useSingleTable ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[38rem] text-left text-sm">
              <thead className="bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <tr>
                  {singleColumns.map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className={
                        column === "view"
                          ? "w-12 px-4 py-3 font-semibold"
                          : "px-4 py-3 font-semibold whitespace-nowrap"
                      }
                    >
                      {column === "view" ? (
                        <span className="sr-only">{t("unitColumns.view")}</span>
                      ) : (
                        t(`unitColumns.${column}`)
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pagedUnits.map((unit) => renderUnitRow(unit, true))}
              </tbody>
            </table>
          </div>

          {unitPageCount > 1 ? (
            <nav
              aria-label={t("floorPagination")}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm"
            >
              <button
                type="button"
                disabled={safeUnitPage === 0}
                onClick={() =>
                  setUnitPage((current) => Math.max(0, current - 1))
                }
                className="inline-flex items-center gap-1 rounded-sm px-2 py-1 font-medium text-ink underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeftIcon aria-hidden="true" className="size-4" />
                {t("previousPage")}
              </button>
              <span className="text-muted-foreground tabular-nums">
                {t("floorPage", {
                  current: safeUnitPage + 1,
                  total: unitPageCount,
                })}
              </span>
              <button
                type="button"
                disabled={safeUnitPage === unitPageCount - 1}
                onClick={() =>
                  setUnitPage((current) =>
                    Math.min(unitPageCount - 1, current + 1),
                  )
                }
                className="inline-flex items-center gap-1 rounded-sm px-2 py-1 font-medium text-ink underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t("nextPage")}
                <ChevronRightIcon aria-hidden="true" className="size-4" />
              </button>
            </nav>
          ) : null}
        </>
      ) : (
        <div className="space-y-3">
          {visibleFloors.map((floor) => {
            const open = openFloors.has(floor.key);
            const expanded = expandedLists.has(floor.key);
            const visibleUnits = expanded
              ? floor.units
              : floor.units.slice(0, VISIBLE_PER_FLOOR);

            return (
              <section
                key={floor.key}
                id={`public-unit-floor-${floor.key}`}
                className="scroll-mt-24 overflow-hidden rounded-xl border border-border bg-card"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => toggleFloor(floor.key)}
                  className="flex w-full items-center justify-between gap-3 bg-muted/40 px-4 py-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  <span className="flex min-w-0 items-center gap-2">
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
                      {floorLabel(floor.floor)}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {t("floorUnits", { count: floor.units.length })}
                  </span>
                </button>

                {open ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[34rem] text-left text-sm">
                      <thead className="bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        <tr>
                          {groupedColumns.map((column) => (
                            <th
                              key={column}
                              scope="col"
                              className={
                                column === "view"
                                  ? "w-12 px-4 py-3 font-semibold"
                                  : "px-4 py-3 font-semibold whitespace-nowrap"
                              }
                            >
                              {column === "view" ? (
                                <span className="sr-only">
                                  {t("unitColumns.view")}
                                </span>
                              ) : (
                                t(`unitColumns.${column}`)
                              )}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-border">
                        {visibleUnits.map((unit) => renderUnitRow(unit, false))}
                      </tbody>
                    </table>

                    {!expanded && floor.units.length > VISIBLE_PER_FLOOR ? (
                      <div className="border-t border-border p-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedLists((current) =>
                              new Set(current).add(floor.key),
                            )
                          }
                          className="rounded-sm text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                          {t("showAllFloorUnits", {
                            count: floor.units.length,
                          })}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}

      <p className="text-xs text-muted-foreground">{t("unitNote")}</p>
    </section>
  );
}
