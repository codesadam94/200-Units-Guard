"use client";

import { useEffect, useRef, useState } from "react";
import { buttonPrimary, buttonSecondary } from "./buttons";
import { drawShareCard, shareText } from "./shareCard";

type Card = { url: string; file: File; nativeShare: boolean };

// The Urdu result passes its own words (app/result/strings.ts). The card image and the
// WhatsApp message stay the same in both languages: they already carry the Urdu line.
export type ShareText = {
  share: string;
  making: string;
  send: string;
  save: string;
  drawFailed: string;
  close: string;
};

const ENGLISH: ShareText = {
  share: "Share on WhatsApp",
  making: "Making your card",
  send: "Send on WhatsApp",
  save: "Save image",
  drawFailed: "We could not make the picture on this phone. Send on WhatsApp still sends the message.",
  close: "Close",
};

// "Share on WhatsApp" on the result screen. DESIGN.md: the share card opens as an overlay
// (dissolve 0.25 s) and a tap outside closes it. A phone that can share images sends the
// card through its share sheet (WhatsApp is one tap away). Otherwise the message opens in
// WhatsApp as text and the image can be saved.
export default function ShareButton({
  unitsLeft,
  words = ENGLISH,
}: {
  unitsLeft: number;
  words?: ShareText;
}) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [failed, setFailed] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const firstAction = useRef<HTMLElement | null>(null);
  const text = shareText(unitsLeft);

  async function openCard() {
    setOpen(true);
    if (card) return;
    try {
      const canvas = document.createElement("canvas");
      await drawShareCard(canvas, unitsLeft);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("The card could not be turned into an image.");
      const file = new File([blob], "200-units-guard.png", { type: "image/png" });
      const nativeShare =
        typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
      setCard({ url: URL.createObjectURL(blob), file, nativeShare });
    } catch {
      // The message can still go out on WhatsApp without the image.
      setFailed(true);
    }
  }

  function close() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  async function shareNatively() {
    if (!card) return;
    try {
      await navigator.share({ files: [card.file], text });
    } catch {
      // The person closed the share sheet. Nothing to do.
    }
  }

  useEffect(() => {
    if (!open) return;
    firstAction.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, card]);

  return (
    <>
      <button ref={trigger} type="button" onClick={() => void openCard()} className={buttonPrimary}>
        {words.share}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div aria-hidden="true" className="share-fade absolute inset-0 bg-ink/70" onClick={close} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Share card"
            className="share-fade relative w-full max-w-[380px] rounded-[12px] bg-paper p-4"
          >
            {card ? (
              // A local blob: URL made in the browser, so next/image cannot optimise it.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={card.url}
                alt={`Share card: ${unitsLeft} units left`}
                width={1080}
                height={1080}
                className="aspect-square w-full rounded-[8px]"
              />
            ) : (
              <p
                role="status"
                className="flex aspect-square items-center justify-center p-6 text-center text-[15px] text-soft"
              >
                {failed ? words.drawFailed : words.making}
              </p>
            )}
            <div className="mt-4 flex flex-col gap-[10px]">
              {card?.nativeShare ? (
                <button
                  ref={(el) => {
                    firstAction.current = el;
                  }}
                  type="button"
                  onClick={() => void shareNatively()}
                  className={buttonPrimary}
                >
                  {words.send}
                </button>
              ) : (
                <a
                  ref={(el) => {
                    firstAction.current = el;
                  }}
                  href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonPrimary}
                >
                  {words.send}
                </a>
              )}
              {card && (
                <a href={card.url} download="200-units-guard.png" className={buttonSecondary}>
                  {words.save}
                </a>
              )}
              <button type="button" onClick={close} className={buttonSecondary}>
                {words.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
