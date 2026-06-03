import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { AuthForm } from "@/components/AuthForm";

export default async function LoginPage({ params }: PageProps<"/[locale]/login">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <AuthForm mode="login" locale={locale} dict={getDictionary(locale)} />;
}
