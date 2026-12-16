"use client";

import type { LangCode } from "@/content/types";

const LAYOUTS: Partial<Record<LangCode, string[][]>> = {
  ru: [
    ["й", "ц", "у", "к", "е", "н", "г", "ш", "щ", "з", "х", "ъ"],
    ["ф", "ы", "в", "а", "п", "р", "о", "л", "д", "ж", "э", "ё"],
    ["я", "ч", "с", "м", "и", "т", "ь", "б", "ю"],
  ],
  ar: [
    ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج", "د"],
    ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك", "ط", "ذ"],
    ["ئ", "ء", "ؤ", "ر", "ى", "ة", "و", "ز", "ظ", "أ", "إ", "آ"],
  ],
  de: [["ä", "ö", "ü", "ß", "Ä", "Ö", "Ü"]],
  es: [["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"]],
  fr: [["é", "è", "ê", "à", "â", "ç", "ô", "î", "ù", "û", "ë", "œ"]],
};

/** On-screen keys for scripts and accents that Turkish keyboards don't have. */
export function VirtualKeyboard({ lang, onKey, onBackspace }: { lang: LangCode; onKey: (k: string) => void; onBackspace: () => void }) {
  const rows = LAYOUTS[lang];
  if (!rows) return null;
  const big = lang === "ru" || lang === "ar";
  return (
    <div className="mt-3 select-none space-y-1.5" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} aria-label="Keyboard">
      {rows.map((row, i) => (
        <div key={i} className="flex flex-wrap justify-center gap-1.5">
          {row.map((k) => (
            <button
              key={k}
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onKey(k)}
              className={`rounded-lg border border-line bg-surface font-semibold shadow-[inset_0_-2px_0_var(--line)] transition hover:bg-surface-2 active:translate-y-px ${big ? "h-10 min-w-9 px-2 text-lg" : "h-9 min-w-9 px-2"}`}
            >
              {k}
            </button>
          ))}
          {i === rows.length - 1 && (
            <>
              {big && (
                <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => onKey(" ")} className="h-10 w-24 rounded-lg border border-line bg-surface text-sm text-ink-soft">
                  ␣
                </button>
              )}
              <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={onBackspace} className="h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink-soft" aria-label="Backspace">
                ⌫
              </button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
