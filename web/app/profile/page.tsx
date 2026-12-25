"use client";

import { AccountNav } from "@/components/account-nav";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/client-api";
import type { Address, User } from "@/lib/types";
import { AddressForm, AddressLine } from "@/components/address-form";
import { useConfirm } from "@/components/confirm-dialog";
import { RequireUser } from "@/components/require-user";
import { useSession } from "@/components/session";
import { Button, cardStyles, ErrorNote, Field, inputStyles, tapArea } from "@/components/ui";

function Profile() {
  const router = useRouter();
  const { user, setUser, signOut } = useSession();
  const [form, setForm] = useState({ first_name: user?.first_name ?? "", last_name: user?.last_name ?? "" });
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const confirm = useConfirm();

  useEffect(() => {
    api<Address[]>("/addresses").then(setAddresses).catch((e) => setError(errorText(e)));
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      setUser(await api<User>("/auth/me", { method: "PATCH", body: form }));
      setSaved(true);
    } catch (e) {
      setError(errorText(e));
    }
  };
  const makeMain = async (id: number) => {
    setError("");
    try {
      await api(`/addresses/${id}`, { method: "PATCH", body: { is_main: true } });
      setAddresses((list) => list.map((a) => ({ ...a, is_main: a.id === id })));
    } catch (e) {
      setError(errorText(e));
    }
  };
  const removeAddress = async (address: Address) => {
    if (!(await confirm({ title: `"${address.name}" manzilini oʻchirasizmi?`, text: address.address, action: "Oʻchirish" }))) return;
    setError("");
    try {
      await api(`/addresses/${address.id}`, { method: "DELETE" });
      setAddresses((list) => list.filter((a) => a.id !== address.id));
      // Asosiysi oʻchirilsa, oʻrniga qaysi biri asosiy boʻlishini server tanlaydi.
      if (address.is_main) setAddresses(await api<Address[]>("/addresses"));
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">
      <section className="space-y-4">
        <h2 className="text-xl font-bold sm:text-2xl">Maʼlumotlar</h2>
        <form onSubmit={save} className={`${cardStyles} space-y-4 p-5`}>
          <p className="flex justify-between gap-4 border-b border-line pb-4 text-sm"><span className="text-ink-soft">Telefon</span><span className="font-semibold">{user?.phone_number}</span></p>
          <Field label="Ism">
            <input className={inputStyles} value={form.first_name} onChange={(e) => { setForm({ ...form, first_name: e.target.value }); setSaved(false); }} required maxLength={60} />
          </Field>
          <Field label="Familiya">
            <input className={inputStyles} value={form.last_name} onChange={(e) => { setForm({ ...form, last_name: e.target.value }); setSaved(false); }} maxLength={60} />
          </Field>
          <div className="flex items-center gap-3">
            <Button type="submit">Saqlash</Button>
            {saved && <span className="text-sm font-semibold text-block-green">Saqlandi</span>}
          </div>
        </form>
        <button className={`${tapArea} font-semibold text-block-red hover:underline`} onClick={async () => { await signOut(); router.replace("/"); }}>Chiqish</button>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold sm:text-2xl">Manzillar</h2>
        {addresses.map((address) => editingId === address.id ? (
          <AddressForm
            key={address.id}
            address={address}
            onSaved={(saved) => { setAddresses((list) => list.map((a) => (a.id === saved.id ? saved : a))); setEditingId(null); }}
            onCancel={() => setEditingId(null)}
          />
        ) : (
          <div key={address.id} className={`${cardStyles} space-y-3 p-5`}>
            <AddressLine address={address} />
            <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
              {address.is_main ? <span className="text-block-green">Asosiy manzil</span> : <button className={`${tapArea} hover:underline`} onClick={() => makeMain(address.id)}>Asosiy qilish</button>}
              <button className={`${tapArea} hover:underline`} onClick={() => { setEditingId(address.id); setAdding(false); }}>Tahrirlash</button>
              <button className={`${tapArea} text-block-red hover:underline`} onClick={() => removeAddress(address)}>Oʻchirish</button>
            </div>
          </div>
        ))}
        {adding ? (
          <AddressForm onSaved={(a) => { setAddresses((list) => [a, ...list]); setAdding(false); }} onCancel={() => setAdding(false)} />
        ) : (
          <Button variant="secondary" onClick={() => setAdding(true)}>Manzil qoʻshish</Button>
        )}
        <ErrorNote>{error}</ErrorNote>
      </section>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl sm:text-4xl">Profil</h1>
      <AccountNav />
      <RequireUser>
        <Profile />
      </RequireUser>
    </div>
  );
}
