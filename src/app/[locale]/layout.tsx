import type { Metadata, Viewport } from "next";
import { Outfit, Vazirmatn } from "next/font/google";
import { notFound } from "next/navigation";
import "../globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { ClientErrorReporter } from "@/components/ClientErrorReporter";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { dir, getDictionary, isLocale, locales } from "@/lib/i18n";

// Self-hosted by next/font: files are downloaded at build time and served
// from our own origin, so users never hit Google at runtime.
const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-vazirmatn",
});
// Latin display face for (original, English) titles and big numbers.
const outfit = Outfit({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-outfit",
});

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const dict = getDictionary(isLocale(locale) ? locale : "fa");
  return {
    title: { default: dict.appName, template: `%s | ${dict.appName}` },
    description: dict.home.welcomeSub,
  };
}

export const viewport: Viewport = {
  themeColor: "#07070b",
  width: "device-width",
  initialScale: 1,
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = getDictionary(locale);

  return (
    <html lang={locale} dir={dir(locale)} className={`${vazirmatn.variable} ${outfit.variable}`}>
      <body className="flex min-h-screen flex-col">
        <AuthProvider>
          <ClientErrorReporter />
          <Header locale={locale} dict={dict} />
          {/* Header is fixed & translucent; this spacer keeps content clear
              of it. Full-bleed heroes pull themselves up under it with
              -mt-16 so the backdrop shows through the glass. */}
          <div className="h-16 shrink-0" aria-hidden />
          <main className="flex-1">{children}</main>
          <Footer locale={locale} dict={dict} />
        </AuthProvider>
      </body>
    </html>
  );
}
