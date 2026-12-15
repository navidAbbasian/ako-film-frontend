"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { apiCaptcha } from "@/lib/api";

const MSG = {
  fa: {
    captcha: "کد امنیتی",
    captchaHint: "کد تصویر",
    refresh: "کد جدید",
    CAPTCHA_INVALID: "کد امنیتی اشتباه است. دوباره تلاش کنید.",
    CAPTCHA_REQUIRED: "کد امنیتی را وارد کنید.",
    "Invalid credentials": "ایمیل یا رمز عبور اشتباه است.",
    "Email already registered": "این ایمیل قبلاً ثبت‌نام کرده است.",
    tooMany: "تلاش‌های زیادی انجام شد؛ چند دقیقه بعد دوباره امتحان کنید.",
  },
  en: {
    captcha: "Security code",
    captchaHint: "Code",
    refresh: "New code",
    CAPTCHA_INVALID: "Wrong security code. Try again.",
    CAPTCHA_REQUIRED: "Enter the security code.",
    "Invalid credentials": "Wrong email or password.",
    "Email already registered": "This email is already registered.",
    tooMany: "Too many attempts; try again in a few minutes.",
  },
};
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
  const m = MSG[locale];
  const { login, register } = useAuth();
  const [captcha, setCaptcha] = useState<{ id: string; svg: string } | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const loadCaptcha = useCallback(() => {
    setCaptchaAnswer("");
    apiCaptcha()
      .then(setCaptcha)
      .catch(() => setCaptcha(null));
  }, []);
  useEffect(() => {
    apiCaptcha()
      .then(setCaptcha)
      .catch(() => setCaptcha(null));
  }, []);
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
      const c = captcha ? { captchaId: captcha.id, captchaAnswer } : undefined;
      if (isLogin) {
        await login(email, password, c);
      } else {
        await register(email, displayName, password, c);
      }
      // Only same-site paths are allowed as a return target.
      const next = new URLSearchParams(window.location.search).get("next");
      router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : `/${locale}`);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      const known = m[raw as keyof typeof m];
      setError(
        known ?? (/Too many|429/.test(raw) ? m.tooMany : raw || dict.auth.failed),
      );
      loadCaptcha(); // a captcha is single-use
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative isolate -mt-16 flex min-h-[calc(100svh-4rem)] items-center justify-center overflow-hidden px-4 pt-24 pb-12">
      <div className="bg-brand-gradient absolute top-[10%] left-1/2 -z-10 h-80 w-80 -translate-x-1/2 rounded-full opacity-25 blur-[100px]" aria-hidden />
      <div className="w-full max-w-md">
      <div className="glass overflow-hidden rounded-3xl shadow-2xl shadow-black/50">
        <div className="bg-brand-gradient h-1" aria-hidden />
        <div className="space-y-6 p-6 sm:p-8">
          <div className="space-y-2">
            <h1 className="text-2xl font-black sm:text-3xl">
              {isLogin ? dict.auth.loginTitle : dict.auth.registerTitle}
            </h1>
            <p className="leading-7 text-muted">
              {isLogin ? dict.auth.loginIntro : dict.auth.registerIntro}
            </p>
          </div>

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
              ltr
            />
            <Field
              label={dict.auth.password}
              value={password}
              onChange={setPassword}
              type="password"
              autoComplete={isLogin ? "current-password" : "new-password"}
              ltr
            />

            <div className="space-y-1.5">
              <span className="text-sm font-semibold text-white/80">{m.captcha}</span>
              <div className="flex items-stretch gap-2">
                <input
                  value={captchaAnswer}
                  onChange={(e) => setCaptchaAnswer(e.target.value)}
                  required
                  dir="ltr"
                  inputMode="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={8}
                  placeholder={m.captchaHint}
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-center text-lg font-bold tracking-[0.3em] text-white uppercase outline-none transition placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:normal-case placeholder:text-white/30 focus:border-accent/70 focus:ring-4 focus:ring-accent/15"
                />
                <button
                  type="button"
                  onClick={loadCaptcha}
                  title={m.refresh}
                  aria-label={m.refresh}
                  className="relative h-14 w-40 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10 hover:ring-white/30"
                >
                  {captcha ? (
                    // eslint-disable-next-line @next/next/no-img-element -- inline SVG data URI
                    <img
                      src={`data:image/svg+xml;utf8,${encodeURIComponent(captcha.svg)}`}
                      alt={m.captcha}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xs text-white/50">…</span>
                  )}
                  <span className="absolute bottom-0.5 end-1 text-[10px] text-white/60">↻</span>
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300 ring-1 ring-rose-500/30"
              >
                {error}
              </p>
            )}

            <div className="space-y-4 pt-2 text-center">
              <button
                type="submit"
                disabled={submitting}
                className="bg-brand-gradient w-full rounded-xl px-6 py-3 font-extrabold text-black shadow-lg shadow-accent/25 transition hover:brightness-110 disabled:opacity-60"
              >
                {submitting
                  ? dict.common.loading
                  : isLogin
                    ? dict.auth.loginCta
                    : dict.auth.registerCta}
              </button>
              <p className="text-sm text-muted">
                {isLogin ? dict.auth.noAccount : dict.auth.haveAccount}{" "}
                <Link
                  href={`/${locale}/${isLogin ? "register" : "login"}`}
                  className="font-bold text-white hover:text-accent-soft"
                >
                  {isLogin ? dict.auth.registerCta : dict.auth.loginCta}
                </Link>
              </p>
            </div>
          </form>
        </div>
      </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type,
  autoComplete,
  ltr,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type: string;
  autoComplete?: string;
  /** Emails/passwords are Latin: keep them LTR even in the fa UI */
  ltr?: boolean;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-white/80">{label}</span>
      <input
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        required
        dir={ltr ? "ltr" : undefined}
        className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-base text-white outline-none transition placeholder:text-white/30 focus:border-accent/70 focus:ring-4 focus:ring-accent/15"
      />
    </label>
  );
}
