// "Try a sample bill photo" on Snap my bill. Judges have no bill to photograph, so two real
// IESCO bills (Nov 2026, two connections of one household) are offered with every personal
// detail removed (name, address, reference number, consumer ID, meter number, location,
// QR codes and barcode) and a visible SAMPLE watermark (CLAUDE.md).
//
// A sample goes through the same photo reader as a camera photo. If the reader is busy or out
// of its free quota, the sample still opens with the reading the reader gave for this same
// image on 2026-12-19, so the sample path never depends on the API (SPEC.md 10).
import type { Extraction } from "@/lib/extract";

export type SampleBill = {
  n: 1 | 2;
  image: string; // full photo, sent to /api/read
  thumb: string; // small copy for the button
  alt: string;
  caption: string;
  label: string; // the button's accessible name
  saved: Extraction;
};

type History = readonly (readonly [string, number])[];

function saved(bill: {
  presentReading: number;
  previousReading: number;
  units: number;
  loadKw: number;
  history: History;
}): Extraction {
  return {
    bill: {
      disco: "IESCO",
      tariff_code: "A-1A(01)",
      bill_month: "NOV 26",
      reading_date: "2026-11-19",
      present_reading: bill.presentReading,
      previous_reading: bill.previousReading,
      units_this_bill: bill.units,
      sanctioned_load_kw: bill.loadKw,
      history: bill.history.map(([month, units]) => ({ month, units })),
      confidence: 0.95,
    },
    unclearMonths: [],
    problems: [],
    complete: true,
  };
}

export const SAMPLE_BILLS: readonly SampleBill[] = [
  {
    n: 1,
    image: "/samples/sample-bill-1.jpg",
    thumb: "/samples/sample-bill-1-thumb.jpg",
    alt: "SAMPLE: redacted IESCO bill 1, November 2026",
    caption: "IESCO, 1 kW, 75 units",
    label: "Try sample bill 1: IESCO, 1 kW, 75 units",
    saved: saved({
      presentReading: 2818.95,
      previousReading: 2744,
      units: 75,
      loadKw: 1,
      history: [
        ["OCT 26", 172], ["SEP 26", 158], ["AUG 26", 194], ["JUL 26", 188], ["JUN 26", 184],
        ["MAY 26", 96], ["APR 26", 110], ["MAR 26", 88], ["FEB 26", 57], ["JAN 26", 88],
        ["DEC 25", 65], ["NOV 25", 67],
      ],
    }),
  },
  {
    n: 2,
    image: "/samples/sample-bill-2.jpg",
    thumb: "/samples/sample-bill-2-thumb.jpg",
    alt: "SAMPLE: redacted IESCO bill 2, November 2026",
    caption: "IESCO, 1.95 kW, 102 units",
    label: "Try sample bill 2: IESCO, 1.95 kW, 102 units",
    saved: saved({
      presentReading: 3133.99,
      previousReading: 3032.41,
      units: 102,
      loadKw: 1.95,
      history: [
        ["OCT 26", 62], ["SEP 26", 190], ["AUG 26", 173], ["JUL 26", 198], ["JUN 26", 186],
        ["MAY 26", 138], ["APR 26", 69], ["MAR 26", 116], ["FEB 26", 139], ["JAN 26", 95],
        ["DEC 25", 101], ["NOV 25", 96],
      ],
    }),
  },
];

export const SAMPLE_SAVED_NOTE =
  "Photo reading is busy, so this shows the saved reading of this sample.";
