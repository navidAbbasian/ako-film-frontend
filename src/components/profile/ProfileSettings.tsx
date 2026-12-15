"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import type { Dict, Locale } from "@/lib/i18n";
import {
  changePassword,
  cropToDataUrl,
  parseAvatar,
  PRESET_COUNT,
  updateProfile,
} from "@/lib/profile";
import { Avatar } from "../Avatar";
import { ProfileSkeleton } from "./ProfileView";
import { useRequireUser } from "./useRequireUser";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // source file; we downscale to 256px
const MAX_AVATAR_CHARS = 270_000; // ≈200 KB once base64-decoded

export function ProfileSettings({ locale, dict }: { locale: Locale; dict: Dict }) {
  const ready = useRequireUser(locale);
  const { user } = useAuth();
  if (!ready || !user) return <ProfileSkeleton />;
  // Keyed so the forms re-initialise if the account changes
  return <SettingsForms key={user.id} locale={locale} dict={dict} />;
}

function SettingsForms({ locale, dict }: { locale: Locale; dict: Dict }) {
  const p = dict.profile;
  const router = useRouter();
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.displayName ?? "");
  // Pending avatar: undefined = unchanged, "" = remove, else new value
  const [avatar, setAvatar] = useState<string | undefined>(undefined);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!user) return null;
  const shownAvatar = avatar === undefined ? user.avatar : avatar || null;
  const nameChanged = name.trim() !== user.displayName;
  const dirty = nameChanged || avatar !== undefined;
  const selectedPreset = (() => {
    const a = parseAvatar(shownAvatar);
    return a.kind === "preset" ? a.n : null;
  })();

  function pick(v: string | null) {
    setStatus(null);
    const next = v ?? "";
    setAvatar(next === (user?.avatar ?? "") ? undefined : next);
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return setStatus({ ok: false, msg: p.imageInvalid });
    if (f.size > MAX_UPLOAD_BYTES) return setStatus({ ok: false, msg: p.imageTooBig });
    setStatus(null);
    setCropSrc(URL.createObjectURL(f));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 50) return setStatus({ ok: false, msg: p.nameInvalid });
    setSaving(true);
    setStatus(null);
    try {
      const updated = await updateProfile({
        ...(nameChanged ? { displayName: trimmed } : {}),
        ...(avatar !== undefined ? { avatar } : {}),
      });
      setUser(updated);
      setAvatar(undefined);
      setName(updated.displayName);
      setStatus({ ok: true, msg: p.saved });
    } catch (err) {
      setStatus({ ok: false, msg: err instanceof Error ? err.message : dict.common.error });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
      <Link
        href={`/${locale}/profile`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-white/55 hover:text-white"
      >
        <span aria-hidden className="ltr:rotate-180">›</span>
        {p.back}
      </Link>
      <h1 className="mb-8 text-3xl font-black tracking-tight sm:text-4xl">{p.settings}</h1>

      <div className="space-y-6">
        {/* ---------- Profile ---------- */}
        <Card title={p.profileSection}>
          <form onSubmit={save} className="space-y-6">
            <div className="flex items-center gap-5">
              <Avatar avatar={shownAvatar} name={name || user.displayName} size={96} className="ring-4 ring-white/10" />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-black transition hover:bg-white/85"
                >
                  {p.upload}
                </button>
                {shownAvatar && (
                  <button
                    type="button"
                    onClick={() => pick(null)}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-rose-300 ring-1 ring-white/15 transition hover:bg-white/[0.07]"
                  >
                    {p.removeAvatar}
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={onFile}
                />
              </div>
            </div>

            <div>
              <p className="mb-3 text-sm font-semibold text-white/70">{p.presets}</p>
              <div className="grid grid-cols-6 gap-2.5 sm:grid-cols-8 sm:gap-3" role="radiogroup" aria-label={p.presets}>
                {Array.from({ length: PRESET_COUNT }, (_, i) => i + 1).map((n) => {
                  const active = selectedPreset === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={`${p.avatar} ${n}`}
                      onClick={() => pick(`preset:${n}`)}
                      className={`aspect-square rounded-full p-0.5 transition ${
                        active ? "bg-brand-gradient scale-105" : "hover:scale-105"
                      }`}
                    >
                      <span className="flex h-full w-full items-center justify-center rounded-full bg-background p-0.5">
                        <Avatar avatar={`preset:${n}`} name="" size={64} className="!h-full !w-full" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <Field label={p.displayName}>
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setStatus(null);
                }}
                maxLength={50}
                autoComplete="nickname"
                className={inputCls}
              />
            </Field>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={!dirty || saving}
                className="bg-brand-gradient rounded-xl px-6 py-3 font-extrabold text-black shadow-lg shadow-accent/20 transition hover:brightness-110 disabled:opacity-40 disabled:shadow-none"
              >
                {saving ? dict.common.loading : p.save}
              </button>
              {status && (
                <p role="status" className={`text-sm ${status.ok ? "text-emerald-400" : "text-rose-300"}`}>
                  {status.msg}
                </p>
              )}
            </div>
          </form>
        </Card>

        {/* ---------- Password ---------- */}
        <PasswordCard dict={dict} />

        {/* ---------- Account ---------- */}
        <Card title={p.accountSection}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-white/55">{p.logoutHint}</p>
            <button
              type="button"
              onClick={() => {
                logout();
                router.push(`/${locale}`);
              }}
              className="rounded-xl px-5 py-2.5 text-sm font-bold text-rose-300 ring-1 ring-rose-400/30 transition hover:bg-rose-500/10"
            >
              {dict.nav.logout}
            </button>
          </div>
        </Card>
      </div>

      {cropSrc && (
        <CropDialog
          src={cropSrc}
          dict={dict}
          onCancel={() => {
            URL.revokeObjectURL(cropSrc);
            setCropSrc(null);
          }}
          onDone={(dataUrl) => {
            URL.revokeObjectURL(cropSrc);
            setCropSrc(null);
            if (dataUrl.length > MAX_AVATAR_CHARS) return setStatus({ ok: false, msg: p.imageTooBig });
            pick(dataUrl);
          }}
        />
      )}
    </div>
  );
}

function PasswordCard({ dict }: { dict: Dict }) {
  const p = dict.profile;
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 8) return setStatus({ ok: false, msg: p.passwordTooShort });
    if (next !== again) return setStatus({ ok: false, msg: p.passwordMismatch });
    setBusy(true);
    setStatus(null);
    try {
      await changePassword(cur, next);
      setCur("");
      setNext("");
      setAgain("");
      setStatus({ ok: true, msg: p.passwordChanged });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setStatus({ ok: false, msg: msg === "WRONG_PASSWORD" ? p.wrongPassword : msg || dict.common.error });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={p.passwordSection}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={p.currentPassword}>
          <input type="password" value={cur} onChange={(e) => setCur(e.target.value)} required autoComplete="current-password" dir="ltr" className={inputCls} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={p.newPassword}>
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" dir="ltr" className={inputCls} />
          </Field>
          <Field label={p.confirmPassword}>
            <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} required autoComplete="new-password" dir="ltr" className={inputCls} />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-white px-6 py-3 font-bold text-black transition hover:bg-white/85 disabled:opacity-50"
          >
            {busy ? dict.common.loading : p.changePassword}
          </button>
          {status && (
            <p role="status" className={`text-sm ${status.ok ? "text-emerald-400" : "text-rose-300"}`}>
              {status.msg}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}

/**
 * Square crop: drag to pan, slider to zoom. Output 256×256 WebP/JPEG.
 * Geometry is kept in LTR pixel space (the stage is dir="ltr").
 */
function CropDialog({
  src,
  dict,
  onCancel,
  onDone,
}: {
  src: string;
  dict: Dict;
  onCancel: () => void;
  onDone: (dataUrl: string) => void;
}) {
  const p = dict.profile;
  const V = 260; // stage size (CSS px)
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const base = nat ? V / Math.min(nat.w, nat.h) : 1;
  const scale = base * zoom;
  const dw = (nat?.w ?? V) * scale;
  const dh = (nat?.h ?? V) * scale;
  const clamp = (o: { x: number; y: number }, w = dw, h = dh) => ({
    x: Math.max(-(w - V) / 2, Math.min((w - V) / 2, o.x)),
    y: Math.max(-(h - V) / 2, Math.min((h - V) / 2, o.y)),
  });
  const pos = clamp(off);

  function done() {
    const img = imgRef.current;
    if (!img || !nat) return;
    const left = V / 2 - dw / 2 + pos.x;
    const top = V / 2 - dh / 2 + pos.y;
    onDone(cropToDataUrl(img, { x: -left / scale, y: -top / scale, size: V / scale }));
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={p.avatar}>
      <div className="w-full max-w-sm rounded-3xl bg-[#14141d] p-6 shadow-2xl ring-1 ring-white/10">
        <p className="mb-4 text-center text-sm text-white/60">{p.cropHint}</p>
        <div
          dir="ltr"
          className="relative mx-auto cursor-grab touch-none overflow-hidden rounded-2xl bg-black active:cursor-grabbing"
          style={{ width: V, height: V }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, ox: pos.x, oy: pos.y };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            setOff(clamp({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y }));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
          <img
            ref={imgRef}
            src={src}
            alt=""
            draggable={false}
            onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            className="absolute max-w-none select-none"
            style={{ width: dw, height: dh, left: V / 2 - dw / 2 + pos.x, top: V / 2 - dh / 2 + pos.y }}
          />
          {/* circular guide */}
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgba(0,0,0,0.55)] ring-2 ring-white/70" />
        </div>
        <label className="mt-5 flex items-center gap-3 text-sm text-white/60">
          {p.zoom}
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-[var(--accent)]"
          />
        </label>
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={onCancel} className="flex-1 rounded-xl py-3 font-semibold text-white/70 ring-1 ring-white/15 hover:bg-white/[0.06]">
            {p.cancel}
          </button>
          <button
            type="button"
            onClick={done}
            disabled={!nat}
            className="bg-brand-gradient flex-1 rounded-xl py-3 font-extrabold text-black disabled:opacity-50"
          >
            {p.usePhoto}
          </button>
        </div>
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-base text-white outline-none transition placeholder:text-white/30 focus:border-accent/70 focus:ring-4 focus:ring-accent/15";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface/80 p-5 ring-1 ring-white/[0.07] sm:p-7">
      <h2 className="mb-5 text-lg font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-white/70">{label}</span>
      {children}
    </label>
  );
}
