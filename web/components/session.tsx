"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getTokens, KEY, setTokens } from "@/lib/client-api";
import type { CartResponse, Product, User } from "@/lib/types";

type Session = {
  user: User | null;
  ready: boolean;
  cartCount: number;
  favorites: Set<number>;
  // false — mehmon (chaqiruvchi kirish sahifasiga yuboradi).
  toggleFavorite: (productId: number) => Promise<boolean>;
  loadFavorites: () => Promise<Product[]>;
  signIn: (tokens: { access_token: string; refresh_token: string }, user: User) => void;
  signOut: () => Promise<void>;
  reloadCart: () => Promise<void>;
  setUser: (user: User) => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [favorites, setFavorites] = useState<Set<number>>(() => new Set());

  const loadFavorites = useCallback(async () => {
    const list = await api<{ items: Product[]; product_ids: number[] }>("/wishlist");
    setFavorites(new Set(list.product_ids));
    return list.items;
  }, []);

  const reloadCart = useCallback(async () => {
    const cart = await (getTokens("user") ? api<CartResponse>("/cart").catch(() => null) : Promise.resolve(null));
    setCartCount(cart?.total_items ?? 0);
  }, []);

  const load = useCallback(async () => {
    // Holat faqat javobdan keyin yoziladi (tokensiz holatda ham), shuning uchun
    // effekt ichida sinxron setState yo'q.
    const me = await (getTokens("user") ? api<User>("/auth/me").catch(() => null) : Promise.resolve(null));
    setUser(me);
    setReady(true);
    if (me) await Promise.all([reloadCart(), loadFavorites().catch(() => undefined)]);
    else setCartCount(0);
  }, [reloadCart, loadFavorites]);

  useEffect(() => {
    // Holat faqat API javobidan keyin yoziladi (load ichidagi await); lint buni ko'rmaydi.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const onChange = () => {
      if (!getTokens("user")) {
        setUser(null);
        setCartCount(0);
        setFavorites(new Set());
      }
    };
    // Boshqa oynada chiqilgan yoki kirilgan (`storage` faqat boshqa oynalarga keladi; key null — hammasi tozalangan).
    // Kuzatilmasa, bu oyna xaridorni hali kirgan deb biladi va kirish sahifasi uni darhol orqaga qaytaradi.
    // Token yangilanishi (eski qiymat bor) — oʻsha xaridor, qayta yuklash shart emas.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== KEY.user) return;
      if (event.oldValue === null && getTokens("user")) load();
      else onChange();
    };
    window.addEventListener("inbola:user-session", onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("inbola:user-session", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [load]);

  const value: Session = {
    user,
    ready,
    cartCount,
    favorites,
    // Yurakcha darhol yonadi (kutish sezilmasin); server rad etsa — asl holatiga qaytadi.
    toggleFavorite: async (productId) => {
      // `user` emas, token: sahifa endi ochilganda sessiya hali yuklanmagan boʻladi va kirgan xaridor
      // kirish sahifasiga yuborilardi.
      if (!getTokens("user")) return false;
      const adding = !favorites.has(productId);
      const flip = (on: boolean) =>
        setFavorites((current) => {
          const next = new Set(current);
          if (on) next.add(productId);
          else next.delete(productId);
          return next;
        });
      flip(adding);
      try {
        await api(`/wishlist/product/${productId}`, { method: adding ? "POST" : "DELETE" });
        // Shu orada sahifa ochilishida soʻralgan (eski) roʻyxat kelib, belgini oʻchirib qoʻygan boʻlishi mumkin.
        flip(adding);
      } catch {
        flip(!adding);
        // Sessiya eskirgan boʻlsa token oʻchgan — xaridor endi mehmon.
        return Boolean(getTokens("user"));
      }
      return true;
    },
    loadFavorites,
    setUser,
    reloadCart,
    signIn: (tokens, nextUser) => {
      setTokens("user", tokens);
      setUser(nextUser);
      reloadCart();
      loadFavorites().catch(() => undefined);
    },
    signOut: async () => {
      await api("/auth/logout", { method: "POST" }).catch(() => undefined);
      setTokens("user", null);
    },
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession SessionProvider ichida ishlatiladi");
  return session;
}
