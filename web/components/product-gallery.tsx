"use client";

import { useState } from "react";
import type { ProductImage as Image } from "@/lib/types";
import { ProductImage } from "./product-card";

// Kompyuterda kichik rasmlar chapda ustun boʻlib, telefonda katta rasm ostida qator boʻlib turadi.
export function ProductGallery({ images, title }: { images: Image[]; title: string }) {
  const [index, setIndex] = useState(0);
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row">
      {images.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto sm:flex-col sm:overflow-visible">
          {images.map((image, i) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`${i + 1}-rasm`}
              aria-pressed={i === index}
              className={`shrink-0 overflow-hidden rounded-lg ring-offset-2 ${i === index ? "ring-2 ring-ink" : "opacity-80 hover:opacity-100"}`}
            >
              <ProductImage src={image.url} alt="" className="h-16 w-16" />
            </button>
          ))}
        </div>
      )}
      <ProductImage src={images[index]?.url} alt={title} className="aspect-square w-full flex-1 rounded-2xl bg-paper" />
    </div>
  );
}
