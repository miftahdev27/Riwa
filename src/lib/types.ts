// Typed domain contracts for RIWA. Portable by design: string ids, integer money (BDT taka),
// ISO timestamps, join-style references. No DB-specific types.

export type Id = string;
export type Iso = string;

export interface ImageRef { id: Id; url: string; thumb?: string; alt: string }
export interface OptionValue { value: string; swatch?: string }
export interface AttributeDef {
  id: Id; name: string; type: "select" | "color"; filterable: boolean; values: OptionValue[];
}
export interface Category {
  id: Id; slug: string; name: string; description: string; parentId: Id | null; image: string; visible: boolean; sortOrder: number;
  /** Optional icon name from the built-in picker; when empty the storefront uses a slug-based fallback. */
  icon?: string;
}
export interface Variant {
  id: Id; sku: string; options: Record<Id, string>; price: number | null; stock: number; image: string | null; active: boolean;
}
export type ProductStatus = "active" | "draft" | "archived";
export interface Product {
  id: Id; slug: string; title: string; sku: string; categoryId: Id; description: string;
  specs: { label: string; value: string }[]; care: string; tags: string[];
  status: ProductStatus; publishAt: Iso | null; price: number; compareAtPrice: number | null; stock: number;
  images: ImageRef[]; optionGroups: { attributeId: Id; values: string[] }[];
  attributeValues: Record<Id, string>; variants: Variant[]; badge: string | null; featured: boolean;
  createdAt: Iso; seo: { title: string; description: string };
}
export interface CartLine { productId: Id; variantId: Id | null; qty: number }

export interface Coupon {
  id: Id; code: string; type: "percent" | "fixed"; value: number; minSpend: number; maxDiscount: number | null;
  startsAt: Iso | null; endsAt: Iso | null; usageLimit: number | null; used: number;
  productIds: Id[]; categoryIds: Id[]; freeShipping: boolean; active: boolean;
}
export interface ShippingZone { id: Id; label: string; charge: number; freeAbove: number | null; note: string }
export interface ShippingConfig { zones: ShippingZone[]; rules: { zoneId: Id; district: string; area: string; charge: number }[] }
export interface PaymentMethod { id: Id; label: string; description: string; enabled: boolean; available: boolean }

export type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
export interface OrderItem {
  productId: Id; variantId: Id | null; title: string; variantLabel: string; sku: string; unitPrice: number; qty: number; image: string;
}
export interface Courier { provider: "" | "Pathao" | "Steadfast" | "RedX" | "Other"; reference: string; dispatchDate: string; trackingUrl: string }
export interface Order {
  id: Id; orderNumber: string; createdAt: Iso; status: OrderStatus;
  customer: { name: string; phone: string; email: string; address: string; zoneId: Id; zoneLabel: string };
  items: OrderItem[]; subtotal: number; discount: number; shipping: number; total: number; couponCode: string;
  paymentMethod: "cod"; notes: string; courier: Courier; customerId: Id | null;
}
export interface Customer { id: Id; name: string; phone: string; email: string; createdAt: Iso }
export interface Review {
  id: Id; productId: Id; name: string; rating: number; title: string; body: string; createdAt: Iso;
  status: "pending" | "approved" | "rejected"; verifiedPurchase: boolean;
}
export interface MediaItem { id: Id; url: string; alt: string; folder: string; tags: string[] }

export type HomeSectionType = "hero" | "tiles" | "categories" | "collection" | "rail" | "promos" | "services";
export interface HomeItem { title: string; subtitle?: string; text?: string; image?: string; href?: string; ctaLabel?: string }
export interface HomeSection {
  id: Id; type: HomeSectionType; visible: boolean; eyebrow?: string; title?: string; subtitle?: string; image?: string;
  ctaLabel?: string; ctaHref?: string; secondaryLabel?: string; secondaryHref?: string; items?: HomeItem[];
  categoryIds?: Id[]; productIds?: Id[]; source?: "featured" | "newest" | "sale"; limit?: number;
}
export interface NavItem { id: Id; label: string; href: string; visible: boolean; children?: NavItem[] }
export interface FooterGroup { id: Id; title: string; links: NavItem[] }
export interface CmsPage { id: Id; slug: string; title: string; body: string; status: "published" | "draft"; seo: { title: string; description: string } }

export interface StoreSettings {
  storeName: string; tagline: string; logoStyle: "monogram" | "wordmark"; supportEmail: string; supportPhone: string; whatsapp: string; address: string;
  /** Optional uploaded brand mark; replaces the built-in monogram in the header, footer and favicon. */
  logoImage: string;
  /** The lockup beside the mark is either the store-name text or an uploaded wordmark image. */
  logoTextMode: "text" | "image";
  logoTextImage: string;
  social: { id: Id; label: string; url: string; visible: boolean }[];
  currencyCode: string; currencySymbol: string; phonePattern: string; productsPerPage: number; lowStockThreshold: number;
  announcement: { visible: boolean; text: string; href: string; linkLabel: string };
  accountEnabled: boolean;
  marketing: { metaPixelEnabled: boolean; metaPixelId: string };
}

export interface RiwaData {
  settings: StoreSettings; categories: Category[]; attributes: AttributeDef[]; products: Product[];
  shipping: ShippingConfig; payment: PaymentMethod[]; coupons: Coupon[]; homepage: HomeSection[];
  navigation: { header: NavItem[]; footer: FooterGroup[] }; pages: CmsPage[]; media: MediaItem[];
  reviews: Review[]; orders: Order[]; customers: Customer[];
}
