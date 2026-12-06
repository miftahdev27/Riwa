"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/state/context";
import type { AnalyticsResult } from "@/lib/server/admin-store";
import type { Period } from "@/services/analytics";
import { lowStock } from "@/services/analytics";
import { formatMoney } from "@/lib/money";
import { BarChart, DataTable, Loading, PageHeader, Panel, Stat, TextField } from "./ui";

const useM = () => {
  const { data } = useStore();
  return (n: number) => formatMoney(n, data.settings.currencySymbol);
};

async function adminRequest<T>(input: RequestInfo | URL, init: RequestInit = {}): Promise<T> {
  const response = await fetch(input, { cache: "no-store", ...init });
  if (!response.ok) {
    const text = await response.text();
    let error = "Request failed";
    try { const body = JSON.parse(text); error = body.error || error; } catch {}
    throw new Error(error);
  }
  return response.json() as Promise<T>;
}

function ErrorCard({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="card p-6 text-center text-sm">
      <p className="text-sale">{message}</p>
      <button type="button" className="btn btn-soft btn-sm mt-3" onClick={retry}>Try again</button>
    </div>
  );
}

export function Dashboard() {
  const { data } = useStore();
  const money = useM();
  const [period, setPeriod] = useState<Period>("day");
  const [dataState, setDataState] = useState<AnalyticsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    adminRequest<AnalyticsResult>("/api/admin/analytics", { signal: controller.signal })
      .then((result) => { setDataState(result); setError(""); })
      .catch((err: unknown) => {
        if ((err as Error).name !== "AbortError") setError(err instanceof Error ? err.message : "Could not load the dashboard.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh]);

  const retry = () => { setLoading(true); setError(""); setRefresh((value) => value + 1); };

  if (loading) return <Loading />;
  if (error) return <ErrorCard message={error} retry={retry} />;
  if (!dataState) return null;

  const { totals, series, top, categories, growth } = dataState;
  const maxCat = Math.max(1, ...categories.map((category) => category.revenue));
  const low = lowStock(data.products, data.settings.lowStockThreshold).slice(0, 8);

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live order and catalogue performance from the RIWA database." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Revenue" value={money(totals.revenue)} note="Excludes cancelled" />
        <Stat label="Orders" value={totals.orders} note={`${totals.liveOrders} not cancelled`} />
        <Stat label="Average order value" value={money(totals.aov)} />
        <Stat label="Customers" value={totals.customers} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="Sales" className="lg:col-span-2" actions={
          <div role="group" aria-label="Period" className="flex gap-1">
            {(["day", "week", "month"] as Period[]).map((value) => (
              <button key={value} aria-pressed={period === value} onClick={() => setPeriod(value)} className={`btn btn-sm ${period === value ? "btn-primary" : "btn-soft"}`}>
                {value === "day" ? "Daily" : value === "week" ? "Weekly" : "Monthly"}
              </button>
            ))}
          </div>}>
          <BarChart data={series[period].map((point) => ({ label: point.label, value: point.revenue }))} format={money} label={`Revenue per ${period}`} />
        </Panel>
        <Panel title="Order status">
          <ul className="space-y-2 text-sm">
            {Object.entries(totals.byStatus).map(([key, value]) => <li key={key} className="flex justify-between capitalize"><span className="capitalize">{key}</span><span className="font-semibold">{value}</span></li>)}
          </ul>
        </Panel>
        <Panel title="Best-selling products">
          <ol className="space-y-2 text-sm">
            {top.map((product) => <li key={product.productId} className="flex justify-between gap-3"><span className="truncate">{product.title}</span><span className="shrink-0 text-taupe">{product.qty} sold · {money(product.revenue)}</span></li>)}
          </ol>
        </Panel>
        <Panel title="Low stock" actions={<Link className="text-sm underline" href="/admin/variants">Manage</Link>}>
          {low.length ? (
            <ul className="space-y-2 text-sm">
              {low.map((item) => (
                <li key={`${item.product.id}-${item.sku}`} className="flex justify-between gap-3">
                  <span className="truncate">{item.product.title}{item.label ? ` · ${item.label}` : ""}</span>
                  <span className={`shrink-0 font-semibold ${item.stock <= 0 ? "text-sale" : "text-taupe"}`}>{item.stock}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-taupe">All products are above the low-stock threshold.</p>}
        </Panel>
        <Panel title="Category performance">
          <ul className="space-y-3 text-sm">
            {categories.map((category) => (
              <li key={category.name}>
                <div className="flex justify-between"><span className="truncate">{category.name}</span><span className="text-taupe">{money(category.revenue)}</span></div>
                <div className="mt-1 h-2 rounded-full bg-sand"><div className="h-2 rounded-full bg-gold" style={{ width: `${(category.revenue / maxCat) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Customer growth" className="lg:col-span-3">
          <BarChart data={growth.map((point) => ({ label: point.label, value: point.total }))} format={(n) => `${n} customers`} label="Total customers by month" />
        </Panel>
      </div>
    </>
  );
}

export function Reports() {
  const money = useM();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [dataState, setDataState] = useState<AnalyticsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ top: "1000" });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      adminRequest<AnalyticsResult>(`/api/admin/analytics?${params.toString()}`, { signal: controller.signal })
        .then((result) => { setDataState(result); setError(""); })
        .catch((err: unknown) => {
          if ((err as Error).name !== "AbortError") setError(err instanceof Error ? err.message : "Could not load reports.");
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [from, to, refresh]);

  const retry = () => { setLoading(true); setError(""); setRefresh((value) => value + 1); };

  const exportOrders = () => {
    const params = new URLSearchParams({ status: "pending" });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const anchor = document.createElement("a");
    anchor.href = `/api/admin/orders/export?${params.toString()}`;
    anchor.download = `riwa-pending-orders-${from || "all"}-${to || "all"}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  if (loading && !dataState) return <Loading />;
  if (error && !dataState) return <ErrorCard message={error} retry={retry} />;
  if (!dataState) return null;

  const { totals, series, top, categories } = dataState;
  const days = series.day.slice(-14);
  // Export still receives the full top list; the report card stays compact and balanced.
  const topRows = top.slice(0, 20);

  return (
    <>
      <PageHeader title="Reports" subtitle="Filter database orders by date range and export CSV summaries."
        actions={<button className="btn btn-soft btn-sm" onClick={exportOrders}>Export pending orders CSV</button>} />
      <Panel className="mb-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="From" type="date" value={from} onChange={setFrom} />
          <TextField label="To" type="date" value={to} onChange={setTo} />
          <div className="flex items-end"><button className="btn btn-secondary btn-sm" onClick={() => { setFrom(""); setTo(""); }}>Clear range</button></div>
        </div>
      </Panel>
      {error ? <p role="alert" className="err mb-4">{error}</p> : null}
      {loading && dataState ? <p className="mb-2 text-xs text-taupe" aria-live="polite">Updating…</p> : null}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Revenue" value={money(totals.revenue)} />
        <Stat label="Orders" value={totals.orders} />
        <Stat label="AOV" value={money(totals.aov)} />
        <Stat label="Cancelled" value={totals.byStatus.cancelled} />
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Last 14 days">
          <DataTable head={["Day", "Orders", "Revenue"]}>
            {days.map((day) => <tr key={day.label}><td className="px-4 py-2">{day.label}</td><td className="px-4 py-2">{day.orders}</td><td className="px-4 py-2">{money(day.revenue)}</td></tr>)}
          </DataTable>
        </Panel>
        <Panel
          title="Top products"
          actions={top.length > topRows.length ? <span className="text-xs text-taupe">Top {topRows.length} of {top.length}</span> : undefined}
        >
          <DataTable head={["Product", "Units", "Revenue"]} empty={top.length ? undefined : "No orders in range."}>
            {topRows.map((product) => <tr key={product.productId}><td className="px-4 py-2">{product.title}</td><td className="px-4 py-2">{product.qty}</td><td className="px-4 py-2">{money(product.revenue)}</td></tr>)}
          </DataTable>
        </Panel>
        <Panel title="Categories" className="lg:col-span-2">
          <DataTable head={["Category", "Units", "Revenue"]}>
            {categories.map((category) => <tr key={category.name}><td className="px-4 py-2">{category.name}</td><td className="px-4 py-2">{category.units}</td><td className="px-4 py-2">{money(category.revenue)}</td></tr>)}
          </DataTable>
        </Panel>
      </div>
    </>
  );
}
