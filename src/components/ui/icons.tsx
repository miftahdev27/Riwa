import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({ width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, ...p });

export const SearchIcon = (p: P) => (<svg {...base(p)}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" /></svg>);
export const HeartIcon = ({ filled, ...p }: P & { filled?: boolean }) => (<svg {...base(p)} fill={filled ? "currentColor" : "none"}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>);
export const BagIcon = (p: P) => (<svg {...base(p)}><path d="M6.6 3.2 3.9 6.6v12.3a2.4 2.4 0 0 0 2.4 2.4h11.4a2.4 2.4 0 0 0 2.4-2.4V6.6l-2.7-3.4H6.6Z" /><path d="M3.9 6.6h16.2" /><path d="M15.6 10.6a3.6 3.6 0 0 1-7.2 0" /></svg>);
export const UserIcon = (p: P) => (<svg {...base(p)}><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.8-3.6 3.5-5.4 7-5.4s6.2 1.8 7 5.4" /></svg>);
export const MenuIcon = (p: P) => (<svg {...base(p)}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const CloseIcon = (p: P) => (<svg {...base(p)}><path d="m6 6 12 12M18 6 6 18" /></svg>);
export const ChevronDown = (p: P) => (<svg {...base({ width: 16, height: 16, ...p })}><path d="m6 9 6 6 6-6" /></svg>);
export const ChevronRight = (p: P) => (<svg {...base({ width: 16, height: 16, ...p })}><path d="m9 6 6 6-6 6" /></svg>);
export const FilterIcon = (p: P) => (<svg {...base(p)}><path d="M4 6h16M7 12h10M10 18h4" /></svg>);
export const PlusIcon = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><path d="M12 5v14M5 12h14" /></svg>);
export const MinusIcon = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><path d="M5 12h14" /></svg>);
export const TrashIcon = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13" /></svg>);
export const CheckIcon = (p: P) => (<svg {...base({ width: 16, height: 16, ...p })}><path d="m5 12 5 5 9-10" /></svg>);
export const ArrowRight = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const StarIcon = ({ filled, ...p }: P & { filled?: boolean }) => (<svg {...base({ width: 16, height: 16, ...p })} fill={filled ? "currentColor" : "none"}><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z" /></svg>);
export const GridIcon = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><rect x="4" y="4" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" /></svg>);
export const ListIcon = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><path d="M4 6h16M4 12h16M4 18h16" /></svg>);
export const ShirtIcon = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><path d="m8 4-4 3 2 3 2-1v10h8V9l2 1 2-3-4-3-2 2h-2L8 4Z" /></svg>);
export const HoodieIcon = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><path d="M8 4 4 7l2 4 1-.6V20h10V10.4l1 .6 2-4-4-3" /><path d="M9 4a3 3 0 0 0 6 0M9 11h6" /></svg>);
export const JacketIcon = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><path d="M9 4 4 7l2 4 1-.5V20h4V4H9Zm6 0 5 3-2 4-1-.5V20h-4V4h2Z" /><path d="M12 4v16" /></svg>);
export const TagIcon = (p: P) => (<svg {...base({ width: 18, height: 18, ...p })}><path d="M4 12V4h8l8 8-8 8-8-8Z" /><circle cx="8" cy="8" r="1.2" /></svg>);
