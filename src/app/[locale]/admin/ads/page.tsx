import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { AdminAds } from "@/components/admin/AdminAds";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/ads">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: "پنل تبلیغات", robots: { index: false } };
}

export default async function AdminAdsPage({ params }: PageProps<"/[locale]/admin/ads">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <AdminAds />;
}
