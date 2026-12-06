import Link from "next/link";
import { ChevronRight } from "./icons";

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-taupe">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {it.href ? <Link href={it.href} className="hover:text-espresso hover:underline">{it.label}</Link> : <span aria-current="page" className="text-espresso">{it.label}</span>}
            {i < items.length - 1 && <ChevronRight />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
