"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Button } from "./ui";

type Question = { title: string; text?: string; action: string };
type Ask = (question: Question) => Promise<boolean>;
const Context = createContext<Ask | null>(null);

// Brauzerning oʻz confirm() oynasi oʻrniga. Telegram va Instagram ichidagi brauzer (yoki "boshqa oyna
// koʻrsatilmasin" belgilangan brauzer) uni koʻrsatmasdan "yoʻq" qaytaradi: "Bekor qilish" bosilardi-yu,
// hech narsa boʻlmasdi. <dialog> fokusni ichida ushlaydi, Esc bilan yopiladi va fokusni joyiga qaytaradi.
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [question, setQuestion] = useState<Question | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const resolve = useRef<((ok: boolean) => void) | null>(null);
  const pathname = usePathname();

  const ask = useCallback<Ask>(
    (next) =>
      new Promise((done) => {
        resolve.current?.(false);
        resolve.current = done;
        setQuestion(next);
      }),
    [],
  );

  useEffect(() => {
    if (question && !dialog.current?.open) dialog.current?.showModal();
  }, [question]);
  // Oyna ochiq turganda "Orqaga" bosilsa, savol yangi sahifa ustida osilib qolmaydi.
  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  // Hamma yoʻl shu yerga keladi: tugma, Esc, fon bosilishi. Javob — `returnValue`; "ha" dan boshqasi — yoʻq.
  const onClose = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    resolve.current?.(event.currentTarget.returnValue === "yes");
    resolve.current = null;
    setQuestion(null);
  };

  return (
    <Context.Provider value={ask}>
      {children}
      {question && (
        <dialog
          ref={dialog}
          role="alertdialog"
          aria-labelledby="confirm-title"
          aria-describedby={question.text ? "confirm-text" : undefined}
          onClose={onClose}
          onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-0 text-ink backdrop:bg-black/60"
        >
          <div className="space-y-4 p-6">
            <h2 id="confirm-title" className="text-xl font-bold [overflow-wrap:anywhere]">{question.title}</h2>
            {question.text && <p id="confirm-text" className="text-ink-soft">{question.text}</p>}
            {/* Xavfsiz javob birinchi: oyna ochilganda fokus unga tushadi, tasodifiy Enter hech narsani oʻchirmaydi. */}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>Ortga</Button>
              <Button type="button" variant="danger" onClick={() => dialog.current?.close("yes")}>{question.action}</Button>
            </div>
          </div>
        </dialog>
      )}
    </Context.Provider>
  );
}

export function useConfirm(): Ask {
  const ask = useContext(Context);
  if (!ask) throw new Error("useConfirm ConfirmProvider ichida ishlatiladi");
  return ask;
}
