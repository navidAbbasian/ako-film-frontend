import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { Header } from "@/components/Header";
import { dir, getDictionary, isLocale, locales } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Ako Film",
  description: "No-archive movie & series streaming, powered by torrents.",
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
    <html lang={locale} dir={dir(locale)}>
      <body className="min-h-screen">
        <AuthProvider>
          <Header locale={locale} dict={dict} />
          <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
