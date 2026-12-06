"use client";
import Link from "next/link";
import { useStore } from "@/state/context";
import { Img } from "@/components/ui/Img";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";

export function CategoryDirectory() {
  const { data, ready } = useStore();
  const roots = data.categories.filter((category) => category.visible && !category.parentId).sort((a, b) => a.sortOrder - b.sortOrder);
  if (!ready) return <div className="container-x py-20 text-center text-taupe">Loading categories…</div>;
  return (
    <div className="container-x py-5 md:py-9">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Categories" }]} />
      <header className="mb-6 mt-3"><h1 className="text-3xl font-semibold md:text-4xl">Categories</h1><p className="mt-1 text-sm text-taupe">Explore every RIWA collection.</p></header>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
        {roots.map((category) => {
          const children = data.categories.filter((child) => child.visible && child.parentId === category.id);
          return (
            <li key={category.id}>
              <Link href={`/category/${category.slug}`} className="group block">
                <div className="relative aspect-[1.08/1] overflow-hidden rounded-[16px] bg-[#f1f0ed] sm:rounded-[20px]">
                  <Img src={category.image} alt={category.name} sizes="(min-width:1024px) 24vw, 48vw" className="transition duration-500 group-hover:scale-[1.04]" />
                </div>
                <h2 className="mt-3 text-sm font-semibold sm:text-base">{category.name}</h2>
                {children.length > 0 && <p className="mt-0.5 text-xs text-taupe">{children.map((child) => child.name).join(" · ")}</p>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
