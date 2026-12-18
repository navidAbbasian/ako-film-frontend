"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  adminCreateAd,
  adminDeleteAd,
  adminGetSettings,
  adminListAds,
  adminUpdateAd,
  adminUpdateSettings,
  adminUploadAdMedia,
  adMediaUrl,
  getAdminToken,
  setAdminToken,
  type AdminAd,
  type AdminAdInput,
  type AdminAdSettings,
} from "@/lib/ads";

/**
 * Ad management page (/fa/admin/ads):
 * - global settings (pre-roll on/off, banners on/off, interval, auto-hide)
 * - campaign list with stats (impressions, clicks, CTR, skips, completes)
 * - create / edit / delete campaigns
 * Protected by the shared ADMIN_TOKEN (stored in localStorage).
 */
export function AdminAds() {
  const [token, setToken] = useState<string | null>(() => getAdminToken());
  const [authed, setAuthed] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ads, setAds] = useState<AdminAd[]>([]);
  const [settings, setSettings] = useState<AdminAdSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<AdminAdInput> & { id?: string } | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Current media URL in the ad form (typed or uploaded). */
  const [mediaUrl, setMediaUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  const openForm = (initial: Partial<AdminAdInput> & { id?: string }) => {
    setFormErr(null);
    setEditing(initial);
    setMediaUrl((initial.kind === "banner" ? initial.imageUrl : initial.videoUrl) ?? "");
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setFormErr(null);
    try {
      const res = await adminUploadAdMedia(file);
      setMediaUrl(res.url);
    } catch (er) {
      setFormErr(er instanceof Error ? er.message : "خطا در بارگذاری");
    } finally {
      setUploading(false);
    }
  };

  const load = useCallback(async () => {
    setErr(null);
    try {
      const [list, s] = await Promise.all([adminListAds(), adminGetSettings()]);
      setAds(list);
      setSettings(s);
      setAuthed(true);
    } catch (e) {
      setAuthed(false);
      setErr(e instanceof Error ? e.message : "خطا");
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    // deferred so the state updates in load() happen outside the effect body
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [token, load]);

  if (!authed) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 sm:px-8">
        <h1 className="mb-2 text-3xl font-black">پنل تبلیغات</h1>
        <p className="mb-6 text-sm text-white/55">کلید مدیریت (ADMIN_TOKEN) را وارد کنید.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = new FormData(e.currentTarget).get("token");
            const t = String(v ?? "").trim();
            if (!t) return;
            setAdminToken(t);
            setToken(t);
          }}
          className="space-y-3"
        >
          <input
            name="token"
            type="password"
            dir="ltr"
            placeholder="ADMIN_TOKEN"
            className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-accent/70"
          />
          {err && <p className="text-sm text-rose-300">{err}</p>}
          <button className="bg-brand-gradient w-full rounded-xl px-6 py-3 font-extrabold text-black">ورود</button>
        </form>
      </div>
    );
  }

  const saveSettings = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const f = new FormData(e.currentTarget);
      const next = await adminUpdateSettings({
        prerollEnabled: f.get("prerollEnabled") === "on",
        squareBannersEnabled: f.get("squareBannersEnabled") === "on",
        rectangleBannersEnabled: f.get("rectangleBannersEnabled") === "on",
        bannerIntervalMinutes: Math.max(0, Number(f.get("bannerIntervalMinutes")) || 0),
        bannerDurationSeconds: Math.max(0, Number(f.get("bannerDurationSeconds")) || 0),
      });
      setSettings(next);
      setSettingsMsg("ذخیره شد ✓");
      setTimeout(() => setSettingsMsg(null), 2500);
    } catch (er) {
      setSettingsMsg(er instanceof Error ? er.message : "خطا");
    } finally {
      setSavingSettings(false);
    }
  };

  const saveAd = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing) return;
    const f = new FormData(e.currentTarget);
    const kind = (editing.kind ?? "preroll") as "preroll" | "banner";
    const input: AdminAdInput = {
      kind,
      title: String(f.get("title") ?? "").trim(),
      videoUrl: kind === "preroll" ? mediaUrl.trim() || null : null,
      imageUrl: kind === "banner" ? mediaUrl.trim() || null : null,
      linkUrl: String(f.get("linkUrl") ?? "").trim() || null,
      placement: kind === "banner" ? ((f.get("placement") as "square" | "rectangle") ?? "rectangle") : undefined,
      skipAfterSeconds: kind === "preroll" ? Number(f.get("skipAfterSeconds")) || 0 : undefined,
      priority: Number(f.get("priority")) || 0,
      active: f.get("active") === "on",
      startsAt: String(f.get("startsAt") ?? "").trim() ? new Date(String(f.get("startsAt"))).toISOString() : null,
      endsAt: String(f.get("endsAt") ?? "").trim() ? new Date(String(f.get("endsAt"))).toISOString() : null,
    };
    setBusy(true);
    setFormErr(null);
    try {
      if (editing.id) await adminUpdateAd(editing.id, input);
      else await adminCreateAd(input);
      setEditing(null);
      await load();
    } catch (er) {
      setFormErr(er instanceof Error ? er.message : "خطا");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (a: AdminAd) => {
    await adminUpdateAd(a.id, { active: !a.active }).catch(() => undefined);
    await load();
  };
  const remove = async (a: AdminAd) => {
    if (!confirm(`«${a.title}» حذف شود؟`)) return;
    await adminDeleteAd(a.id).catch(() => undefined);
    await load();
  };

  const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}٪` : "—");
  const faNum = (v: number | string) => String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

  return (
    <div dir="rtl" className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">پنل تبلیغات</h1>
          <p className="mt-1 text-sm text-white/55">مدیریت ویدیوی پیش از فیلم، بنرها، تنظیمات نمایش و آمار</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/15 hover:bg-white/15">
            بازخوانی
          </button>
          <button
            onClick={() => {
              setAdminToken(null);
              setAuthed(false);
              setToken(null);
            }}
            className="rounded-full px-4 py-2 text-sm font-semibold text-rose-300 ring-1 ring-white/15 hover:bg-white/[0.07]"
          >
            خروج
          </button>
        </div>
      </div>

      {/* ===== Settings ===== */}
      {settings && (
        <section className="mb-8 rounded-3xl bg-surface/80 p-5 ring-1 ring-white/[0.07] sm:p-7">
          <h2 className="mb-5 text-lg font-extrabold">تنظیمات نمایش</h2>
          <form onSubmit={saveSettings} className="grid gap-5 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/10">
              <span className="text-sm font-semibold">نمایش ویدیوی تبلیغاتی قبل از فیلم</span>
              <input name="prerollEnabled" type="checkbox" defaultChecked={settings.prerollEnabled} className="h-5 w-5 accent-[var(--accent)]" />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/10">
              <span className="text-sm font-semibold">نمایش بنر مربع (گوشه پایین چپ)</span>
              <input name="squareBannersEnabled" type="checkbox" defaultChecked={settings.squareBannersEnabled} className="h-5 w-5 accent-[var(--accent)]" />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/10">
              <span className="text-sm font-semibold">نمایش بنر مستطیل (پایین صفحه)</span>
              <input name="rectangleBannersEnabled" type="checkbox" defaultChecked={settings.rectangleBannersEnabled} className="h-5 w-5 accent-[var(--accent)]" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-white/70">فاصله نمایش بنرها (دقیقه از فیلم)</span>
              <input
                name="bannerIntervalMinutes"
                type="number"
                min={0}
                max={240}
                defaultValue={settings.bannerIntervalMinutes}
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-accent/70"
              />
              <span className="block text-xs text-white/40">۰ = همان اول فیلم (برای تست)؛ مثلاً ۲۰ = هر ۲۰ دقیقه یک بار</span>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-white/70">بسته شدن خودکار بنر بعد از (ثانیه)</span>
              <input
                name="bannerDurationSeconds"
                type="number"
                min={0}
                max={600}
                defaultValue={settings.bannerDurationSeconds}
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-accent/70"
              />
              <span className="block text-xs text-white/40">۰ = تا وقتی کاربر ✕ را نزند می‌ماند</span>
            </label>
            <div className="flex items-center gap-3 sm:col-span-2">
              <button disabled={savingSettings} className="bg-brand-gradient rounded-xl px-6 py-2.5 font-extrabold text-black disabled:opacity-50">
                ذخیره تنظیمات
              </button>
              {settingsMsg && <span className="text-sm text-emerald-300">{settingsMsg}</span>}
            </div>
          </form>
        </section>
      )}

      {/* ===== Campaigns ===== */}
      <section className="rounded-3xl bg-surface/80 p-5 ring-1 ring-white/[0.07] sm:p-7">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">کمپین‌ها</h2>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setFormErr(null);
                openForm({ kind: "preroll", skipAfterSeconds: 10, priority: 10, active: true });
              }}
              className="rounded-full bg-white px-4 py-2 text-sm font-bold text-black hover:bg-white/85"
            >
              + ویدیوی قبل از فیلم
            </button>
            <button
              onClick={() => {
                setFormErr(null);
                openForm({ kind: "banner", placement: "rectangle", priority: 1, active: true });
              }}
              className="rounded-full bg-white px-4 py-2 text-sm font-bold text-black hover:bg-white/85"
            >
              + بنر
            </button>
          </div>
        </div>

        {ads.length === 0 ? (
          <p className="text-sm text-white/50">هنوز تبلیغی نیست.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-white/50">
                  <th className="py-2 text-right font-semibold">وضعیت</th>
                  <th className="py-2 text-right font-semibold">نوع</th>
                  <th className="py-2 text-right font-semibold">عنوان</th>
                  <th className="py-2 text-center font-semibold">اولویت</th>
                  <th className="py-2 text-center font-semibold">نمایش</th>
                  <th className="py-2 text-center font-semibold">کلیک</th>
                  <th className="py-2 text-center font-semibold">نرخ کلیک</th>
                  <th className="py-2 text-center font-semibold">رد کردن</th>
                  <th className="py-2 text-center font-semibold">کامل دید</th>
                  <th className="py-2 text-left font-semibold">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {ads.map((a) => (
                  <tr key={a.id} className="border-b border-white/[0.05] hover:bg-white/[0.03]">
                    <td className="py-3">
                      <button
                        onClick={() => void toggle(a)}
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${a.active ? "bg-emerald-400/15 text-emerald-300" : "bg-white/10 text-white/50"}`}
                      >
                        {a.active ? "فعال" : "غیرفعال"}
                      </button>
                    </td>
                    <td className="py-3">
                      {a.kind === "preroll" ? (
                        <span className="rounded-md bg-[#ffd400]/15 px-2 py-0.5 text-xs font-bold text-[#ffd400]">ویدیو</span>
                      ) : (
                        <span className="rounded-md bg-[#01b4e4]/15 px-2 py-0.5 text-xs font-bold text-[#7fdcf5]">
                          {a.placement === "square" ? "بنر مربع" : "بنر مستطیل"}
                        </span>
                      )}
                    </td>
                    <td className="max-w-[220px] py-3">
                      <p className="truncate font-semibold">{a.title}</p>
                      {a.kind === "preroll" && <p className="text-xs text-white/45">رد کردن بعد از {faNum(a.skipAfterSeconds ?? 0)} ثانیه</p>}
                    </td>
                    <td className="py-3 text-center tabular-nums text-white/70">{faNum(a.priority)}</td>
                    <td className="py-3 text-center tabular-nums">{faNum(a.impressions)}</td>
                    <td className="py-3 text-center tabular-nums">{faNum(a.clicks)}</td>
                    <td className="py-3 text-center tabular-nums text-[#90cea1]">{pct(a.clicks, a.impressions)}</td>
                    <td className="py-3 text-center tabular-nums">{a.kind === "preroll" ? faNum(a.skips) : "—"}</td>
                    <td className="py-3 text-center tabular-nums">{a.kind === "preroll" ? faNum(a.completes) : "—"}</td>
                    <td className="py-3 text-end">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => {
                            openForm({
                              id: a.id,
                              kind: a.kind,
                              title: a.title,
                              videoUrl: a.videoUrl ?? "",
                              imageUrl: a.imageUrl ?? "",
                              linkUrl: a.linkUrl ?? "",
                              placement: a.placement ?? "rectangle",
                              skipAfterSeconds: a.skipAfterSeconds ?? 10,
                              priority: a.priority,
                              active: a.active,
                              startsAt: a.startsAt,
                              endsAt: a.endsAt,
                            });
                          }}
                          className="rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold hover:bg-white/20"
                        >
                          ویرایش
                        </button>
                        <button onClick={() => void remove(a)} className="rounded-lg px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-400/10">
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ===== Edit / create form ===== */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setEditing(null)}>
          <form
            onSubmit={saveAd}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90svh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-[#12121a] p-6 ring-1 ring-white/10"
          >
            <h3 className="text-xl font-extrabold">{editing.id ? "ویرایش تبلیغ" : editing.kind === "preroll" ? "ویدیوی قبل از فیلم" : "بنر تبلیغاتی"}</h3>

            <Field label="عنوان کمپین">
              <input name="title" defaultValue={editing.title ?? ""} required maxLength={120} className={inputCls} />
            </Field>

            {editing.kind === "preroll" ? (
              <>
                <MediaField
                  label="فایل ویدیو (mp4 / webm)"
                  kind="video"
                  url={mediaUrl}
                  onChange={setMediaUrl}
                  uploading={uploading}
                  onUpload={onUpload}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="رد کردن بعد از (ثانیه)">
                    <input name="skipAfterSeconds" type="number" min={0} max={120} defaultValue={editing.skipAfterSeconds ?? 10} className={inputCls} />
                  </Field>
                  <Field label="اولویت">
                    <input name="priority" type="number" defaultValue={editing.priority ?? 0} className={inputCls} />
                  </Field>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="شکل بنر">
                    <select name="placement" defaultValue={editing.placement ?? "rectangle"} className={inputCls}>
                      <option value="rectangle">مستطیل (نوار پایین صفحه)</option>
                      <option value="square">مربع (گوشه پایین چپ)</option>
                    </select>
                  </Field>
                  <Field label="اولویت">
                    <input name="priority" type="number" defaultValue={editing.priority ?? 0} className={inputCls} />
                  </Field>
                </div>
                <MediaField
                  label="تصویر بنر (png / jpg / webp)"
                  kind="image"
                  url={mediaUrl}
                  onChange={setMediaUrl}
                  uploading={uploading}
                  onUpload={onUpload}
                />
              </>
            )}

            <Field label="لینک (اختیاری) — با کلیک روی تبلیغ باز می‌شود">
              <input name="linkUrl" type="url" dir="ltr" defaultValue={editing.linkUrl ?? ""} className={inputCls} />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="شروع (اختیاری)">
                <input name="startsAt" type="datetime-local" defaultValue={toLocalInput(editing.startsAt)} className={inputCls} />
              </Field>
              <Field label="پایان (اختیاری)">
                <input name="endsAt" type="datetime-local" defaultValue={toLocalInput(editing.endsAt)} className={inputCls} />
              </Field>
            </div>

            <label className="flex items-center gap-2 text-sm font-semibold">
              <input name="active" type="checkbox" defaultChecked={editing.active ?? true} className="h-5 w-5 accent-[var(--accent)]" />
              فعال باشد
            </label>

            {formErr && <p className="text-sm text-rose-300">{formErr}</p>}
            <div className="flex gap-3 pt-2">
              <button disabled={busy} className="bg-brand-gradient flex-1 rounded-xl px-6 py-3 font-extrabold text-black disabled:opacity-50">
                {busy ? "…" : "ذخیره"}
              </button>
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl px-6 py-3 font-semibold ring-1 ring-white/20">
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-white outline-none placeholder:text-white/30 focus:border-accent/70";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-white/70">{label}</span>
      {children}
    </label>
  );
}

/** ISO string → value for <input type="datetime-local"> in local time. */
function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Media URL input with an upload button and a small preview for images. */
function MediaField({
  label,
  kind,
  url,
  onChange,
  uploading,
  onUpload,
}: {
  label: string;
  kind: "video" | "image";
  url: string;
  onChange: (v: string) => void;
  uploading: boolean;
  onUpload: (f: File | undefined) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const preview = url && kind === "image" ? adMediaUrl(url) : null;
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-semibold text-white/70">{label}</span>
      <div className="flex gap-2">
        <input
          value={url}
          onChange={(e) => onChange(e.target.value)}
          dir="ltr"
          required
          placeholder="https://…  یا فایل را بارگذاری کنید"
          className={inputCls}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="shrink-0 rounded-xl bg-white/10 px-4 text-sm font-bold text-white ring-1 ring-white/15 hover:bg-white/20 disabled:opacity-50"
        >
          {uploading ? "…" : "⬆ بارگذاری"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={kind === "video" ? "video/mp4,video/webm,.mp4,.webm,.mov" : "image/png,image/jpeg,image/webp,image/gif"}
          className="hidden"
          onChange={(e) => {
            onUpload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- preview of an uploaded/external image
        <img src={preview} alt="" className="mt-2 h-24 rounded-lg object-cover ring-1 ring-white/10" />
      )}
    </div>
  );
}
