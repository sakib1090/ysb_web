"use client";
import Link from "next/link";
import { useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { WEBSITE_DEFAULTS } from "@ysb/shared";
import { L, useChrome } from "../cms/l";
import { Wordmark } from "./brand";
import { useT } from "./providers";
import { Button, Input } from "../ui/primitives";
import { actions, demoMode, toast } from "@/lib/store";

const SOCIAL = { facebook: "Facebook", linkedin: "LinkedIn", youtube: "YouTube", instagram: "Instagram", x: "X" } as const;

export function SiteFooter() {
  const t = useT();
  const { settings, footer } = useChrome();
  const cols = footer.filter((i) => !i.parentId).map((c) => ({ c, links: footer.filter((l) => l.parentId === c.id) }));
  const social = (Object.keys(SOCIAL) as (keyof typeof SOCIAL)[]).filter((k) => settings.social[k]);
  const [email, setEmail] = useState("");
  return (
    <footer className="bg-navy text-white">
      <div className="container-page grid gap-12 py-16 lg:grid-cols-[1.3fr_2fr]">
        <div>
          <Wordmark inverted />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/60">{settings.footerTagline === WEBSITE_DEFAULTS.footerTagline ? t("footer.tagline") : settings.footerTagline}</p>
          <div className="mt-6 space-y-2 text-sm text-white/60">
            {settings.address && (
              <p className="flex items-center gap-2">
                <MapPin className="size-4" /> {settings.address}
              </p>
            )}
            {settings.contactEmail && (
              <p className="flex items-center gap-2">
                <Mail className="size-4" /> <a href={`mailto:${settings.contactEmail}`} className="hover:text-white">{settings.contactEmail}</a>
              </p>
            )}
            {settings.contactPhone && (
              <p className="flex items-center gap-2">
                <Phone className="size-4" /> <a href={`tel:${settings.contactPhone.replace(/\s/g, "")}`} className="hover:text-white">{settings.contactPhone}</a>
              </p>
            )}
          </div>
          <form
            className="mt-6 flex max-w-sm gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!/^\S+@\S+\.\S+$/.test(email)) return toast("Enter a valid email", undefined, "error");
              const r = await actions.subscribe(email.trim());
              if (!r.ok) return toast("Couldn't subscribe", r.error, "error");
              setEmail("");
              toast("Subscribed", "You'll receive the monthly digest.");
            }}
          >
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email for the monthly digest" aria-label="Email" className="border-white/15 bg-white/5 text-white placeholder:text-white/40" />
            <Button type="submit" variant="primary">
              Subscribe
            </Button>
          </form>
        </div>
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {cols.map(({ c, links }) => (
            <div key={c.id}>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/40">
                <L en={c.label} bn={c.label_bn} />
              </p>
              <ul className="mt-4 space-y-2.5">
                {links.map((l) => (
                  <li key={l.id}>
                    <Link href={l.href} className="text-sm text-white/75 transition hover:text-white">
                      <L en={l.label} bn={l.label_bn} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-4 py-6 text-xs text-white/50 md:flex-row md:items-center md:justify-between">
          <p>
            {settings.footerNote || `© ${new Date().getFullYear()} ${settings.siteName} — an independent nonprofit initiative.`}
            {demoMode ? " Prototype build: all data shown is fictional demo content." : ""}
          </p>
          {social.length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Social media">
              {social.map((k) => (
                <li key={k}>
                  <a href={settings.social[k]} target="_blank" rel="noopener noreferrer" className="text-white/60 transition hover:text-white">
                    {SOCIAL[k]}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
