"use client";
import Link from "next/link";
import { useStore } from "@/state/context";
import { Logo } from "@/components/brand/Logo";
import { MailIcon, MapPinIcon, PhoneIcon, SocialIcon } from "@/components/ui/social-icons";
import { isValidSocialUrl, socialHref, socialPlatform, whatsappHref } from "@/lib/social";

export function Footer() {
  const { data } = useStore();
  const s = data.settings;
  const socials = s.social.filter((x) => x.visible && x.url.trim() && isValidSocialUrl(x.url));
  const whatsapp = whatsappHref(s.whatsapp, `Hello ${s.storeName}, I would like to know more about your products.`);

  return (
    <footer className="mt-24 bg-espresso pb-24 text-cream/90 lg:pb-0">
      <div className="container-x grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div className="space-y-5">
          <Logo tone="light" name={s.storeName} image={s.logoImage} textImage={s.logoTextMode === "image" && s.logoTextImage ? s.logoTextImage : ""} />
          <p className="max-w-xs text-sm text-cream/70">{s.tagline}</p>
          <address className="space-y-2 text-sm not-italic text-cream/70">
            {s.supportPhone && (
              <p><a href={`tel:${s.supportPhone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 hover:text-cream"><PhoneIcon width={16} height={16} /> {s.supportPhone}</a></p>
            )}
            {s.supportEmail && (
              <p><a href={`mailto:${s.supportEmail}`} className="inline-flex items-center gap-2 hover:text-cream"><MailIcon width={16} height={16} /> {s.supportEmail}</a></p>
            )}
            {s.address && <p className="flex items-start gap-2"><MapPinIcon width={16} height={16} className="mt-0.5 shrink-0" /><span>{s.address}</span></p>}
          </address>
          {(whatsapp || socials.length > 0) && (
            <div className="space-y-3 pt-1">
              <h2 className="text-[0.66rem] font-semibold uppercase tracking-[0.18em] !text-beige">Follow {s.storeName}</h2>
              <div className="flex flex-wrap items-center gap-2">
                {whatsapp && (
                  <a
                    href={whatsapp} target="_blank" rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-2 rounded-full bg-[#25d366] px-4 text-xs font-semibold text-[#06352a] transition hover:brightness-110"
                  >
                    <SocialIcon platform="whatsapp" width={16} height={16} /> WhatsApp us
                  </a>
                )}
                {socials.map((x) => (
                  <a
                    key={x.id || x.url}
                    href={socialHref(x.url)} target="_blank" rel="noopener noreferrer"
                    aria-label={x.label} title={x.label}
                    className="grid size-9 place-items-center rounded-full border border-cream/20 text-cream/75 transition hover:border-cream/60 hover:bg-white/10 hover:text-cream"
                  >
                    <SocialIcon platform={socialPlatform(x)} width={17} height={17} />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
        {data.navigation.footer.filter((group) => group.links.some((link) => link.visible)).map((g) => (
          <nav key={g.id} aria-label={g.title}>
            <h2 className="eyebrow !text-beige">{g.title}</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {g.links.filter((l) => l.visible).map((l) => <li key={l.id}><Link href={l.href} className="text-cream/75 hover:text-cream">{l.label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10 py-5 text-xs text-cream/60">
        <div className="container-x flex flex-col items-center justify-between gap-2 sm:flex-row">
          <p>© {new Date().getFullYear()} {s.storeName}. All rights reserved.</p>
          <p>Cash on Delivery. Payment on delivery, nationwide.</p>
        </div>
      </div>
    </footer>
  );
}
