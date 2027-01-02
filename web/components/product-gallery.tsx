"use client";

import { useRef, useState } from "react";
import type { ProductImage as Image } from "@/lib/types";
import { Icon } from "./icons";
import { ProductImage } from "./product-card";

const arrow = "absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white shadow-[0_1px_6px_rgba(34,34,34,0.25)] transition hover:scale-105";

// Kompyuterda kichik rasmlar chapda ustun boʻlib, telefonda katta rasm ostida qator boʻlib turadi.
// Katta rasm — brauzerning oʻz aylantirishi (scroll-snap): telefonda barmoq bilan suriladi, kutubxonasiz.
// Bosilganda toʻliq ekran: kartada rasm kvadratga kesiladi, u yerda butunligicha koʻrinadi.
export function ProductGallery({ images, title }: { images: Image[]; title: string }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  // Tugma bilan tanlangan rasm: silliq surilish tugaguncha oraliq rasmlar raqamni ("2 / 4") miltillatmasin.
  const target = useRef<number | null>(null);
  const many = images.length > 1;

  const go = (to: number) => {
    const next = (to + images.length) % images.length;
    target.current = next;
    setIndex(next);
    track.current?.scrollTo({ left: track.current.clientWidth * next });
  };
  const onScroll = () => {
    const el = track.current;
    if (!el?.clientWidth) return;
    const shown = Math.round(el.scrollLeft / el.clientWidth);
    if (target.current == null) setIndex(shown);
    else if (target.current === shown) target.current = null;
  };

  if (!images.length) return <ProductImage alt={title} className="aspect-square w-full rounded-2xl" />;

  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start">
      {many && (
        <div className="no-scrollbar -mx-1 flex shrink-0 gap-2.5 overflow-x-auto p-1 sm:mx-0 sm:max-h-[640px] sm:flex-col sm:overflow-y-auto">
          {images.map((image, i) => (
            <button
              key={image.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`${i + 1}-rasm`}
              aria-pressed={i === index}
              className={`shrink-0 overflow-hidden rounded-lg ${i === index ? "ring-2 ring-ink" : "opacity-75 hover:opacity-100"}`}
            >
              <ProductImage src={image.url} alt="" sizes="64px" className="h-16 w-16" />
            </button>
          ))}
        </div>
      )}
      <div className="relative min-w-0 flex-1">
        <div ref={track} onScroll={onScroll} onPointerDown={() => { target.current = null; }} onWheel={() => { target.current = null; }} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto scroll-smooth rounded-2xl motion-reduce:scroll-auto">
          {images.map((image, i) => (
            <button key={image.id} type="button" onClick={() => dialog.current?.showModal()} aria-label={`${i + 1}-rasmni kattalashtirish`} tabIndex={i === index ? 0 : -1} className="w-full shrink-0 cursor-zoom-in snap-center">
              <ProductImage src={image.url} alt={i === 0 ? title : `${title}, ${i + 1}-rasm`} eager={i === 0} sizes="(min-width: 1024px) 640px, 100vw" className="aspect-square w-full" />
            </button>
          ))}
        </div>
        {many && (
          <>
            <button type="button" aria-label="Oldingi rasm" onClick={() => go(index - 1)} className={`${arrow} left-3 hidden sm:grid`}><Icon name="left" className="h-5 w-5" /></button>
            <button type="button" aria-label="Keyingi rasm" onClick={() => go(index + 1)} className={`${arrow} right-3 hidden sm:grid`}><Icon name="right" className="h-5 w-5" /></button>
            <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-ink/75 px-2.5 py-1 text-xs font-semibold text-white">{index + 1} / {images.length}</span>
          </>
        )}
      </div>

      <dialog
        ref={dialog}
        aria-label={title}
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        onKeyDown={(event) => {
          if (many && event.key === "ArrowLeft") go(index - 1);
          if (many && event.key === "ArrowRight") go(index + 1);
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0 backdrop:bg-black/60"
      >
        <div className="relative grid h-full w-full place-items-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- toʻliq ekranda asl rasm kerak, kichraytirilgani emas */}
          <img src={images[index].url} alt={title} loading="lazy" className="max-h-dvh max-w-full object-contain" />
          <button type="button" aria-label="Yopish" onClick={() => dialog.current?.close()} className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white shadow-[0_1px_6px_rgba(34,34,34,0.25)]"><Icon name="close" /></button>
          {many && (
            <>
              <button type="button" aria-label="Oldingi rasm" onClick={() => go(index - 1)} className={`${arrow} left-4`}><Icon name="left" className="h-5 w-5" /></button>
              <button type="button" aria-label="Keyingi rasm" onClick={() => go(index + 1)} className={`${arrow} right-4`}><Icon name="right" className="h-5 w-5" /></button>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
