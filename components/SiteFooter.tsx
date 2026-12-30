import Link from "next/link";
import { BRAND } from "@shared/brand";
import { Instagram, Facebook, Youtube } from "lucide-react";
import { PodcastShowLinks } from "@/components/PodcastPlatformLinks";

const LOGO = BRAND.logoWideUrl;

export default function SiteFooter({ hideStaffLink = false }: { hideStaffLink?: boolean }) {
  return (
    <footer style={{ background: "#faf5f5", color: "#3e3e3e", borderTop: "1px solid #e8ddd8" }}>
      <div className="container py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <img
                src={LOGO}
                alt={BRAND.name}
                className="w-12 h-12 rounded-full object-cover"
              />
              <div>
                <p
                  className="font-bold text-lg"
                  style={{ fontFamily: "'Cormorant Garamond', serif", color: "oklch(0.52 0.09 75)" }}
                >
                  {BRAND.name}
                </p>
                <p className="text-xs" style={{ color: "#7a6e6e" }}>
                  Holistic Wellness Coaching
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed mb-3" style={{ color: "#5a5050" }}>
              Helping women 40+ reclaim their body, rewire their mind, and reset their life — with tools that actually work.
            </p>
            <address className="not-italic text-sm leading-relaxed mb-4" style={{ color: "#5a5050" }}>
              <p>{BRAND.locationLine}</p>
              <p>
                <a
                  href={BRAND.phoneHref}
                  className="font-semibold transition-opacity hover:opacity-70"
                  style={{ color: "oklch(0.38 0.10 148)" }}
                >
                  {BRAND.phoneDisplay}
                </a>
              </p>
            </address>
            <div className="flex gap-4">
              <a
                href={BRAND.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-opacity hover:opacity-60"
                style={{ color: "oklch(0.38 0.10 148)" }}
                aria-label="Instagram"
              >
                <Instagram size={20} />
              </a>
              <a
                href={BRAND.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-opacity hover:opacity-60"
                style={{ color: "oklch(0.38 0.10 148)" }}
                aria-label="Facebook"
              >
                <Facebook size={20} />
              </a>
              <a
                href={BRAND.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-opacity hover:opacity-60"
                style={{ color: "oklch(0.38 0.10 148)" }}
                aria-label="YouTube"
              >
                <Youtube size={20} />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <p
              className="text-xs font-bold uppercase tracking-widest mb-4"
              style={{ color: "oklch(0.38 0.10 148)" }}
            >
              Quick Links
            </p>
            <div className="flex flex-col gap-2">
              {[
                { href: "/", label: "Home" },
                { href: "/about", label: "About Mind & Body" },
                { href: "/utah-health-coach", label: "Health Coach in Utah" },
                { href: "/reclaim", label: "6 Habits in 6 Weeks" },
                { href: "/health-wellness-blog", label: "Blog" },
                { href: "/insulin-resistance-after-40", label: "Insulin Resistance After 40" },
                { href: "/life-after-glp-1", label: "Life After GLP-1" },
                { href: "/habit-tracker", label: "Free Habit Tracker" },
                { href: BRAND.appStoreUrl, label: "Get the iPhone app", external: true },
                { href: "/book", label: "Book a Free Call" },
                { href: "/financial-peace", label: "Financial Peace University" },
                { href: "/unicity", label: "Unicity Feel Great System" },
                { href: "/midlife-health-podcast", label: "Podcast" },
              ].map((link) =>
                "external" in link && link.external ? (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm transition-colors hover:opacity-60"
                    style={{ color: "#5a5050" }}
                  >
                    {link.label}
                  </a>
                ) : link.href === "/midlife-health-podcast" ? (
                  <div key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm transition-colors hover:opacity-60"
                      style={{ color: "#5a5050" }}
                    >
                      {link.label}
                    </Link>
                    <div className="mt-1.5" style={{ color: "oklch(0.38 0.10 148)" }}>
                      <PodcastShowLinks size={16} />
                    </div>
                  </div>
                ) : (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="text-sm transition-colors hover:opacity-60"
                    style={{ color: "#5a5050" }}
                  >
                    {link.label}
                  </Link>
                )
              )}
            </div>
          </div>

          {/* Legal */}
          <div>
            <p
              className="text-xs font-bold uppercase tracking-widest mb-4"
              style={{ color: "oklch(0.38 0.10 148)" }}
            >
              Legal
            </p>
            <div className="flex flex-col gap-2">
              {[
                { href: "/terms", label: "Terms and Conditions" },
                { href: "/privacy", label: "Privacy Policy" },
                { href: "/disclaimer", label: "Health Disclaimer" },
                ...(hideStaffLink ? [] : [{ href: "/admin", label: "Admin Login" }]),
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-sm transition-colors hover:opacity-60"
                  style={{ color: "#5a5050" }}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div
          className="pt-6 border-t flex flex-col md:flex-row items-center justify-between gap-3"
          style={{ borderColor: "#e0d5d0" }}
        >
          <p className="text-xs" style={{ color: "#8a7e7e" }}>
            Copyright © {new Date().getFullYear()} {BRAND.name} — All Rights Reserved.
          </p>
          <p className="text-xs text-center" style={{ color: "#9a8e8e" }}>
            Coaching is not a substitute for professional medical or financial advice. We provide tools for mindset and wellness education.
          </p>
        </div>
      </div>
    </footer>
  );
}
