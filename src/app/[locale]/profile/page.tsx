import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { ProfileView } from "@/components/profile/ProfileView";
import { PROFILE_TABS, type ProfileTab } from "@/components/profile/tabs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/profile">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: getDictionary(locale).profile.title, robots: { index: false } };
}

export default async function ProfilePage({
  params,
  searchParams,
}: PageProps<"/[locale]/profile">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { tab } = await searchParams;
  const active: ProfileTab = PROFILE_TABS.includes(tab as ProfileTab)
    ? (tab as ProfileTab)
    : "watchlist";
  return <ProfileView locale={locale} dict={getDictionary(locale)} tab={active} />;
}
