// Words on the result screen, in English and in Urdu (decided 20 Dec: the result screen and
// the share dialog get Urdu, Home stays as it is). The English set is the screen's existing
// wording, unchanged. The Urdu set follows the reviewed sheet
// D:\200 Units Guard\urdu-review\result-screen-urdu.md, and each line cites its row number.
// Numbers stay in Western digits, as on IESCO bills, and "200" and "Rs" stay as they are.
// The numbers themselves come from lib/forecast.ts and lib/tariff.ts, never from here.
import {
  countWord,
  dayMonth,
  days,
  monthName,
  urduDayMonth,
  urduMonthName,
} from "@/components/format";

export type Lang = "en" | "ur";

// The sheet writes "the next six" as اگلے چھ. Other counts fall back to digits.
function urduCount(count: number): string {
  return count === 6 ? "چھ" : String(count);
}

export type ResultText = {
  date: (iso: string) => string;
  month: (index: number) => string;
  top: (disco: string, lastDate: string, todayDate: string) => string;
  leftProtected: string;
  leftUnderLimit: string;
  finishNear: (units: number) => string;
  finishNearClose: (units: number) => string;
  crossTomorrow: string;
  crossInDays: (count: number) => string;
  crossed: string;
  dueToday: string;
  late: (count: number) => string;
  countsUntilRead: string;
  used: (units: number, dayCount: number, rate: string) => string;
  nextIn: (count: number) => string;
  nextDue: string;
  barUsed: (units: number) => string;
  barForecast: (units: number) => string;
  pace: string;
  perDay: string;
  safeUntil: (date: string) => string;
  nextReading: string;
  dueNow: string;
  countsUntilReadShort: string;
  costDanger: string;
  costIf: string;
  costDangerDetail: (month1: number, following: number, perMonth: number) => string;
  costDetail: (month1: number, following: number, perMonth: number) => string;
  estimate: string;
  workedOut: string;
  fullStop: string;
  lastBills: (count: number) => string;
  historyOver: (month: string, units: number) => string;
  historyUnder: (month: string, max: number) => string;
  historyAtOrUnder: (month: string, max: number) => string;
  lateTitle: (count: number) => string;
  lateBody: (previous: string, last: string) => string;
  unprotectedTitle: (month: string) => string;
  unprotectedBody: (month: string, units: number, following: number) => string;
  share: string;
  update: string;
  anotherSample: string;
  changeNumbers: string;
  backToStart: string;
  savedHere: string; // the bill is remembered on this phone (app/savedBill.ts)
  deleteSaved: string;
  savedDeleted: string;
  making: string;
  send: string;
  save: string;
  drawFailed: string;
  close: string;
};

const en: ResultText = {
  date: dayMonth,
  month: monthName,
  top: (disco, last, today) =>
    `${disco || "Your"} bill, last read ${dayMonth(last)}. Today is ${dayMonth(today)}.`,
  leftProtected: "units left before you lose protected rates",
  leftUnderLimit: "units left under 200 this month",
  finishNear: (units) => `At your pace you will finish near ${units}.`,
  finishNearClose: (units) => `At your pace you will finish near ${units}, close to 200.`,
  crossTomorrow: "At your pace you will cross 200 tomorrow.",
  crossInDays: (count) => `At your pace you will cross 200 in ${count} days.`,
  crossed: "You have already crossed 200 this month.",
  dueToday: "Your reading is due today.",
  late: (count) => `Your reading is ${days(count)} late.`,
  countsUntilRead: "Units count until it is read.",
  used: (units, dayCount, rate) =>
    `You have used ${units} units in ${days(dayCount)}, about ${rate} a day.`,
  nextIn: (count) => `The next reading is in ${days(count)}.`,
  nextDue: "The next reading is due now.",
  barUsed: (units) => `${units} used`,
  barForecast: (units) => `${units} forecast`,
  pace: "Your pace",
  perDay: "units a day",
  safeUntil: (date) => `Safe pace until ${date}`,
  nextReading: "Next reading",
  dueNow: "Due now",
  countsUntilReadShort: "units count until it is read",
  costDanger: "Crossing will cost you about",
  costIf: "If you did cross 200, it would cost about",
  costDangerDetail: (month1, following, perMonth) =>
    `Over this bill and the next ${countWord(following)}, if you reach ${month1} units now and use about ${perMonth} a month after.`,
  costDetail: (month1, following, perMonth) =>
    `Over this bill and the next ${countWord(following)}, at ${month1} units now and about ${perMonth} a month after.`,
  estimate: "Estimate, excluding taxes and adjustments.",
  workedOut: "How this is worked out:",
  fullStop: ".",
  lastBills: (count) => `Your last ${count} bills`,
  historyOver: (month, units) => `${month} was over 200, at ${units} units.`,
  historyUnder: (month, max) => `Under 200 every month. Closest call was ${month} at ${max}.`,
  historyAtOrUnder: (month, max) =>
    `At or under 200 every month. Closest call was ${month} at ${max}.`,
  lateTitle: (count) => `Your last bill covered ${count} days`,
  lateBody: (previous, last) =>
    `Readings on ${previous} and ${last}. Each extra day adds units. On reading day, upload your own meter photo in the government Power Smart app.`,
  unprotectedTitle: (month) => `You are on unprotected rates until the ${month} bill.`,
  unprotectedBody: (month, units, following) =>
    `Your ${month} bill was ${units} units, over 200, so that bill and the next ${countWord(following)} are charged at unprotected rates. Stay at 200 or under every month to get protected rates back.`,
  share: "Share on WhatsApp",
  update: "Update with today's meter",
  anotherSample: "Try another sample",
  changeNumbers: "Change my numbers",
  backToStart: "Back to start",
  savedHere: "This bill is saved on this phone for next time.",
  deleteSaved: "Delete saved bill",
  savedDeleted: "Saved bill deleted.",
  making: "Making your card",
  send: "Send on WhatsApp",
  save: "Save image",
  drawFailed: "We could not make the picture on this phone. Send on WhatsApp still sends the message.",
  close: "Close",
};

const ur: ResultText = {
  date: urduDayMonth,
  month: urduMonthName,
  // Rows 1 and 2.
  top: (disco, last, today) =>
    `${disco ? `${disco} بل` : "آپ کا بل"}، آخری ریڈنگ ${urduDayMonth(last)}۔ آج ${urduDayMonth(today)} ہے۔`,
  leftProtected: "یونٹ باقی ہیں، اس کے بعد پروٹیکٹڈ ریٹ ختم", // row 3
  leftUnderLimit: "یونٹ باقی ہیں اس مہینے 200 کی حد تک", // row 4
  finishNear: (units) => `اسی رفتار سے یہ مہینہ تقریباً ${units} یونٹ پر ختم ہوگا۔`, // row 5
  finishNearClose: (units) =>
    `اسی رفتار سے یہ مہینہ تقریباً ${units} یونٹ پر ختم ہوگا، 200 کے بہت قریب۔`, // row 6
  crossTomorrow: "اسی رفتار سے آپ کل 200 یونٹ سے آگے نکل جائیں گے۔", // row 7
  crossInDays: (count) => `اسی رفتار سے آپ ${count} دن میں 200 یونٹ سے آگے نکل جائیں گے۔`, // row 8
  crossed: "آپ اس مہینے 200 یونٹ سے آگے جا چکے ہیں۔", // row 9
  dueToday: "آپ کی میٹر ریڈنگ آج ہونی ہے۔", // row 10
  late: (count) => `آپ کی میٹر ریڈنگ ${count} دن لیٹ ہے۔`, // row 11
  countsUntilRead: "ریڈنگ ہونے تک یونٹ بڑھتے رہیں گے۔", // row 12
  used: (units, dayCount, rate) =>
    `آپ ${dayCount} دن میں ${units} یونٹ استعمال کر چکے ہیں، یعنی روزانہ تقریباً ${rate}۔`, // row 13
  nextIn: (count) => `اگلی ریڈنگ ${count} دن بعد ہے۔`, // row 14
  nextDue: "اگلی ریڈنگ اب ہونی ہے۔", // row 15
  barUsed: (units) => `${units} استعمال`, // row 16
  barForecast: (units) => `${units} اندازہ`, // row 17
  pace: "آپ کی رفتار", // row 18
  perDay: "یونٹ روزانہ", // row 19
  safeUntil: (date) => `${date} تک محفوظ رفتار`, // row 20
  nextReading: "اگلی ریڈنگ", // row 21
  dueNow: "ابھی", // row 22
  countsUntilReadShort: "ریڈنگ تک یونٹ بڑھتے رہیں گے", // row 23
  costDanger: "200 سے آگے جانے پر تقریباً اتنا زیادہ بل آئے گا", // row 24
  costIf: "اگر 200 سے آگے گئے تو تقریباً اتنا زیادہ بل آئے گا", // row 25
  costDangerDetail: (month1, following, perMonth) =>
    `یہ بل اور اگلے ${urduCount(following)} بل ملا کر، اگر اس مہینے ${month1} یونٹ ہوئے اور اس کے بعد ہر مہینے تقریباً ${perMonth}۔`, // row 27
  costDetail: (month1, following, perMonth) =>
    `یہ بل اور اگلے ${urduCount(following)} بل ملا کر، اس مہینے ${month1} یونٹ اور اس کے بعد ہر مہینے تقریباً ${perMonth} پر۔`, // row 28
  estimate: "یہ اندازہ ہے، ٹیکس اور ایڈجسٹمنٹ کے بغیر۔", // row 29
  workedOut: "حساب:", // row 30
  fullStop: "۔",
  lastBills: (count) => `آپ کے پچھلے ${count} بل`, // row 31
  historyOver: (month, units) => `${month} میں ${units} یونٹ تھے، 200 سے زیادہ۔`, // row 34
  historyUnder: (month, max) => `ہر مہینے 200 سے کم۔ سب سے قریب ${month} تھا، ${max} یونٹ۔`, // row 32
  historyAtOrUnder: (month, max) =>
    `ہر مہینے 200 یا اس سے کم۔ سب سے قریب ${month} تھا، ${max} یونٹ۔`, // row 33
  lateTitle: (count) => `آپ کا پچھلا بل ${count} دن کا تھا`, // row 35
  lateBody: (previous, last) =>
    `ریڈنگ ${previous} اور ${last} کو ہوئی۔ ہر اضافی دن یونٹ بڑھاتا ہے۔ ریڈنگ والے دن سرکاری پاور سمارٹ ایپ میں اپنے میٹر کی تصویر خود اپ لوڈ کریں۔`, // row 36
  unprotectedTitle: (month) => `آپ ${month} کے بل تک نان پروٹیکٹڈ ریٹ پر ہیں۔`, // row 37
  unprotectedBody: (month, units, following) =>
    `آپ کا ${month} کا بل ${units} یونٹ کا تھا، یعنی 200 سے زیادہ، اس لیے وہ بل اور اگلے ${urduCount(following)} بل نان پروٹیکٹڈ ریٹ پر لگیں گے۔ پروٹیکٹڈ ریٹ واپس لینے کے لیے ہر مہینے 200 یا اس سے کم یونٹ رکھیں۔`, // row 38
  share: "واٹس ایپ پر شیئر کریں", // row 39
  update: "آج کی میٹر ریڈنگ ڈالیں", // row 40
  anotherSample: "دوسرا نمونہ دیکھیں", // row 41
  changeNumbers: "اپنے نمبر بدلیں", // row 42
  // Not on the sheet: drafted on 20 Dec for review on the PR preview.
  backToStart: "شروع پر واپس جائیں",
  savedHere: "یہ بل اگلی بار کے لیے اس فون پر محفوظ ہے۔", // saved-bill sheet row S6
  deleteSaved: "محفوظ بل مٹائیں", // row S3
  savedDeleted: "محفوظ بل مٹا دیا گیا۔", // row S4
  making: "آپ کا کارڈ بن رہا ہے", // row 46
  send: "واٹس ایپ پر بھیجیں", // row 47
  save: "تصویر محفوظ کریں", // row 48
  drawFailed: "اس فون پر تصویر نہیں بن سکی۔ واٹس ایپ پر بھیجیں دبانے سے پیغام پھر بھی چلا جائے گا۔", // row 49
  // Not on the sheet: drafted on 20 Dec for review on the PR preview.
  close: "بند کریں",
};

export const RESULT_TEXT: Record<Lang, ResultText> = { en, ur };
