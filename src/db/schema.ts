// Optional normalized relational schema reference for a future migration from the initial store snapshot.
// Portability rules: string ids, integer money (BDT taka), ISO-8601 text timestamps, text for enums,
// join tables instead of arrays, no JSONB/extension/native-enum dependence. See docs/DATA_MODEL.md.
import { boolean, index, integer, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

export const categories = pgTable("categories", {
  id: text("id").primaryKey(), slug: text("slug").notNull().unique(), name: text("name").notNull(), description: text("description").notNull().default(""),
  parentId: text("parent_id"), image: text("image").notNull().default(""), visible: boolean("visible").notNull().default(true), sortOrder: integer("sort_order").notNull().default(0),
});

export const attributes = pgTable("attributes", {
  id: text("id").primaryKey(), name: text("name").notNull(), type: text("type").notNull().default("select"), filterable: boolean("filterable").notNull().default(true),
});
export const attributeValues = pgTable("attribute_values", {
  id: text("id").primaryKey(), attributeId: text("attribute_id").notNull(), value: text("value").notNull(), swatch: text("swatch"), sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [index("attribute_values_attr_idx").on(t.attributeId)]);

export const products = pgTable("products", {
  id: text("id").primaryKey(), slug: text("slug").notNull().unique(), title: text("title").notNull(), sku: text("sku").notNull().unique(), categoryId: text("category_id").notNull(),
  description: text("description").notNull().default(""), care: text("care").notNull().default(""), status: text("status").notNull().default("draft"), publishAt: text("publish_at"),
  price: integer("price").notNull(), compareAtPrice: integer("compare_at_price"), stock: integer("stock").notNull().default(0), badge: text("badge"), featured: boolean("featured").notNull().default(false),
  seoTitle: text("seo_title").notNull().default(""), seoDescription: text("seo_description").notNull().default(""), createdAt: text("created_at").notNull(),
}, (t) => [index("products_category_idx").on(t.categoryId)]);
export const productImages = pgTable("product_images", {
  id: text("id").primaryKey(), productId: text("product_id").notNull(), url: text("url").notNull(), alt: text("alt").notNull().default(""), sortOrder: integer("sort_order").notNull().default(0),
});
export const productSpecs = pgTable("product_specs", {
  id: text("id").primaryKey(), productId: text("product_id").notNull(), label: text("label").notNull(), value: text("value").notNull(), sortOrder: integer("sort_order").notNull().default(0),
});
export const productTags = pgTable("product_tags", { productId: text("product_id").notNull(), tag: text("tag").notNull() }, (t) => [primaryKey({ columns: [t.productId, t.tag] })]);
/** Which attributes a product uses as options, and which of their values it offers. */
export const productOptionValues = pgTable("product_option_values", {
  productId: text("product_id").notNull(), attributeId: text("attribute_id").notNull(), value: text("value").notNull(),
}, (t) => [primaryKey({ columns: [t.productId, t.attributeId, t.value] })]);
/** Non-variant attribute values used for display and filtering (e.g. Material). */
export const productAttributeValues = pgTable("product_attribute_values", {
  productId: text("product_id").notNull(), attributeId: text("attribute_id").notNull(), value: text("value").notNull(),
}, (t) => [primaryKey({ columns: [t.productId, t.attributeId] })]);

export const variants = pgTable("variants", {
  id: text("id").primaryKey(), productId: text("product_id").notNull(), sku: text("sku").notNull().unique(), price: integer("price"), stock: integer("stock").notNull().default(0),
  image: text("image"), active: boolean("active").notNull().default(true),
}, (t) => [index("variants_product_idx").on(t.productId)]);
export const variantOptions = pgTable("variant_options", {
  variantId: text("variant_id").notNull(), attributeId: text("attribute_id").notNull(), value: text("value").notNull(),
}, (t) => [primaryKey({ columns: [t.variantId, t.attributeId] })]);

export const coupons = pgTable("coupons", {
  id: text("id").primaryKey(), code: text("code").notNull().unique(), type: text("type").notNull(), value: integer("value").notNull().default(0), minSpend: integer("min_spend").notNull().default(0),
  maxDiscount: integer("max_discount"), startsAt: text("starts_at"), endsAt: text("ends_at"), usageLimit: integer("usage_limit"), used: integer("used").notNull().default(0),
  freeShipping: boolean("free_shipping").notNull().default(false), active: boolean("active").notNull().default(true),
});
export const couponProducts = pgTable("coupon_products", { couponId: text("coupon_id").notNull(), productId: text("product_id").notNull() }, (t) => [primaryKey({ columns: [t.couponId, t.productId] })]);
export const couponCategories = pgTable("coupon_categories", { couponId: text("coupon_id").notNull(), categoryId: text("category_id").notNull() }, (t) => [primaryKey({ columns: [t.couponId, t.categoryId] })]);

/** One row per delivery zone now; district/area rules can be added as extra rows/tables later. */
export const shippingZones = pgTable("shipping_zones", {
  id: text("id").primaryKey(), label: text("label").notNull(), charge: integer("charge").notNull(), freeAbove: integer("free_above"), note: text("note").notNull().default(""),
});

export const customers = pgTable("customers", {
  id: text("id").primaryKey(), name: text("name").notNull(), phone: text("phone").notNull(), email: text("email").notNull().default(""), createdAt: text("created_at").notNull(),
});
export const orders = pgTable("orders", {
  id: text("id").primaryKey(), orderNumber: text("order_number").notNull().unique(), createdAt: text("created_at").notNull(), status: text("status").notNull().default("pending"),
  customerId: text("customer_id"), customerName: text("customer_name").notNull(), customerPhone: text("customer_phone").notNull(), customerEmail: text("customer_email").notNull().default(""),
  address: text("address").notNull(), zoneId: text("zone_id").notNull(), zoneLabel: text("zone_label").notNull(),
  subtotal: integer("subtotal").notNull(), discount: integer("discount").notNull().default(0), shipping: integer("shipping").notNull().default(0), total: integer("total").notNull(),
  couponCode: text("coupon_code").notNull().default(""), paymentMethod: text("payment_method").notNull().default("cod"), notes: text("notes").notNull().default(""),
  courierProvider: text("courier_provider").notNull().default(""), courierReference: text("courier_reference").notNull().default(""), courierDispatchDate: text("courier_dispatch_date").notNull().default(""),
  courierTrackingUrl: text("courier_tracking_url").notNull().default(""),
}, (t) => [index("orders_status_idx").on(t.status), index("orders_created_idx").on(t.createdAt)]);
export const orderItems = pgTable("order_items", {
  id: text("id").primaryKey(), orderId: text("order_id").notNull(), productId: text("product_id").notNull(), variantId: text("variant_id"), title: text("title").notNull(),
  variantLabel: text("variant_label").notNull().default(""), sku: text("sku").notNull(), unitPrice: integer("unit_price").notNull(), qty: integer("qty").notNull(), image: text("image").notNull().default(""),
}, (t) => [index("order_items_order_idx").on(t.orderId)]);

export const reviews = pgTable("reviews", {
  id: text("id").primaryKey(), productId: text("product_id").notNull(), name: text("name").notNull(), rating: integer("rating").notNull(), title: text("title").notNull().default(""),
  body: text("body").notNull(), createdAt: text("created_at").notNull(), status: text("status").notNull().default("pending"),
  /** Must only be written by the server after verifying a delivered order for the reviewer. */
  verifiedPurchase: boolean("verified_purchase").notNull().default(false),
});

export const mediaItems = pgTable("media_items", {
  id: text("id").primaryKey(), url: text("url").notNull(), alt: text("alt").notNull().default(""), folder: text("folder").notNull().default(""), sortOrder: integer("sort_order").notNull().default(0),
});
export const cmsPages = pgTable("cms_pages", {
  id: text("id").primaryKey(), slug: text("slug").notNull().unique(), title: text("title").notNull(), body: text("body").notNull().default(""), status: text("status").notNull().default("draft"),
  seoTitle: text("seo_title").notNull().default(""), seoDescription: text("seo_description").notNull().default(""),
});
/** Key/value store settings and the homepage/navigation documents (serialised text) for the first backend version. */
export const siteDocuments = pgTable("site_documents", { key: text("key").primaryKey(), body: text("body").notNull(), updatedAt: text("updated_at").notNull() });
