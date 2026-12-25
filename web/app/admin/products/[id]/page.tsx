"use client";

import { notFound, useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { adminApi } from "@/components/admin/admin-session";
import { ProductForm } from "@/components/admin/product-form";
import { ErrorNote, Spinner } from "@/components/ui";
import { errorText, isId } from "@/lib/client-api";
import type { AdminProduct } from "@/lib/types";

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  if (!isId(id)) notFound();
  return <EditProduct id={id} />;
}

function EditProduct({ id }: { id: string }) {
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    adminApi<AdminProduct>(`/admin/products/${id}`).then(setProduct).catch((e) => setError(errorText(e)));
  }, [id]);
  if (!product) return error ? <ErrorNote>{error}</ErrorNote> : <Spinner />;
  return (
    <div className="space-y-4">
      <h1 className="text-3xl sm:text-4xl">{product.title}</h1>
      <ProductForm product={product} onSaved={setProduct} />
    </div>
  );
}
