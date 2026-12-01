"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { saveFloorPlansAction } from "@/app/admin/actions/listings";
import { SubmitButton } from "@/components/admin/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ADMIN_FORM_IDLE } from "@/lib/admin/action-types";
import type { AdminMessages } from "@/lib/admin/messages";
import type { AdminFloorPlan } from "@/lib/admin/types";
import type { FloorPlanInput } from "@/lib/admin/validation";

interface Row extends FloorPlanInput {
  key: string;
}

function toRows(plans: AdminFloorPlan[]): Row[] {
  return plans.map((plan) => ({
    key: plan.id,
    id: plan.id,
    nameVi: plan.nameVi,
    nameEn: plan.nameEn,
    beds: plan.beds,
    baths: plan.baths,
    areaM2: plan.areaM2,
    priceVnd: plan.priceVnd,
    available: plan.available,
  }));
}

const numberClass = "min-h-9 text-right tabular-nums";

export function FloorPlanEditor({
  listingId,
  version,
  plans,
  t,
}: {
  listingId: string;
  version: number;
  plans: AdminFloorPlan[];
  t: AdminMessages;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => toRows(plans));
  const [state, formAction] = useActionState(
    saveFloorPlansAction,
    ADMIN_FORM_IDLE,
  );

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state, router]);

  function update(index: number, patch: Partial<FloorPlanInput>) {
    setRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    );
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

  function add() {
    setRows((current) => [
      ...current,
      {
        key: crypto.randomUUID(),
        nameVi: "",
        nameEn: "",
        beds: 0,
        baths: 0,
        areaM2: 0,
        priceVnd: 0,
        available: 0,
      },
    ]);
  }

  function remove(index: number) {
    setRows((current) => current.filter((_, rowIndex) => rowIndex !== index));
  }

  const totalUnits = rows.reduce(
    (total, row) => total + Number(row.available || 0),
    0,
  );
  const currentVersion = state.version ?? version;
  const serialized = rows.map((row) => ({
    id: row.id,
    nameVi: row.nameVi,
    nameEn: row.nameEn,
    beds: row.beds,
    baths: row.baths,
    areaM2: row.areaM2,
    priceVnd: row.priceVnd,
    available: row.available,
  }));

  return (
    <form
      action={formAction}
      className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6"
    >
      <input type="hidden" name="id" value={listingId} />
      <input type="hidden" name="version" value={currentVersion} />
      <input type="hidden" name="plans" value={JSON.stringify(serialized)} />

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            {t.floorPlans.title}
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            {t.floorPlans.description}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <PlusIcon aria-hidden="true" />
          {t.floorPlans.add}
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          {t.floorPlans.empty}
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {rows.map((row, index) => (
            <li key={row.key} className="rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  {t.floorPlans.title} {index + 1}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.floorPlans.moveUp}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUpIcon aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.floorPlans.moveDown}
                    disabled={index === rows.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDownIcon aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t.floorPlans.remove}
                    onClick={() => remove(index)}
                  >
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor={`plan-${row.key}-nameVi`}>
                    {t.floorPlans.nameVi}
                  </Label>
                  <Input
                    id={`plan-${row.key}-nameVi`}
                    value={row.nameVi}
                    onChange={(event) =>
                      update(index, { nameVi: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`plan-${row.key}-nameEn`}>
                    {t.floorPlans.nameEn}
                  </Label>
                  <Input
                    id={`plan-${row.key}-nameEn`}
                    value={row.nameEn}
                    onChange={(event) =>
                      update(index, { nameEn: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`plan-${row.key}-available`}>
                    {t.floorPlans.available}
                  </Label>
                  <Input
                    id={`plan-${row.key}-available`}
                    type="number"
                    min={0}
                    step={1}
                    className={numberClass}
                    value={row.available}
                    onChange={(event) =>
                      update(index, { available: Number(event.target.value) })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`plan-${row.key}-beds`}>
                    {t.floorPlans.beds}
                  </Label>
                  <Input
                    id={`plan-${row.key}-beds`}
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
                  <Label htmlFor={`plan-${row.key}-baths`}>
                    {t.floorPlans.baths}
                  </Label>
                  <Input
                    id={`plan-${row.key}-baths`}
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
                  <Label htmlFor={`plan-${row.key}-area`}>
                    {t.floorPlans.area}
                  </Label>
                  <Input
                    id={`plan-${row.key}-area`}
                    type="number"
                    min={0}
                    step="0.01"
                    className={numberClass}
                    value={row.areaM2}
                    onChange={(event) =>
                      update(index, { areaM2: Number(event.target.value) })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`plan-${row.key}-price`}>
                    {t.floorPlans.price}
                  </Label>
                  <Input
                    id={`plan-${row.key}-price`}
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
              </div>
            </li>
          ))}
        </ol>
      )}

      <p className="mt-4 text-sm font-medium tabular-nums">
        {t.floorPlans.totalUnits}: {totalUnits}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel={t.floorPlans.saving}>
          {t.floorPlans.save}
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
