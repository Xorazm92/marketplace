"use client";

import { useEffect, useState } from "react";
import { errorText } from "@/lib/client-api";
import type { Product } from "@/lib/types";
import { AccountNav } from "@/components/account-nav";
import { ProductGrid } from "@/components/product-card";
import { RequireUser } from "@/components/require-user";
import { useSession } from "@/components/session";
import { ButtonLink, Empty, ErrorNote, Spinner } from "@/components/ui";

function Favorites() {
  const { favorites, loadFavorites } = useSession();
  const [items, setItems] = useState<Product[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // Roʻyxat va yurakchalar bitta javobdan: alohida soʻralganda sahifa avval "boʻsh" deb miltillardi.
    loadFavorites().then(setItems).catch((e) => setError(errorText(e)));
  }, [loadFavorites]);

  if (!items) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
  // Yurakcha shu sahifada bosilsa, mahsulot roʻyxatdan darhol chiqadi (sessiyadagi holat boʻyicha).
  const visible = items.filter((product) => favorites.has(product.id));
  if (!visible.length) {
    return (
      <Empty title="Sevimlilar hozircha boʻsh">
        <p className="mb-5">Yoqqan mahsulotdagi yurakchani bosing — u shu yerda saqlanadi.</p>
        <ButtonLink href="/catalog">Katalogga oʻtish</ButtonLink>
      </Empty>
    );
  }
  return (
    <>
      <p className="text-sm text-ink-soft">{visible.length} ta mahsulot</p>
      <ProductGrid products={visible} />
    </>
  );
}

export default function FavoritesPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl sm:text-4xl">Sevimlilar</h1>
      <AccountNav />
      <RequireUser>
        <Favorites />
      </RequireUser>
    </div>
  );
}
