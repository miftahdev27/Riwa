import { ProductListing } from "@/components/shop/ProductListing";

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ProductListing mode="category" categorySlug={slug} />;
}
