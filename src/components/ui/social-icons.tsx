import type { ReactElement, SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({ width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, ...p });

export const FacebookIcon = (p: P) => (<svg {...base(p)}><path d="M15 4h-2.2A3.8 3.8 0 0 0 9 7.8V11H6v4h3v5h4v-5h3l1-4h-4V8a1 1 0 0 1 1-1h2V4Z" /></svg>);
export const InstagramIcon = (p: P) => (<svg {...base(p)}><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.5" /><circle cx="16.5" cy="7.5" r=".9" fill="currentColor" stroke="none" /></svg>);
export const WhatsappIcon = (p: P) => (<svg {...base(p)}><path d="M20 11.9a8 8 0 0 1-11.9 7L4 20l1.1-3.9A8 8 0 1 1 20 11.9Z" /><path d="M9.3 9.4c.3-.4.7-.4.9 0l.6 1.2c.1.3.1.5-.1.7l-.4.4c.6 1 1.3 1.7 2.3 2.3l.4-.4c.2-.2.4-.2.7-.1l1.2.6c.4.2.4.6 0 .9-.8.6-1.9.7-2.8.3a8.6 8.6 0 0 1-3.6-3.6c-.4-.9-.3-2 .5-2.7" /></svg>);
export const YoutubeIcon = (p: P) => (<svg {...base(p)}><rect x="3" y="6" width="18" height="12" rx="4" /><path d="m11 9.6 4 2.4-4 2.4V9.6Z" /></svg>);
export const TiktokIcon = (p: P) => (<svg {...base(p)}><path d="M14 4v9.4a3.4 3.4 0 1 1-3.4-3.4" /><path d="M14 4c.5 2.3 2.1 3.7 4.4 3.9" /></svg>);
export const XIcon = (p: P) => (<svg {...base(p)}><path d="m4 4 7.4 8.6L4.4 20" /><path d="m19.6 4-7 8.1L20 20" /></svg>);
export const LinkedinIcon = (p: P) => (<svg {...base(p)}><rect x="4" y="4" width="16" height="16" rx="3.5" /><path d="M8 10v6M8 7.6v.2M12 16v-3.2a2 2 0 0 1 4 0V16" /></svg>);
export const PinterestIcon = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="8" /><path d="m9.6 20 2.2-8.2" /><path d="M9.8 13.3c-1.6.5-2.6-.7-2.6-2.2a4.7 4.7 0 1 1 7.6 3.6c-1 .8-2.4.8-3.1 0" /></svg>);
export const TelegramIcon = (p: P) => (<svg {...base(p)}><path d="M20.5 5 3.9 11.4l4.7 1.5 1.6 4.9 2.6-3 3.1 2 4.6-11.8Z" /><path d="m8.6 12.9 7.7-5.4-5.3 6.3" /></svg>);
export const SnapchatIcon = (p: P) => (<svg {...base(p)}><path d="M12 4c2.2 0 3.6 1.6 3.6 3.8v1.9c.6-.2 1.3-.6 1.7-.3.5.3.1 1-.5 1.5-.5.4-.9.6-.9 1.1 0 .7 1 1.9 2.6 2.3.6.2.5.7 0 .9-.7.3-1.2.4-1.4.8-.2.5-.6.4-1.1.3-.6-.2-1.2-.2-1.9.3-.8.5-1.3 1.4-2.1 1.4s-1.3-.9-2.1-1.4c-.7-.5-1.3-.5-1.9-.3-.5.1-.9.2-1.1-.3-.2-.4-.7-.5-1.4-.8-.5-.2-.6-.7 0-.9 1.6-.4 2.6-1.6 2.6-2.3 0-.5-.4-.7-.9-1.1-.6-.5-1-1.2-.5-1.5.4-.3 1.1.1 1.7.3V7.8C8.4 5.6 9.8 4 12 4Z" /></svg>);
export const ThreadsIcon = (p: P) => (<svg {...base(p)}><path d="M15.5 8.4A5.4 5.4 0 0 0 12 7c-3 0-5 2.2-5 5s2 5 5 5c3.6 0 5.4-2.2 5-4.4-.3-1.7-1.7-2.6-3.8-2.6-2.6 0-3.7 1.3-3.7 2.6 0 1.1.8 1.8 1.9 1.8 1.9 0 3.1-1.5 3.1-3.9" /></svg>);
export const DiscordIcon = (p: P) => (<svg {...base(p)}><path d="M7.5 6.5A13 13 0 0 0 4 8.4c-1 2.3-1.5 5-1.3 7.6a13 13 0 0 0 4 2c.4-.5.7-1.1 1-1.7a8.6 8.6 0 0 1-1.5-.7M16.5 6.5A13 13 0 0 1 20 8.4c1 2.3 1.5 5 1.3 7.6a13 13 0 0 1-4 2c-.4-.5-.7-1.1-1-1.7.5-.2 1-.4 1.5-.7" /><path d="M9 15.6c-.9 0-1.4-.8-1.4-1.7S8.1 12 9 12s1.4.8 1.4 1.8-.5 1.8-1.4 1.8Zm6 0c-.9 0-1.4-.8-1.4-1.7S14.1 12 15 12s1.4.8 1.4 1.8-.5 1.8-1.4 1.8Z" /><path d="M9.2 6.2A11 11 0 0 1 12 6c.9 0 1.9.1 2.8.2l.7-1.7c.3 0 1.1.2 1.6.5" /></svg>);
export const GlobeIcon = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="8" /><path d="M4 12h16" /><path d="M12 4a13 13 0 0 1 0 16 13 13 0 0 1 0-16Z" /></svg>);
export const MailIcon = (p: P) => (<svg {...base(p)}><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="m4.5 7.5 7.5 5.6 7.5-5.6" /></svg>);
export const PhoneIcon = (p: P) => (<svg {...base(p)}><path d="M7 4h3l1.4 3.6-1.8 1.4a11 11 0 0 0 5.4 5.4l1.4-1.8L20 14v3a2.5 2.5 0 0 1-2.7 2.5C10.5 19 5 13.5 4.5 6.7A2.5 2.5 0 0 1 7 4Z" /></svg>);
export const MapPinIcon = (p: P) => (<svg {...base(p)}><path d="M12 20s6-5.2 6-9.6A6 6 0 0 0 6 10.4C6 14.8 12 20 12 20Z" /><circle cx="12" cy="10.2" r="2.2" /></svg>);

const ICONS: Record<string, (p: P) => ReactElement> = {
  facebook: FacebookIcon, instagram: InstagramIcon, whatsapp: WhatsappIcon, youtube: YoutubeIcon, tiktok: TiktokIcon,
  x: XIcon, twitter: XIcon, linkedin: LinkedinIcon, pinterest: PinterestIcon, telegram: TelegramIcon,
  snapchat: SnapchatIcon, threads: ThreadsIcon, discord: DiscordIcon, email: MailIcon, mail: MailIcon,
  phone: PhoneIcon, tel: PhoneIcon, website: GlobeIcon,
};

/** The icon for a social platform id, with a globe for anything unknown. */
export function SocialIcon({ platform, ...p }: P & { platform: string }) {
  const Icon = ICONS[platform] ?? GlobeIcon;
  return <Icon {...p} />;
}
