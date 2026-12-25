"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "./session";
import { Spinner } from "./ui";

export function RequireUser({ children }: { children: React.ReactNode }) {
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  }, [ready, user, router]);
  // Toʻlov sahifasidan "Orqaga" bosilganda brauzer sahifani xotiradan (bfcache) eski holatida tiklaydi:
  // tugma "Yuborilmoqda" boʻlib qotib, buyurtma holati eskirib qolardi.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  if (!ready || !user) return <Spinner />;
  return <>{children}</>;
}
