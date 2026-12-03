"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Globe, Menu, Moon, Sun, X } from "lucide-react";
import { useUi } from "@/lib/UiContext";
import "../app/public.css";

export function Brand() {
  return (
    <Link className="rd-brand" href="/" aria-label="Rido home">
      <svg
        width="34"
        height="34"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="12" fill="#0d2e23" />
        <path
          d="M18 46V22C18 18.686 20.686 16 24 16H34C40.627 16 46 21.373 46 28C46 33.1 42.8 37.45 38.3 39.2L46 48H36.8L30.2 40H26V46H18ZM26 23V33H33.5C36.538 33 39 30.538 39 27.5C39 24.462 36.538 23 33.5 23H26Z"
          fill="#d9f262"
        />
        <circle cx="46" cy="18" r="4" fill="#d9f262" />
      </svg>
      rido<span>.</span>
    </Link>
  );
}

function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const { t } = useUi();

  useEffect(() => {
    if (!localStorage.getItem("rido.cookies")) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  return (
    <aside className="rd-cookie" aria-label="Cookie notice">
      <p>
        {t(
          "We use essential cookies for sign-in sessions, theme preferences, and maps. Read our ",
          "সাইন-ইন সেশন, থিম এবং ম্যাপের জন্য আমরা প্রয়োজনীয় কুকি ব্যবহার করি। পড়ুন ",
        )}
        <Link href="/legal/privacy">{t("Privacy Policy", "প্রাইভেসি পলিসি")}</Link>.
      </p>
      <button
        type="button"
        className="rd-button"
        onClick={() => {
          localStorage.setItem("rido.cookies", "accepted");
          setVisible(false);
        }}
      >
        {t("Accept", "গ্রহণ করুন")}
      </button>
    </aside>
  );
}

export default function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { theme, lang, toggleTheme, toggleLang, t } = useUi();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menu = menuPath === pathname;
  const [signedIn, setSignedIn] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const links: [string, string][] = [
    [t("Services", "সার্ভিস"), "/services"],
    [t("Pricing", "ভাড়া"), "/pricing"],
    [t("Cities", "শহর"), "/cities"],
    [t("Safety", "নিরাপত্তা"), "/safety"],
    [t("Drive", "ড্রাইভ করুন"), "/drive"],
    [t("Help", "সাহায্য"), "/faq"],
  ];

  useEffect(() => {
    function sync() {
      setSignedIn(Boolean(localStorage.getItem("rido.token")));
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("rido-auth", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("rido-auth", sync);
    };
  }, [pathname]);

  return (
    <>
      <a className="rd-skip" href="#rd-content">
        Skip to content
      </a>
      <header className="rd-header">
        <div className="rd-nav-wrap">
          <Brand />
          <nav
            id="rd-nav"
            aria-label="Main navigation"
            className={menu ? "rd-nav rd-open" : "rd-nav"}
          >
            {links.map(([title, href]) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                onClick={() => setMenuPath(null)}
              >
                {title}
              </Link>
            ))}
          </nav>
          <div className="rd-nav-cta">
            <button
              type="button"
              className="rd-icon-btn"
              onClick={toggleLang}
              aria-label="Switch language"
              title="Switch English / বাংলা"
            >
              <Globe size={15} />
              <span>{lang === "en" ? "বাং" : "EN"}</span>
            </button>
            <button
              type="button"
              className="rd-icon-btn"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            {signedIn ? (
              <Link className="rd-button" href="/dashboard">
                {t("Dashboard", "ড্যাশবোর্ড")}
              </Link>
            ) : (
              <>
                <Link className="rd-login" href="/login">
                  {t("Log in", "লগ ইন")}
                </Link>
                <Link className="rd-button" href="/register">
                  {t("Sign up", "সাইন আপ")}
                </Link>
              </>
            )}
            <button
              type="button"
              className="rd-menu"
              aria-label={menu ? "Close menu" : "Open menu"}
              aria-expanded={menu}
              aria-controls="rd-nav"
              onClick={() => setMenuPath(menu ? null : pathname)}
            >
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      <div id="rd-content">{children}</div>

      <footer className="rd-footer-wrap">
        <div className="rd-footer-inner">
          <div className="rd-footer-grid">
            <div className="rd-footer-col">
              <Brand />
              <p style={{ margin: "6px 0 0", color: "var(--rd-muted)", lineHeight: 1.6, fontSize: "0.92rem" }}>
                {t(
                  "Reliable everyday mobility across Dhaka — upfront BDT fares, nearby GPS matching, and verified drivers.",
                  "ঢাকা জুড়ে নির্ভরযোগ্য যাতায়াত — নির্দিষ্ট BDT ভাড়া, কাছাকাছি GPS ম্যাচিং ও ভেরিফায়েড ড্রাইভার।",
                )}
              </p>
              <form
                className="rd-newsletter"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newsletterEmail.trim()) {
                    setSubscribed(true);
                    setNewsletterEmail("");
                  }
                }}
              >
                <input
                  type="email"
                  required
                  aria-label="Email for Rido updates"
                  placeholder={t("Get city updates…", "আপডেট পেতে ইমেইল…")}
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    setSubscribed(false);
                  }}
                />
                <button type="submit" className="rd-button">
                  {t("Join", "যুক্ত হোন")}
                </button>
              </form>
              {subscribed && (
                <small style={{ color: "var(--rd-emerald)", fontWeight: 600 }}>
                  {t("Subscribed to Rido Dhaka updates.", "আপডেট লিস্টে যুক্ত হয়েছেন।")}
                </small>
              )}
            </div>

            <div className="rd-footer-col">
              <h4>{t("Services", "সার্ভিস")}</h4>
              <Link href="/services">{t("All services", "সব সার্ভিস")}</Link>
              <Link href="/pricing">{t("Fare & pricing", "ভাড়া ও প্রাইসিং")}</Link>
              <Link href="/cities">{t("Cities & zones", "শহর ও এলাকা")}</Link>
              <Link href="/features">{t("Platform features", "প্ল্যাটফর্ম ফিচার")}</Link>
            </div>

            <div className="rd-footer-col">
              <h4>{t("Company", "কোম্পানি")}</h4>
              <Link href="/about">{t("About Rido", "আমাদের সম্পর্কে")}</Link>
              <Link href="/drive">{t("Drive with Rido", "ড্রাইভার পার্টনার")}</Link>
              <Link href="/safety">{t("Safety center", "সেফটি সেন্টার")}</Link>
              <Link href="/contact">{t("Contact & HQ", "যোগাযোগ")}</Link>
            </div>

            <div className="rd-footer-col">
              <h4>{t("Support & Legal", "সাপোর্ট ও নীতিমালা")}</h4>
              <Link href="/faq">{t("Help center", "হেল্প সেন্টার")}</Link>
              <Link href="/legal/terms">{t("Terms of Service", "ব্যবহারের শর্তাবলি")}</Link>
              <Link href="/legal/privacy">{t("Privacy Policy", "প্রাইভেসি পলিসি")}</Link>
              <Link href="/legal/refund">{t("Cancellation & Refund", "বাতিল ও রিফান্ড নীতি")}</Link>
            </div>
          </div>

          <div className="rd-footer-bottom">
            <span>© {new Date().getFullYear()} Rido Mobility Ltd. · Gulshan 1, Dhaka 1212, Bangladesh</span>
            <span>BDT (৳) · Asia/Dhaka</span>
          </div>
        </div>
      </footer>

      <CookieBanner />
    </>
  );
}
