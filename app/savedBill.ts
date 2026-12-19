// The bill remembered on this phone, so next time only today's meter reading is needed.
// CLAUDE.md: no database, browser storage only, wrapped in try/catch. It never leaves the
// phone, samples are never saved, and the person can delete it from Home or the result.
// Today's reading and date are not saved, since they change every time.
import { useMemo, useSyncExternalStore } from "react";
import { toQuery, type ManualInput } from "./manual/input";

const KEY = "200-units-guard:saved-bill";
const CHANGED = "200-units-guard:saved-bill-changed";

export type SavedBill = Omit<ManualInput, "todayReading" | "todayDate">;

function notify() {
  try {
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Nothing to tell.
  }
}

export function saveBill(bill: SavedBill): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ version: 1, bill }));
  } catch {
    // Storage blocked or full: the app works the same without it.
  }
  notify();
}

export function deleteBill(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: there is nothing saved to remove.
  }
  notify();
}

function snapshot(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(CHANGED, callback);
  window.addEventListener("storage", callback); // another tab saved or deleted it
  return () => {
    window.removeEventListener(CHANGED, callback);
    window.removeEventListener("storage", callback);
  };
}

// Only a well-formed bill is used. Anything else counts as nothing saved.
function parse(raw: string | null): SavedBill | null {
  if (!raw) return null;
  try {
    const bill = (JSON.parse(raw) as { bill?: Partial<SavedBill> }).bill;
    if (
      !bill ||
      typeof bill.disco !== "string" ||
      typeof bill.tariffCode !== "string" ||
      typeof bill.loadKw !== "number" ||
      typeof bill.lastReading !== "number" ||
      typeof bill.lastDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(bill.lastDate) ||
      !Array.isArray(bill.bills) ||
      !bill.bills.every((units) => typeof units === "number")
    ) {
      return null;
    }
    return {
      disco: bill.disco,
      tariffCode: bill.tariffCode,
      loadKw: bill.loadKw,
      lastReading: bill.lastReading,
      lastDate: bill.lastDate,
      previousDate: typeof bill.previousDate === "string" ? bill.previousDate : null,
      bills: bill.bills,
    };
  } catch {
    return null;
  }
}

// The saved bill, or null. The server has no storage, so the first render is null and the
// saved bill appears once the page runs in the browser.
export function useSavedBill(): SavedBill | null {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  return useMemo(() => parse(raw), [raw]);
}

export function isSameBill(a: SavedBill | null, b: SavedBill): boolean {
  return (
    a !== null &&
    a.disco === b.disco &&
    a.lastReading === b.lastReading &&
    a.lastDate === b.lastDate &&
    a.loadKw === b.loadKw
  );
}

// /meter for the saved bill: today's reading starts at the bill's own reading, and the meter
// screen asks for the real one.
export function meterHref(bill: SavedBill, todayIso: string): string {
  return `/meter?${toQuery({ ...bill, todayReading: bill.lastReading, todayDate: todayIso })}`;
}
