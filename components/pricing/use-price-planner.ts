"use client";

import { useState } from "react";
import { includedPages, maxPages } from "@/lib/content/price-list";
import { extraPageCount, type RemovablePart } from "@/lib/pricing/estimate";
import {
  type AddOnId,
  defaultPriceSelection,
  type PriceSelection,
  type StartingPointId,
} from "@/lib/pricing/price-selection";

/** The calculator's picks. Everything shown is worked out from `selection`. */
export const usePricePlanner = () => {
  const [selection, setSelection] = useState<PriceSelection>(
    defaultPriceSelection,
  );

  const start = (id: StartingPointId) =>
    setSelection((current) => ({ ...current, start: id }));

  const changePages = (change: 1 | -1) =>
    setSelection((current) => ({
      ...current,
      pages: Math.min(
        maxPages,
        Math.max(includedPages, current.pages + change),
      ),
    }));

  const add = (id: AddOnId) =>
    setSelection((current) => ({
      ...current,
      addOns: [...current.addOns.filter((addOn) => addOn !== id), id],
    }));

  const remove = (part: RemovablePart) =>
    setSelection((current) =>
      part === "extra-pages"
        ? { ...current, pages: includedPages }
        : {
            ...current,
            addOns: current.addOns.filter((addOn) => addOn !== part),
          },
    );

  const reset = () => setSelection(defaultPriceSelection);

  return {
    selection,
    extraPages: extraPageCount(selection),
    start,
    changePages,
    add,
    remove,
    reset,
  };
};

export type PricePlannerState = ReturnType<typeof usePricePlanner>;
