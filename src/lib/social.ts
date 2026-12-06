/** Shared metadata and helpers for the store's social and contact links. */

export interface SocialPlatform {
  id: string;
  label: string;
  placeholder: string;
}

export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  { id: "facebook", label: "Facebook", placeholder: "https://facebook.com/yourpage" },
  { id: "instagram", label: "Instagram", placeholder: "https://instagram.com/yourpage" },
  { id: "whatsapp", label: "WhatsApp", placeholder: "https://wa.me/8801712345678" },
  { id: "youtube", label: "YouTube", placeholder: "https://youtube.com/@yourchannel" },
  { id: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@yourhandle" },
  { id: "x", label: "X (Twitter)", placeholder: "https://x.com/yourhandle" },
  { id: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/company/yourbrand" },
  { id: "pinterest", label: "Pinterest", placeholder: "https://pinterest.com/yourbrand" },
  { id: "telegram", label: "Telegram", placeholder: "https://t.me/yourchannel" },
  { id: "snapchat", label: "Snapchat", placeholder: "https://snapchat.com/add/yourhandle" },
  { id: "threads", label: "Threads", placeholder: "https://threads.net/@yourhandle" },
  { id: "discord", label: "Discord", placeholder: "https://discord.gg/yourinvite" },
  { id: "email", label: "Email", placeholder: "mailto:hello@yourstore.com" },
  { id: "phone", label: "Phone", placeholder: "tel:+8801712345678" },
  { id: "website", label: "Website", placeholder: "https://yourstore.com" },
];

/** Domains that identify a platform when an older link has no matching id. */
const HOST_PLATFORMS: [RegExp, string][] = [
  [/wa\.me|api\.whatsapp\.com|whatsapp/i, "whatsapp"],
  [/(^|\.)facebook\.com|(^|\.)fb\.com/i, "facebook"],
  [/(^|\.)instagram\.com/i, "instagram"],
  [/(^|\.)youtube\.com|youtu\.be/i, "youtube"],
  [/tiktok\.com/i, "tiktok"],
  [/(^|\.)x\.com|(^|\.)twitter\.com/i, "x"],
  [/linkedin\.com/i, "linkedin"],
  [/pinterest\./i, "pinterest"],
  [/(^|\.)t\.me|telegram\./i, "telegram"],
  [/snapchat\.com/i, "snapchat"],
  [/threads\.net/i, "threads"],
  [/discord\./i, "discord"],
  [/^mailto:/i, "email"],
  [/^tel:/i, "phone"],
];

const KNOWN = new Set(SOCIAL_PLATFORMS.map((p) => p.id));

/** Platform metadata for a stored link, falling back to a generic website entry. */
export function platformMeta(id?: string): SocialPlatform {
  return SOCIAL_PLATFORMS.find((p) => p.id === id) ?? { id: id || "website", label: id || "Website", placeholder: "https://" };
}

/** Work out which platform a stored link belongs to, so the footer can draw the right icon. */
export function socialPlatform(link: { id?: string; label?: string; url?: string }): string {
  if (link.id && KNOWN.has(link.id)) return link.id;
  const haystack = `${link.url ?? ""} ${link.label ?? ""}`.trim();
  for (const [pattern, platform] of HOST_PLATFORMS) if (pattern.test(haystack)) return platform;
  const byLabel = SOCIAL_PLATFORMS.find((p) => p.label.toLowerCase() === (link.label ?? "").trim().toLowerCase());
  return byLabel?.id ?? "website";
}

/** Adds a scheme to bare domains and keeps mailto:/tel: links untouched. */
export function socialHref(url: string): string {
  const value = url.trim();
  if (!value) return "";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;
  return `https://${value}`;
}

export function isValidSocialUrl(url: string): boolean {
  const value = socialHref(url);
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Builds a click-to-chat link. Local numbers such as 01712345678 are read as
 * Bangladeshi numbers and get the 880 country code, which is why a leading 0 is
 * replaced rather than kept.
 */
export function whatsappHref(number: string, message?: string): string {
  const digits = number.replace(/\D/g, "").replace(/^00/, "");
  if (!digits) return "";
  const international = digits.startsWith("0") ? `880${digits.slice(1)}` : digits;
  const query = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${international}${query}`;
}
