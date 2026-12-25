"use client";

import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/components/admin/admin-session";
import { useConfirm } from "@/components/confirm-dialog";
import { Button, ErrorNote, Field, inputStyles, Spinner, tapArea } from "@/components/ui";
import { errorText } from "@/lib/client-api";

type District = { id: number; name: string };
type Region = { id: number; name: string; district: District[] };

export default function AdminRegionsPage() {
  const [items, setItems] = useState<Region[] | null>(null);
  const [regionName, setRegionName] = useState("");
  const [districtNames, setDistrictNames] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const confirm = useConfirm();

  const load = useCallback(() => adminApi<Region[]>("/region").then(setItems).catch((e) => setError(errorText(e))), []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: () => Promise<unknown>, done?: () => void) => {
    setError("");
    try {
      await action();
      done?.();
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };
  const addRegion = (event: React.FormEvent) => {
    event.preventDefault();
    run(() => adminApi("/region", { body: { name: regionName.trim() } }), () => setRegionName(""));
  };
  const addDistrict = (region: Region) => (event: React.FormEvent) => {
    event.preventDefault();
    run(() => adminApi("/district", { body: { name: (districtNames[region.id] ?? "").trim(), region_id: region.id } }), () => setDistrictNames((d) => ({ ...d, [region.id]: "" })));
  };
  // Xaridor manzilida ishlatilgan hududni server oʻchirmaydi (400) — xato matni shu yerda chiqadi.
  const remove = async (path: string, name: string) => {
    if (await confirm({ title: `"${name}" oʻchirilsinmi?`, action: "Oʻchirish" })) run(() => adminApi(path, { method: "DELETE" }));
  };

  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl">Hududlar</h1>
      <p className="text-ink-soft">Xaridor manzil kiritganda shu roʻyxatdan tanlaydi. Tumani yoʻq viloyatda tuman soʻralmaydi, manzil qoʻlda yoziladi.</p>
      <form onSubmit={addRegion} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4">
        <div className="min-w-52 flex-1">
          <Field label="Yangi viloyat"><input className={inputStyles} value={regionName} onChange={(e) => setRegionName(e.target.value)} required minLength={2} maxLength={50} /></Field>
        </div>
        <Button type="submit">Qoʻshish</Button>
      </form>
      <ErrorNote>{error}</ErrorNote>
      {!items ? !error && <Spinner /> : (
        <ul className="space-y-3">
          {items.map((region) => (
            <li key={region.id} className="space-y-3 rounded-2xl border border-line bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold">{region.name}</h2>
                {region.district.length === 0 && (
                  <button className={`${tapArea} text-sm font-semibold text-block-red hover:underline`} onClick={() => remove(`/region/${region.id}`, region.name)}>Viloyatni oʻchirish</button>
                )}
              </div>
              {region.district.length > 0 && (
                <ul className="flex flex-wrap gap-2 text-sm">
                  {region.district.map((district) => (
                    <li key={district.id} className="flex items-center gap-1 rounded-full bg-paper py-0.5 pl-3 pr-0.5">
                      {district.name}
                      <button aria-label={`${district.name} tumanini oʻchirish`} className="grid h-8 w-8 place-items-center rounded-full text-block-red hover:bg-white" onClick={() => remove(`/district/${district.id}`, district.name)}>×</button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={addDistrict(region)} className="flex max-w-md gap-2">
                <input className={inputStyles} aria-label={`${region.name}: yangi tuman`} placeholder="Yangi tuman" value={districtNames[region.id] ?? ""} onChange={(e) => setDistrictNames((d) => ({ ...d, [region.id]: e.target.value }))} required minLength={2} maxLength={50} />
                <button className="shrink-0 px-2 font-semibold hover:underline">Qoʻshish</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
