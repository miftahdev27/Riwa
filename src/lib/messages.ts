// Centralised UI label dictionary (English). Business content (store copy, products, pages)
// lives in seed/store records and is edited in the Admin, never here.
export const t = {
  nav: { search: "Search", account: "Account", wishlist: "Wishlist", cart: "Cart", menu: "Menu", close: "Close", home: "Home" },
  common: {
    addToCart: "Add to cart", quickAdd: "Quick add", buyNow: "Buy now", soldOut: "Sold out", inStock: "In stock", outOfStock: "Out of stock",
    lowStock: (n: number) => `Only ${n} left`, save: "Save", cancel: "Cancel", delete: "Delete", edit: "Edit", add: "Add", remove: "Remove",
    viewAll: "View all", loading: "Loading…", noResults: "No products match your filters.", selectOption: (n: string) => `Select ${n.toLowerCase()}`,
    from: "From", sale: "Sale", continueShopping: "Continue shopping", yes: "Yes", no: "No",
  },
  listing: {
    products: (n: number) => `${n} ${n === 1 ? "product" : "products"}`, filters: "Filters", sort: "Sort by", clearAll: "Clear all",
    showing: (a: number, b: number) => `Showing ${a} of ${b}`, price: "Price", availability: "Availability", inStockOnly: "In stock only", onSaleOnly: "On sale only",
    category: "Category", min: "Min", max: "Max", apply: "Apply", rating: "Rating", showResults: (n: number) => `Show ${n} results`,
    shopByCategory: "Shop by category", filterBy: "Filter by", priceRange: "Price range", allProducts: "All products",
    viewGrid: "Grid view", viewList: "List view",
    sorts: { featured: "Featured", newest: "Newest", "price-asc": "Price: low to high", "price-desc": "Price: high to low", name: "Name A–Z" },
  },
  cart: {
    title: "Your cart", empty: "Your cart is empty.", subtotal: "Subtotal", discount: "Coupon discount", delivery: "Delivery", total: "Total",
    coupon: "Coupon code", applyCoupon: "Apply", checkout: "Proceed to checkout", unavailable: "No longer available", soldOutLine: "Sold out",
    reduced: "Quantity reduced to available stock", deliveryAtCheckout: "Calculated at checkout", added: "Added to cart", viewCart: "View cart",
  },
  checkout: {
    title: "Checkout", name: "Full name", phone: "Mobile number", email: "Email (optional)", address: "Full delivery address", zone: "Delivery zone",
    payment: "Payment", cod: "Cash on Delivery", placeOrder: "Place order", summary: "Order summary", placing: "Placing order…",
    orderNote: "Your order will be recorded securely. Our team will contact you to confirm delivery.",
    notes: "Order note (optional)",
    notesHint: "Delivery instructions, a gift message or anything else our team should know. You can see this note on your order confirmation.",
  },
};
