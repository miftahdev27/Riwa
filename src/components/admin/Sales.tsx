"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/state/context";
import type { Coupon, Order, OrderStatus } from "@/lib/types";
import { formatMoney } from "@/lib/money";
import { Img } from "@/components/ui/Img";
import { Modal } from "@/components/ui/Modal";
import { Badge, DataTable, Loading, NumberField, PageHeader, Panel, SelectField, TextArea, TextField, Toggle, uid } from "./ui";

const STATUSES: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const tone = (s: OrderStatus) => (s === "delivered" ? "ok" : s === "cancelled" ? "bad" : s === "pending" ? "warn" : "neutral") as "ok" | "bad" | "warn" | "neutral";
const statusSelectTone: Record<OrderStatus, string> = {
  pending: "border-gold/40 bg-gold/15 text-mocha",
  confirmed: "border-ok/30 bg-ok/10 text-ok",
  processing: "border-gold/40 bg-gold/10 text-mocha",
  shipped: "border-beige bg-sand text-mocha",
  delivered: "border-ok/40 bg-ok/15 text-ok",
  cancelled: "border-sale/40 bg-sale/15 text-sale",
};
const useM = () => { const { data } = useStore(); return (n: number) => formatMoney(n, data.settings.currencySymbol); };

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-store" });
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(body.error || "Could not load this data.");
  return body as T;
}

interface OrderRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
  total: number;
  name: string;
  phone: string;
  email: string;
  zoneId: string;
  zoneLabel: string;
  note: string;
  repeat: { position: number; total: number };
}

interface OrderPage {
  rows: OrderRow[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (page: number) => void }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-taupe">{total.toLocaleString("en-GB")} total · page {page} of {pages}</p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-soft btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button type="button" className="btn btn-soft btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="card p-6 text-sm">
      <p className="text-sale">{message}</p>
      <button type="button" className="btn btn-soft btn-sm mt-3" onClick={retry}>Try again</button>
    </div>
  );
}

/* ------------------------------------ Orders ------------------------------------- */
export function OrdersList() {
  const { data, ready, toast } = useStore();
  const money = useM();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [zone, setZone] = useState("all");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingIds, setSavingIds] = useState<string[]>([]);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: "25" });
        if (status !== "all") params.set("status", status);
        if (zone !== "all") params.set("zone", zone);
        if (q.trim()) params.set("q", q.trim());
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        const result = await getJson<OrderPage>(`/api/admin/orders?${params.toString()}`, controller.signal);
        setRows(result.rows);
        setTotal(result.total);
        setPages(result.pages);
        if (result.pages < page) setPage(result.pages);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setError(err instanceof Error ? err.message : "Could not load orders.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [ready, q, status, zone, from, to, page, refresh]);

  async function changeStatus(order: OrderRow, next: OrderStatus) {
    if (next === order.status) return;
    const previous = order.status;
    setSavingIds((ids) => [...ids, order.id]);
    setRows((current) => current.map((row) => row.id === order.id ? { ...row, status: next } : row));
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const body = await response.json().catch(() => ({})) as { order?: Order; error?: string };
      const updated = body.order;
      if (!response.ok || !updated) throw new Error(body.error || "Could not update the order status.");
      setRows((current) => current.map((row) => row.id === order.id ? { ...row, status: updated.status } : row));
      toast(`${order.orderNumber} marked ${updated.status}`);
      // A filtered list must drop the row when it no longer matches the selected status.
      if (status !== "all" && status !== updated.status) setRefresh((value) => value + 1);
    } catch (err) {
      setRows((current) => current.map((row) => row.id === order.id ? { ...row, status: previous } : row));
      toast(err instanceof Error ? err.message : "Could not update the order status.");
    } finally {
      setSavingIds((ids) => ids.filter((id) => id !== order.id));
    }
  }

  if (!ready) return <Loading />;

  return (
    <>
      <PageHeader title="Orders" subtitle={`${total.toLocaleString("en-GB")} orders`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <label className="sr-only" htmlFor="oq">Search orders</label>
          <input id="oq" className="input" placeholder="Order number, name or phone" value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} />
        </div>
        <select aria-label="Status" className="input" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="all">All statuses</option>
          {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select aria-label="Zone" className="input" value={zone} onChange={(event) => { setZone(event.target.value); setPage(1); }}>
          <option value="all">All zones</option>
          {data.shipping.zones.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <input aria-label="From date" type="date" className="input" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} />
          <input aria-label="To date" type="date" className="input" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} />
        </div>
      </div>
      {error ? <LoadError message={error} retry={() => setRefresh((value) => value + 1)} /> : (
        <>
          <div aria-busy={loading}>
            <DataTable
              head={["Order", "Date", "Customer", "Zone", "Total", "Status"]}
              empty={loading && !rows.length ? "Loading orders…" : rows.length ? undefined : "No orders match."}
            >
              {rows.map((order) => (
                <tr key={order.id}>
                  <td className="px-4 py-3"><Link href={`/admin/orders/${order.id}`} className="font-semibold underline underline-offset-4">{order.orderNumber}</Link></td>
                  <td className="px-4 py-3">{order.createdAt.slice(0, 10)}</td>
                  <td className="px-4 py-3">
                    {order.name}
                    <span className="block text-xs text-taupe">{order.phone}</span>
                    {order.repeat.total > 1 && (
                      <span className="mt-1 block text-xs font-semibold text-sale">
                        {order.repeat.position === 1 ? `First order of ${order.repeat.total}` : `Repeat · order ${order.repeat.position} of ${order.repeat.total}`}
                      </span>
                    )}
                    {order.note && <span className="mt-1 block max-w-[220px] truncate text-xs text-mocha" title={order.note}>Note: {order.note}</span>}
                  </td>
                  <td className="px-4 py-3">{order.zoneLabel}</td>
                  <td className="px-4 py-3">{money(order.total)}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Status for order ${order.orderNumber}`}
                      title="Change order status"
                      className={`h-9 w-[132px] cursor-pointer rounded-full border px-2.5 text-xs font-semibold capitalize transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-wait disabled:opacity-60 ${statusSelectTone[order.status]}`}
                      value={order.status}
                      disabled={savingIds.includes(order.id)}
                      onChange={(event) => { void changeStatus(order, event.target.value as OrderStatus); }}
                    >
                      {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </DataTable>
          </div>
          {loading && rows.length > 0 && <p className="mt-2 text-xs text-taupe" aria-live="polite">Updating…</p>}
          <Pager page={page} pages={pages} total={total} onPage={setPage} />
        </>
      )}
    </>
  );
}

interface OrderDetailResponse {
  order: Order;
  customerOrders: number;
  customerSpend: number;
}

export function OrderDetail({ id }: { id: string }) {
  const { data, toast, ready } = useStore();
  const money = useM();
  const [order, setOrder] = useState<Order | null>(null);
  const [customer, setCustomer] = useState({ orders: 0, spend: 0 });
  const [draft, setDraft] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getJson<OrderDetailResponse>(`/api/admin/orders/${encodeURIComponent(id)}`, controller.signal)
      .then((detail) => {
        setOrder(detail.order);
        setCustomer({ orders: detail.customerOrders, spend: detail.customerSpend });
        setError("");
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== "AbortError") setError(err instanceof Error ? err.message : "Could not load this order.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, refresh]);

  const retry = () => { setLoading(true); setError(""); setRefresh((value) => value + 1); };

  if (!ready || loading) return <Loading />;
  if (error) return <LoadError message={error} retry={retry} />;
  if (!order) return <div className="py-16 text-center"><p>Order not found.</p><Link href="/admin/orders" className="btn btn-primary mt-4">Back to orders</Link></div>;

  const o = draft ?? order;
  const courier = o.courier ?? { provider: "", reference: "", dispatchDate: "", trackingUrl: "" } as Order["courier"];
  const set = (patch: Partial<Order>) => setDraft({ ...o, ...patch });
  const customerCurrency = data.settings.currencySymbol;

  async function save() {
    if (!draft) return;
    setSaving(true);
    setSaveError("");
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(o.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: o.status, notes: o.notes, courier: o.courier }),
      });
      const body = await response.json().catch(() => ({})) as { order?: Order; error?: string };
      if (!response.ok || !body.order) throw new Error(body.error || "Could not update the order.");
      setOrder(body.order);
      setDraft(null);
      toast("Order updated");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not update the order.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title={`Order ${o.orderNumber}`} subtitle={`Placed ${new Date(o.createdAt).toLocaleString("en-GB")}`}
        actions={<><Link href="/admin/orders" className="btn btn-soft">Back</Link><button className="btn btn-primary" disabled={!draft || saving} onClick={save}>{saving ? "Saving…" : "Save changes"}</button></>} />
      {saveError && <p role="alert" className="err mb-4">{saveError}</p>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel title="Items"><ul className="divide-y divide-sand">{o.items.map((item, index) => (
            <li key={index} className="flex gap-3 py-3 text-sm">
              <span className="relative aspect-[4/5] w-12 shrink-0 overflow-hidden rounded-ctl bg-sand"><Img src={item.image} alt="" sizes="48px" /></span>
              <span className="flex-1"><b className="font-medium">{item.title}</b><span className="block text-taupe">{item.variantLabel} · {item.sku}</span></span>
              <span className="text-right">{item.qty} × {money(item.unitPrice)}<b className="block">{money(item.qty * item.unitPrice)}</b></span>
            </li>))}</ul>
            <dl className="mt-3 space-y-1 border-t border-sand pt-3 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(o.subtotal)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between"><dt>Discount {o.couponCode && `(${o.couponCode})`}</dt><dd>−{money(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt>Delivery ({o.customer.zoneLabel})</dt><dd>{money(o.shipping)}</dd></div>
              <div className="flex justify-between border-t border-sand pt-2 text-base font-semibold"><dt>Total (Cash on Delivery)</dt><dd>{money(o.total)}</dd></div>
            </dl>
          </Panel>
          <Panel title="Courier (manual)">
            <p className="mb-3 text-sm text-mocha">Record dispatch details by hand. There is no live courier integration or tracking in this version.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Courier provider" value={courier.provider} onChange={(value) => set({ courier: { ...courier, provider: value as Order["courier"]["provider"] } })} options={[{ value: "", label: "Not assigned" }, ...["Pathao", "Steadfast", "RedX", "Other"].map((value) => ({ value, label: value }))]} />
              <TextField label="Consignment / tracking reference" value={courier.reference} onChange={(value) => set({ courier: { ...courier, reference: value } })} />
              <TextField label="Dispatch date" type="date" value={courier.dispatchDate} onChange={(value) => set({ courier: { ...courier, dispatchDate: value } })} />
              <TextField label="Tracking URL / reference" value={courier.trackingUrl} onChange={(value) => set({ courier: { ...courier, trackingUrl: value } })} />
            </div>
          </Panel>
          <Panel title="Order note">
            {order.notes
              ? <div className="mb-4 rounded-ctl border border-sand bg-sand/50 p-3 text-sm"><p className="mb-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-taupe">Written by the customer at checkout</p><p className="whitespace-pre-wrap text-espresso">{order.notes}</p></div>
              : <p className="mb-4 text-sm text-taupe">The customer did not leave a note at checkout.</p>}
            <TextArea label="Note / internal remarks (saved with the order)" rows={3} value={o.notes} onChange={(value) => set({ notes: value })} />
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Status">
            <SelectField label="Order status" value={o.status} onChange={(value) => set({ status: value as OrderStatus })} options={STATUSES.map((item) => ({ value: item, label: item[0].toUpperCase() + item.slice(1) }))} />
            <p className="hint">Order status is saved to the RIWA database. Customer notifications are not configured.</p>
          </Panel>
          <Panel title="Customer snapshot">
            <dl className="space-y-2 text-sm">
              <div><dt className="font-semibold">Name</dt><dd>{o.customer.name}</dd></div>
              <div><dt className="font-semibold">Mobile</dt><dd>{o.customer.phone}</dd></div>
              <div><dt className="font-semibold">Orders from this number</dt><dd>{customer.orders} · {formatMoney(customer.spend, customerCurrency)} lifetime</dd></div>
              {o.customer.email && <div><dt className="font-semibold">Email</dt><dd>{o.customer.email}</dd></div>}
              <div><dt className="font-semibold">Address</dt><dd className="prose-copy">{o.customer.address}</dd></div>
              <div><dt className="font-semibold">Zone</dt><dd>{o.customer.zoneLabel}</dd></div>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}

/* ----------------------------------- Customers ----------------------------------- */
interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string;
  createdAt: string;
  orders: number;
  spend: number;
}

interface CustomerPage {
  rows: CustomerRow[];
  total: number;
  page: number;
  pages: number;
}

export function Customers() {
  const money = useM();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<CustomerRow | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: "25" });
        if (q.trim()) params.set("q", q.trim());
        const result = await getJson<CustomerPage>(`/api/admin/customers?${params.toString()}`, controller.signal);
        setRows(result.rows);
        setTotal(result.total);
        setPages(result.pages);
        if (result.pages < page) setPage(result.pages);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setError(err instanceof Error ? err.message : "Could not load customers.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [q, page, refresh]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ phone: open.phone, pageSize: "100" });
    getJson<OrderPage>(`/api/admin/orders?${params.toString()}`, controller.signal)
      .then((result) => { setOrders(result.rows); setOrdersError(""); })
      .catch((err: unknown) => {
        if ((err as Error).name !== "AbortError") setOrdersError(err instanceof Error ? err.message : "Could not load this customer's orders.");
      })
      .finally(() => { if (!controller.signal.aborted) setOrdersLoading(false); });
    return () => controller.abort();
  }, [open]);

  const openCustomer = (customer: CustomerRow) => {
    setOpen(customer);
    setOrders([]);
    setOrdersError("");
    setOrdersLoading(true);
  };

  return (
    <>
      <PageHeader title="Customers" subtitle="Customer records are grouped from confirmed checkout orders by phone number." />
      <div className="mb-4">
        <label className="sr-only" htmlFor="cq">Search customers</label>
        <input id="cq" className="input" placeholder="Search name, phone or email" value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} />
      </div>
      {error ? <LoadError message={error} retry={() => setRefresh((value) => value + 1)} /> : (
        <>
          <div aria-busy={loading}>
            <DataTable head={["Customer", "Phone", "Joined", "Orders", "Spend"]} empty={loading && !rows.length ? "Loading customers…" : rows.length ? undefined : "No customers."}>
              {rows.map((customer) => (
                <tr key={customer.id}>
                  <td className="px-4 py-3"><button className="font-semibold underline underline-offset-4" onClick={() => openCustomer(customer)}>{customer.name || customer.phone}</button></td>
                  <td className="px-4 py-3">{customer.phone}</td>
                  <td className="px-4 py-3">{customer.createdAt.slice(0, 10)}</td>
                  <td className="px-4 py-3">{customer.orders}</td>
                  <td className="px-4 py-3">{money(customer.spend)}</td>
                </tr>
              ))}
            </DataTable>
          </div>
          {loading && rows.length > 0 && <p className="mt-2 text-xs text-taupe" aria-live="polite">Updating…</p>}
          <Pager page={page} pages={pages} total={total} onPage={setPage} />
        </>
      )}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name || open?.phone || "Customer"}>
        {open && (
          <div className="space-y-4 text-sm">
            <p>{open.phone}{open.email && ` · ${open.email}`}</p>
            <p>Joined {open.createdAt.slice(0, 10)} · {open.orders} orders · {money(open.spend)}</p>
            {ordersError ? <p role="alert" className="err">{ordersError}</p> : null}
            {ordersLoading ? <p className="text-taupe">Loading orders…</p> : (
              <ul className="divide-y divide-sand">
                {orders.map((order) => (
                  <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <Link className="underline" href={`/admin/orders/${order.id}`}>{order.orderNumber}</Link>
                    <Badge tone={tone(order.status)}>{order.status}</Badge>
                    <span>{money(order.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

/* ------------------------------------- Coupons ------------------------------------ */
export function Coupons() {
  const { data, update, ready } = useStore();
  const [edit, setEdit] = useState<Coupon | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [err, setErr] = useState("");
  if (!ready) return <Loading />;
  const blank = (): Coupon => ({ id: uid("c"), code: "", type: "percent", value: 10, minSpend: 0, maxDiscount: null, startsAt: null, endsAt: null, usageLimit: null, used: 0, productIds: [], categoryIds: [], freeShipping: false, active: true });
  function save() {
    if (!edit) return;
    const code = edit.code.trim().toUpperCase();
    if (!code) return setErr("Code is required.");
    if (data.coupons.some((c) => c.id !== edit.id && c.code === code)) return setErr("This code already exists.");
    if (edit.type === "percent" && (edit.value <= 0 || edit.value > 100)) return setErr("Percentage must be between 1 and 100.");
    if (edit.type === "fixed" && edit.value < 0) return setErr("Value cannot be negative.");
    if (edit.value === 0 && !edit.freeShipping) return setErr("Set a discount value or enable free shipping.");
    const next = { ...edit, code };
    update("coupons", isNew ? [...data.coupons, next] : data.coupons.map((c) => c.id === next.id ? next : c));
    setEdit(null);
  }
  const toggleIn = (arr: string[], v: string) => arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
  return (
    <>
      <PageHeader title="Coupons" actions={<button className="btn btn-primary" onClick={() => { setErr(""); setIsNew(true); setEdit(blank()); }}>New coupon</button>} />
      <DataTable head={["Code", "Discount", "Min spend", "Usage", "Active", "Actions"]} empty={data.coupons.length ? undefined : "No coupons yet."}>
        {data.coupons.map((c) => (
          <tr key={c.id}><td className="px-4 py-3 font-semibold">{c.code}</td>
            <td className="px-4 py-3">{c.type === "percent" ? `${c.value}%` : c.value ? formatMoney(c.value) : "—"}{c.maxDiscount != null && ` (max ${formatMoney(c.maxDiscount)})`}{c.freeShipping && <Badge tone="ok">Free shipping</Badge>}</td>
            <td className="px-4 py-3">{formatMoney(c.minSpend)}</td><td className="px-4 py-3">{c.used}{c.usageLimit != null && ` / ${c.usageLimit}`}</td>
            <td className="px-4 py-3"><input type="checkbox" className="size-4" aria-label={`Active ${c.code}`} checked={c.active} onChange={(e) => update("coupons", data.coupons.map((x) => x.id === c.id ? { ...x, active: e.target.checked } : x))} /></td>
            <td className="px-4 py-3"><div className="flex gap-2"><button className="btn btn-soft btn-sm" onClick={() => { setErr(""); setIsNew(false); setEdit({ ...c }); }}>Edit</button><button className="btn btn-danger btn-sm" onClick={() => confirm(`Delete ${c.code}?`) && update("coupons", data.coupons.filter((x) => x.id !== c.id))}>Delete</button></div></td></tr>))}
      </DataTable>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={isNew ? "New coupon" : "Edit coupon"} wide>
        {edit && <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Code" value={edit.code} onChange={(v) => setEdit({ ...edit, code: v.toUpperCase() })} required />
            <SelectField label="Type" value={edit.type} onChange={(v) => setEdit({ ...edit, type: v as Coupon["type"] })} options={[{ value: "percent", label: "Percentage" }, { value: "fixed", label: "Fixed amount" }]} />
            <NumberField label={edit.type === "percent" ? "Percent off" : "Amount off"} value={edit.value} onChange={(v) => setEdit({ ...edit, value: v ?? 0 })} />
            <NumberField label="Minimum spend" value={edit.minSpend} onChange={(v) => setEdit({ ...edit, minSpend: v ?? 0 })} />
            <NumberField label="Max discount (optional)" value={edit.maxDiscount} onChange={(v) => setEdit({ ...edit, maxDiscount: v })} />
            <NumberField label="Usage limit (optional)" value={edit.usageLimit} onChange={(v) => setEdit({ ...edit, usageLimit: v })} />
            <TextField label="Starts" type="date" value={edit.startsAt?.slice(0, 10) ?? ""} onChange={(v) => setEdit({ ...edit, startsAt: v ? new Date(v + "T00:00:00").toISOString() : null })} />
            <TextField label="Ends" type="date" value={edit.endsAt?.slice(0, 10) ?? ""} onChange={(v) => setEdit({ ...edit, endsAt: v ? new Date(v + "T23:59:59").toISOString() : null })} />
          </div>
          <Toggle label="Free shipping" checked={edit.freeShipping} onChange={(v) => setEdit({ ...edit, freeShipping: v })} />
          <Toggle label="Active" checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} />
          <fieldset><legend className="label">Eligible categories (none selected = all)</legend><div className="flex flex-wrap gap-2">{data.categories.map((c) => <button key={c.id} type="button" aria-pressed={edit.categoryIds.includes(c.id)} className={`chip ${edit.categoryIds.includes(c.id) ? "!border-espresso !bg-espresso text-cream" : ""}`} onClick={() => setEdit({ ...edit, categoryIds: toggleIn(edit.categoryIds, c.id) })}>{c.name}</button>)}</div></fieldset>
          <fieldset><legend className="label">Eligible products (none selected = all)</legend>
            <div className="max-h-44 overflow-y-auto rounded-ctl border border-sand p-2">{data.products.map((p) => <label key={p.id} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={edit.productIds.includes(p.id)} onChange={() => setEdit({ ...edit, productIds: toggleIn(edit.productIds, p.id) })} />{p.title}</label>)}</div></fieldset>
          {err && <p role="alert" className="err">{err}</p>}
          <div className="flex justify-end gap-2"><button className="btn btn-soft" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save coupon</button></div>
        </div>}
      </Modal>
    </>
  );
}

/* ------------------------------------- Reviews ------------------------------------ */
export function Reviews() {
  const { data, update, ready } = useStore();
  const [filter, setFilter] = useState("pending");
  if (!ready) return <Loading />;
  const list = data.reviews.filter((r) => filter === "all" || r.status === filter);
  const set = (id: string, status: "approved" | "rejected" | "pending") => update("reviews", data.reviews.map((r) => r.id === id ? { ...r, status } : r));
  return (
    <>
      <PageHeader title="Reviews" subtitle="Moderate customer reviews. No reviews are pre-seeded. Verified purchase status is assigned automatically from matching order records." />
      <div className="mb-4 max-w-xs"><SelectField label="Show" value={filter} onChange={setFilter} options={[{ value: "pending", label: "Pending" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }, { value: "all", label: "All" }]} /></div>
      {list.length === 0 ? <p className="card p-8 text-center text-sm text-taupe">No reviews here. Reviews submitted from product pages will appear in this queue.</p> : (
        <ul className="space-y-3">{list.map((r) => (
          <li key={r.id} className="card p-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{r.name} · {r.rating}/5 · {data.products.find((p) => p.id === r.productId)?.title ?? "Unknown product"}</p><Badge tone={r.status === "approved" ? "ok" : r.status === "rejected" ? "bad" : "warn"}>{r.status}</Badge></div>
            {r.title && <p className="mt-1 font-medium">{r.title}</p>}<p className="prose-copy mt-1 text-mocha">{r.body}</p><p className="mt-1 text-xs text-taupe">Verified purchase: {r.verifiedPurchase ? "yes" : "no (not verified)"}</p>
            <div className="mt-3 flex gap-2"><button className="btn btn-soft btn-sm" disabled={r.status === "approved"} onClick={() => set(r.id, "approved")}>Approve</button><button className="btn btn-soft btn-sm" disabled={r.status === "rejected"} onClick={() => set(r.id, "rejected")}>Reject</button><button className="btn btn-danger btn-sm" onClick={() => confirm("Delete this review?") && update("reviews", data.reviews.filter((x) => x.id !== r.id))}>Delete</button></div></li>))}</ul>
      )}
    </>
  );
}
