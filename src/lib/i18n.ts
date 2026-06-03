export const locales = ["en", "fa"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

export function dir(locale: Locale): "ltr" | "rtl" {
  return locale === "fa" ? "rtl" : "ltr";
}

type Dict = {
  appName: string;
  tagline: string;
  nav: {
    home: string;
    search: string;
    login: string;
    register: string;
    logout: string;
  };
  home: { trending: string };
  search: {
    placeholder: string;
    title: string;
    resultsFor: string;
    noResults: string;
    empty: string;
  };
  detail: {
    overview: string;
    cast: string;
    trailer: string;
    rating: string;
    genres: string;
    released: string;
    runtime: string;
    minutes: string;
    play: string;
    playSoon: string;
    back: string;
  };
  auth: {
    loginTitle: string;
    registerTitle: string;
    email: string;
    password: string;
    displayName: string;
    loginCta: string;
    registerCta: string;
    haveAccount: string;
    noAccount: string;
    welcome: string;
    failed: string;
  };
  streams: {
    title: string;
    loading: string;
    none: string;
    seeders: string;
    size: string;
    source: string;
    copyMagnet: string;
    copied: string;
    season: string;
    episode: string;
    pickEpisode: string;
  };
  player: {
    play: string;
    preparing: string;
    peers: string;
    seekNote: string;
    remuxNote: string;
    close: string;
    error: string;
  };
  common: { loading: string };
};

const en: Dict = {
  appName: "Ako Film",
  tagline: "Stream anything. No archive, powered by torrents.",
  nav: {
    home: "Home",
    search: "Search",
    login: "Log in",
    register: "Sign up",
    logout: "Log out",
  },
  home: { trending: "Trending this week" },
  search: {
    placeholder: "Search movies & series…",
    title: "Search",
    resultsFor: "Results for",
    noResults: "Nothing found. Try another title.",
    empty: "Type something to start searching.",
  },
  detail: {
    overview: "Overview",
    cast: "Cast",
    trailer: "Watch trailer",
    rating: "Rating",
    genres: "Genres",
    released: "Released",
    runtime: "Runtime",
    minutes: "min",
    play: "Play",
    playSoon: "Streaming coming in Phase 3 🎬",
    back: "Back",
  },
  auth: {
    loginTitle: "Welcome back",
    registerTitle: "Create your account",
    email: "Email",
    password: "Password",
    displayName: "Display name",
    loginCta: "Log in",
    registerCta: "Sign up",
    haveAccount: "Already have an account?",
    noAccount: "New here?",
    welcome: "Hi",
    failed: "Something went wrong. Check your details and try again.",
  },
  streams: {
    title: "Available streams",
    loading: "Finding streams…",
    none: "No streams found yet. Try another episode or check back later.",
    seeders: "seeders",
    size: "size",
    source: "source",
    copyMagnet: "Copy magnet",
    copied: "Copied!",
    season: "Season",
    episode: "Episode",
    pickEpisode: "Pick a season & episode to find streams.",
  },
  player: {
    play: "Play",
    preparing: "Preparing stream… connecting to peers",
    peers: "peers",
    seekNote: "Seek enabled",
    remuxNote: "Live remux (seek limited)",
    close: "Close",
    error: "Couldn't start playback. Try another stream.",
  },
  common: { loading: "Loading…" },
};

const fa: Dict = {
  appName: "آکو فیلم",
  tagline: "هرچی بخوای استریم کن. بدون آرشیو، بر پایه‌ی تورنت.",
  nav: {
    home: "خانه",
    search: "جستجو",
    login: "ورود",
    register: "ثبت‌نام",
    logout: "خروج",
  },
  home: { trending: "پرطرفدارهای این هفته" },
  search: {
    placeholder: "جستجوی فیلم و سریال…",
    title: "جستجو",
    resultsFor: "نتایج برای",
    noResults: "چیزی پیدا نشد. عنوان دیگری امتحان کن.",
    empty: "برای شروع جستجو چیزی بنویس.",
  },
  detail: {
    overview: "خلاصه",
    cast: "بازیگران",
    trailer: "تماشای تریلر",
    rating: "امتیاز",
    genres: "ژانرها",
    released: "انتشار",
    runtime: "مدت زمان",
    minutes: "دقیقه",
    play: "پخش",
    playSoon: "پخش در فاز ۳ اضافه می‌شود 🎬",
    back: "بازگشت",
  },
  auth: {
    loginTitle: "خوش برگشتی",
    registerTitle: "حساب جدید بساز",
    email: "ایمیل",
    password: "رمز عبور",
    displayName: "نام نمایشی",
    loginCta: "ورود",
    registerCta: "ثبت‌نام",
    haveAccount: "قبلاً حساب داری؟",
    noAccount: "تازه‌واردی؟",
    welcome: "سلام",
    failed: "مشکلی پیش آمد. اطلاعات را بررسی کن و دوباره تلاش کن.",
  },
  streams: {
    title: "استریم‌های موجود",
    loading: "در حال پیدا کردن استریم…",
    none: "فعلاً استریمی پیدا نشد. قسمت دیگری امتحان کن یا بعداً سر بزن.",
    seeders: "سیدر",
    size: "حجم",
    source: "منبع",
    copyMagnet: "کپی مگنت",
    copied: "کپی شد!",
    season: "فصل",
    episode: "قسمت",
    pickEpisode: "برای پیدا کردن استریم، فصل و قسمت را انتخاب کن.",
  },
  player: {
    play: "پخش",
    preparing: "آماده‌سازی استریم… اتصال به peerها",
    peers: "peer",
    seekNote: "seek فعال",
    remuxNote: "remux زنده (seek محدود)",
    close: "بستن",
    error: "پخش شروع نشد. استریم دیگری را امتحان کن.",
  },
  common: { loading: "در حال بارگذاری…" },
};

const dictionaries: Record<Locale, Dict> = { en, fa };

export function getDictionary(locale: Locale): Dict {
  return dictionaries[locale];
}

export type { Dict };
