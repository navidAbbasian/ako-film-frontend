"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import type { Locale, Dict } from "@/lib/i18n";

export function AuthForm({
  mode,
  locale,
  dict,
}: {
  mode: "login" | "register";
  locale: Locale;
  dict: Dict;
}) {
  const router = useRouter();
  const { login, register } = useAuth();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isLogin = mode === "login";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(email, displayName, password);
      }
      router.push(`/${locale}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.auth.failed);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm space-y-6 py-10">
      <h1 className="text-2xl font-extrabold">
        {isLogin ? dict.auth.loginTitle : dict.auth.registerTitle}
      </h1>

      <form onSubmit={onSubmit} className="space-y-4">
        {!isLogin && (
          <Field
            label={dict.auth.displayName}
            value={displayName}
            onChange={setDisplayName}
            type="text"
            autoComplete="name"
          />
        )}
        <Field
          label={dict.auth.email}
          value={email}
          onChange={setEmail}
          type="email"
          autoComplete="email"
        />
        <Field
          label={dict.auth.password}
          value={password}
          onChange={setPassword}
          type="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
        />

        {error && <p className="text-sm text-accent-soft">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-accent py-2.5 font-semibold text-white hover:bg-accent-soft disabled:opacity-60"
        >
          {submitting
            ? dict.common.loading
            : isLogin
              ? dict.auth.loginCta
              : dict.auth.registerCta}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        {isLogin ? dict.auth.noAccount : dict.auth.haveAccount}{" "}
        <Link
          href={`/${locale}/${isLogin ? "register" : "login"}`}
          className="text-accent-soft hover:underline"
        >
          {isLogin ? dict.auth.registerCta : dict.auth.loginCta}
        </Link>
      </p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type: string;
  autoComplete?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm text-muted">{label}</span>
      <input
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        required
        className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-sm outline-none focus:border-accent"
      />
    </label>
  );
}
