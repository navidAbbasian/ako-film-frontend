import { parseAvatar, presetAvatar } from "@/lib/profile";

/** Initials from a display name: "Navid Abbasian" → "NA", "نوید" → "ن". */
function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = [...(words[0] ?? "?")][0] ?? "?";
  const second = words.length > 1 ? ([...words[1]][0] ?? "") : "";
  return (first + second).toUpperCase();
}

/**
 * User avatar: built-in preset (emoji on gradient), uploaded image, or
 * initials on the brand gradient. Pure render — usable anywhere.
 */
export function Avatar({
  avatar,
  name,
  size = 36,
  className = "",
}: {
  avatar?: string | null;
  name: string;
  size?: number;
  className?: string;
}) {
  const parsed = parseAvatar(avatar);
  const base = `relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full ${className}`;
  const style = { width: size, height: size };

  if (parsed.kind === "image") {
    return (
      <span className={base} style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element -- data: URL */}
        <img src={parsed.src} alt={name} className="h-full w-full object-cover" />
      </span>
    );
  }
  if (parsed.kind === "preset") {
    const p = presetAvatar(parsed.n);
    return (
      <span
        className={base}
        style={{ ...style, backgroundImage: `linear-gradient(135deg, ${p.from}, ${p.to})` }}
        role="img"
        aria-label={name}
      >
        <span style={{ fontSize: size * 0.5, lineHeight: 1 }} aria-hidden>
          {p.emoji}
        </span>
      </span>
    );
  }
  return (
    <span
      className={`${base} bg-brand-gradient font-black text-black`}
      style={{ ...style, fontSize: size * 0.4 }}
      role="img"
      aria-label={name}
    >
      <span aria-hidden>{initials(name)}</span>
    </span>
  );
}
