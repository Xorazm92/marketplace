"use client";

import { Button } from "@/components/ui";

// `retry` (reset emas): reset sahifani serverdan qayta soʻramaydi, xato esa aynan server javobida.
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <div className="space-y-4 py-16 text-center">
      <h1 className="text-3xl sm:text-4xl">Sahifa yuklanmadi</h1>
      <p className="text-ink-soft">Server javob bermadi. Internetni tekshirib, qayta urinib koʻring.</p>
      <Button onClick={() => retry()}>Qayta urinish</Button>
    </div>
  );
}
