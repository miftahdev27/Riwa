import type { Metadata } from "next";
import { ProductDetail } from "@/components/shop/ProductDetail";
import { readPublicStoreState } from "@/lib/server/store";
import { isPublished } from "@/lib/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const data = await readPublicStoreState();
    const product = data.products.find((item) => item.slug === slug && isPublished(item));
    if (product) return {
      title: product.seo.title || product.title,
      description: product.seo.description || product.description.slice(0, 160),
      openGraph: { title: product.seo.title || product.title, description: product.seo.description || product.description.slice(0, 160), images: product.images[0]?.url ? [product.images[0].url] : [] },
    };
  } catch (error) {
    console.error("Could not load product metadata:", error);
  }
  return { title: "Product" };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ProductDetail slug={slug} />;
}
