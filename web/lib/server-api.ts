import "server-only";
import { hasProducts, type Category, type Page, type PaymentMethod, type Product, type Review, type ReviewStats } from "./types";

const API_URL = process.env.API_URL || "http://localhost:4000";

// Server komponentlar uchun: faqat ochiq (tokensiz) maʼlumot. Katalog 60 soniya keshlanadi.
async function get<T>(path: string, revalidate: number | false = 60): Promise<T | null> {
  // revalidate=false — keshsiz: foydalanuvchi o'z yozganini darhol ko'rishi kerak bo'lgan ma'lumot.
  const res = await fetch(`${API_URL}/api/v1${path}`, revalidate === false ? { cache: "no-store" } : { next: { revalidate } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

export type Showcase = Array<{ category: Category; products: Product[] }>;

export const serverApi = {
  products: (query: string) => get<Page<Product>>(`/products?${query}`).then((r) => r ?? { items: [], total: 0, page: 1, limit: 20, pages: 0 }),
  // Keshsiz: Next faqat 200 javobni saqlaydi. Admin mahsulotni yashirsa, 404 eski yozuvni almashtirmas va sahifa
  // "Savatga" tugmasi bilan muddatsiz ochilaverardi. Sharhlar ham keshsiz, sahifa baribir har safar chiziladi.
  product: (idOrSlug: string) => get<Product>(`/products/${encodeURIComponent(idOrSlug)}`, false),
  reviews: (productId: number) => get<Page<Review>>(`/reviews/product/${productId}?limit=20`, false),
  reviewStats: (productId: number) => get<ReviewStats>(`/reviews/product/${productId}/stats`, false),
  categories: () => get<Category[]>("/category", 300).then((r) => r ?? []),
  // Boʻlimlar vitrinasi: har boʻlimning soʻnggi mahsulotlari (muqova rasmi va bosh sahifadagi javonlar uchun).
  // Umumiy "soʻnggi 48 ta" yetmaydi: oxirgi keltirilgan partiya bitta boʻlimdan boʻlsa, qolganlari rasmsiz qolardi.
  showcase: async (): Promise<Showcase> => {
    const categories = (await serverApi.categories()).filter(hasProducts);
    return Promise.all(categories.map(async (category) => ({
      category,
      products: (await serverApi.products(`category=${encodeURIComponent(category.slug)}&limit=12&sort=newest`)).items,
    })));
  },
  shipping: () => get<{ flat_fee: number; free_from: number }>("/shipping", 300).then((r) => r ?? { flat_fee: 0, free_from: 0 }),
  paymentMethods: () => get<PaymentMethod[]>("/payments/methods", 300).then((r) => r ?? []),
  productSlugs: () => get<string[]>("/products/sitemap", 3600).then((r) => r ?? []),
};
