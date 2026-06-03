import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { AuthForm } from "@/components/AuthForm";

export default async function RegisterPage({
  params,
}: PageProps<"/[locale]/register">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <AuthForm mode="register" locale={locale} dict={getDictionary(locale)} />
  );
}
