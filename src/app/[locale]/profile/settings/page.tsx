import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { ProfileSettings } from "@/components/profile/ProfileSettings";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/profile/settings">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: getDictionary(locale).profile.settings, robots: { index: false } };
}

export default async function ProfileSettingsPage({
  params,
}: PageProps<"/[locale]/profile/settings">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <ProfileSettings locale={locale} dict={getDictionary(locale)} />;
}
