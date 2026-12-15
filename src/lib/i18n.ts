export const locales = ["fa", "en"] as const;
export type Locale = (typeof locales)[number];
/** Persian-first: everything without an explicit locale goes to /fa. */
export const defaultLocale: Locale = "fa";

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
    movies: string;
    tv: string;
    menu: string;
    closeMenu: string;
    language: string;
    account: string;
    openSearch: string;
  };
  home: {
    trending: string;
    welcome: string;
    welcomeSub: string;
    searchCta: string;
    today: string;
    thisWeek: string;
    popular: string;
    movies: string;
    tv: string;
    topRated: string;
    inTheaters: string;
    nowPlaying: string;
    upcoming: string;
    onTheAir: string;
    seeAll: string;
    error: string;
    details: string;
    top10: string;
    newEpisodes: string;
    newEpisode: string;
  };
  browse: {
    popularMovies: string;
    popularTv: string;
    filters: string;
    sortBy: string;
    sort: {
      popularity: string;
      rating: string;
      newest: string;
    };
    genres: string;
    allGenres: string;
    loadMore: string;
    noMore: string;
    empty: string;
  };
  search: {
    placeholder: string;
    title: string;
    resultsFor: string;
    noResults: string;
    empty: string;
    all: string;
    movies: string;
    tv: string;
    results: string;
    seeAll: string;
    noSuggestions: string;
    searching: string;
  };
  profile: {
    title: string;
    settings: string;
    memberSince: string;
    stats: { watchlist: string; likes: string; watched: string };
    tabs: { watchlist: string; likes: string; continue: string; history: string };
    empty: {
      watchlist: string;
      likes: string;
      continue: string;
      history: string;
      cta: string;
    };
    remove: string;
    finished: string;
    left: string;
    seasonShort: string;
    episodeShort: string;
    like: string;
    liked: string;
    loginToLike: string;
    // settings
    back: string;
    profileSection: string;
    displayName: string;
    avatar: string;
    presets: string;
    upload: string;
    removeAvatar: string;
    cropHint: string;
    zoom: string;
    usePhoto: string;
    cancel: string;
    save: string;
    saved: string;
    imageTooBig: string;
    imageInvalid: string;
    nameInvalid: string;
    passwordSection: string;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
    changePassword: string;
    passwordChanged: string;
    wrongPassword: string;
    passwordTooShort: string;
    passwordMismatch: string;
    accountSection: string;
    logoutHint: string;
  };
  lists: {
    /** Header mega-menu column titles */
    menuLists: string;
    menuMovieWorld: string;
    menuTvWorld: string;
    menuGenres: string;
    allGenres: string;
    rank: string;
    /** "{genre}" is replaced with the genre name */
    movieGenreTitle: string;
    tvGenreTitle: string;
    movie: Record<string, { label: string; title: string }>;
    tv: Record<string, { label: string; title: string }>;
    /** Genre names for the menus, keyed by TMDB genre id */
    genreNames: Record<string, string>;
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
    userScore: string;
    topCast: string;
    recommendations: string;
    watch: string;
    watchHint: string;
    noOverview: string;
    originalTitle: string;
    votes: string;
    hours: string;
    crew: Record<string, string>;
  };
  episodes: {
    title: string;
    season: string;
    episode: string;
    episodesCount: string;
    loading: string;
    error: string;
    retry: string;
    none: string;
    selected: string;
    noOverview: string;
  };
  footer: {
    about: string;
    browse: string;
    account: string;
    rights: string;
    disclaimer: string;
  };
  auth: {
    loginTitle: string;
    registerTitle: string;
    loginIntro: string;
    registerIntro: string;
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
  common: {
    loading: string;
    movie: string;
    tv: string;
    notRated: string;
    close: string;
    error: string;
  };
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
    movies: "Movies",
    tv: "TV Shows",
    menu: "Menu",
    closeMenu: "Close menu",
    language: "Language",
    account: "Account",
    openSearch: "Open search",
  },
  home: {
    trending: "Trending",
    welcome: "Welcome.",
    welcomeSub: "Millions of movies and TV shows to discover. Explore now.",
    searchCta: "Search",
    today: "Today",
    thisWeek: "This Week",
    popular: "What's Popular",
    movies: "Movies",
    tv: "TV",
    topRated: "Top Rated",
    inTheaters: "In Theaters",
    nowPlaying: "Now Playing",
    upcoming: "Upcoming",
    onTheAir: "On TV",
    seeAll: "See all",
    error: "Couldn't load this list right now.",
    details: "Details",
    top10: "Top 10 this week",
    newEpisodes: "New episodes",
    newEpisode: "New episode",
  },
  browse: {
    popularMovies: "Popular Movies",
    popularTv: "Popular TV Shows",
    filters: "Filters",
    sortBy: "Sort results by",
    sort: {
      popularity: "Popularity",
      rating: "Rating",
      newest: "Release date",
    },
    genres: "Genres",
    allGenres: "All",
    loadMore: "Load more",
    noMore: "That's everything.",
    empty: "Nothing matches these filters.",
  },
  search: {
    placeholder: "Search for a movie or TV show…",
    title: "Search",
    resultsFor: "Results for",
    noResults: "There are no results that match your search.",
    empty: "Type something to start searching.",
    all: "All",
    movies: "Movies",
    tv: "TV Shows",
    results: "Search Results",
    seeAll: "See all results for",
    noSuggestions: "No results found",
    searching: "Searching…",
  },
  profile: {
    title: "Profile",
    settings: "Settings",
    memberSince: "Member since",
    stats: { watchlist: "Watchlist", likes: "Liked", watched: "Watched" },
    tabs: {
      watchlist: "Watchlist",
      likes: "Liked",
      continue: "Continue watching",
      history: "Watch history",
    },
    empty: {
      watchlist: "Your watchlist is empty. Bookmark titles to watch them later.",
      likes: "You haven't liked anything yet. Tap ♥ on a title you love.",
      continue: "Nothing in progress. Start something new!",
      history: "Your watch history will show up here.",
      cta: "Explore movies",
    },
    remove: "Remove",
    finished: "Watched",
    left: "min left",
    seasonShort: "S",
    episodeShort: "E",
    like: "Like",
    liked: "Liked",
    loginToLike: "Log in to like titles",
    back: "Back to profile",
    profileSection: "Profile",
    displayName: "Display name",
    avatar: "Avatar",
    presets: "Choose an avatar",
    upload: "Upload photo",
    removeAvatar: "Remove avatar",
    cropHint: "Drag to position, use the slider to zoom.",
    zoom: "Zoom",
    usePhoto: "Use this photo",
    cancel: "Cancel",
    save: "Save changes",
    saved: "Saved ✓",
    imageTooBig: "That image is too large.",
    imageInvalid: "Please choose a PNG, JPEG or WebP image.",
    nameInvalid: "Display name must be 2–50 characters.",
    passwordSection: "Change password",
    currentPassword: "Current password",
    newPassword: "New password",
    confirmPassword: "Repeat new password",
    changePassword: "Change password",
    passwordChanged: "Password changed ✓",
    wrongPassword: "Your current password is incorrect.",
    passwordTooShort: "The new password must be at least 8 characters.",
    passwordMismatch: "The new passwords don't match.",
    accountSection: "Account",
    logoutHint: "Sign out of Ako Film on this device.",
  },
  lists: {
    menuLists: "Lists",
    menuMovieWorld: "World cinema",
    menuTvWorld: "World series",
    menuGenres: "Genres",
    allGenres: "All genres",
    rank: "Rank",
    movieGenreTitle: "{genre} Movies",
    tvGenreTitle: "{genre} TV Shows",
    movie: {
      popular: { label: "Popular", title: "Popular Movies" },
      top250: { label: "Top 250 Movies", title: "Top 250 Movies" },
      nowPlaying: { label: "Now Playing", title: "Now Playing in Theaters" },
      upcoming: { label: "Upcoming", title: "Upcoming Movies" },
      animation: { label: "Animation", title: "Animated Movies" },
      hindi: { label: "Indian (Bollywood)", title: "Indian Movies" },
      korean: { label: "Korean", title: "Korean Movies" },
      japanese: { label: "Japanese", title: "Japanese Movies" },
      turkish: { label: "Turkish", title: "Turkish Movies" },
      iranian: { label: "Iranian", title: "Iranian Movies" },
      french: { label: "French", title: "French Movies" },
    },
    tv: {
      popular: { label: "Popular", title: "Popular TV Shows" },
      top250: { label: "Top 250 TV Shows", title: "Top 250 TV Shows" },
      onTheAir: { label: "On the Air", title: "Currently Airing" },
      documentary: { label: "Documentary", title: "Documentary Series" },
      korean: { label: "Korean", title: "Korean Series" },
      turkish: { label: "Turkish", title: "Turkish Series" },
      anime: { label: "Japanese / Anime", title: "Anime" },
      hindi: { label: "Indian", title: "Indian Series" },
      spanish: { label: "Spanish", title: "Spanish-language Series" },
      british: { label: "British", title: "British Series" },
    },
    genreNames: {
      "28": "Action",
      "35": "Comedy",
      "18": "Drama",
      "27": "Horror",
      "878": "Science Fiction",
      "80": "Crime",
      "10749": "Romance",
      "53": "Thriller",
      "10759": "Action & Adventure",
      "10765": "Sci-Fi & Fantasy",
      "9648": "Mystery",
      "10751": "Family",
    },
  },
  detail: {
    overview: "Overview",
    cast: "Cast",
    trailer: "Play Trailer",
    rating: "Rating",
    genres: "Genres",
    released: "Released",
    runtime: "Runtime",
    minutes: "m",
    play: "Play",
    playSoon: "Streaming coming in Phase 3 🎬",
    back: "Back",
    userScore: "User Score",
    topCast: "Top Billed Cast",
    recommendations: "Recommendations",
    watch: "Watch",
    watchHint: "Pick a source below to start streaming.",
    noOverview: "We don't have an overview for this yet.",
    originalTitle: "Original title",
    votes: "votes",
    hours: "h",
    crew: {
      Director: "Director",
      Creator: "Creator",
      Screenplay: "Screenplay",
      Writer: "Writer",
      Novel: "Novel",
      Story: "Story",
    },
  },
  episodes: {
    title: "Episodes",
    season: "Season",
    episode: "Episode",
    episodesCount: "episodes",
    loading: "Loading episodes…",
    error: "Couldn't load episodes.",
    retry: "Retry",
    none: "No episodes listed for this season.",
    selected: "Selected",
    noOverview: "No overview available.",
  },
  footer: {
    about:
      "Ako Film is a browser-only movie and series streaming site. Metadata provided by TMDB.",
    browse: "Browse",
    account: "Account",
    rights: "All rights reserved.",
    disclaimer:
      "This product uses the TMDB API but is not endorsed or certified by TMDB.",
  },
  auth: {
    loginTitle: "Login to your account",
    registerTitle: "Sign up for an account",
    loginIntro:
      "Log in to keep track of what you watch and pick up where you left off.",
    registerIntro:
      "Signing up is free and simple. Fill out the form below to get started.",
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
  common: {
    loading: "Loading…",
    movie: "Movie",
    tv: "TV Show",
    notRated: "NR",
    close: "Close",
    error: "Something went wrong.",
  },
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
    movies: "فیلم‌ها",
    tv: "سریال‌ها",
    menu: "منو",
    closeMenu: "بستن منو",
    language: "زبان",
    account: "حساب کاربری",
    openSearch: "باز کردن جستجو",
  },
  home: {
    trending: "پرطرفدارها",
    welcome: "خوش آمدید.",
    welcomeSub: "میلیون‌ها فیلم و سریال برای کشف کردن. همین حالا شروع کن.",
    searchCta: "جستجو",
    today: "امروز",
    thisWeek: "این هفته",
    popular: "محبوب‌ترین‌ها",
    movies: "فیلم",
    tv: "سریال",
    topRated: "بهترین‌ها",
    inTheaters: "روی پرده",
    nowPlaying: "در حال اکران",
    upcoming: "به‌زودی",
    onTheAir: "در حال پخش",
    seeAll: "مشاهده همه",
    error: "فعلاً بارگذاری این فهرست ممکن نیست.",
    details: "جزئیات",
    top10: "۱۰ عنوان برتر این هفته",
    newEpisodes: "قسمت‌های جدید",
    newEpisode: "قسمت جدید",
  },
  browse: {
    popularMovies: "فیلم‌های محبوب",
    popularTv: "سریال‌های محبوب",
    filters: "فیلترها",
    sortBy: "مرتب‌سازی بر اساس",
    sort: {
      popularity: "محبوبیت",
      rating: "امتیاز",
      newest: "تاریخ انتشار",
    },
    genres: "ژانرها",
    allGenres: "همه",
    loadMore: "نمایش بیشتر",
    noMore: "همه موارد نمایش داده شد.",
    empty: "موردی با این فیلترها پیدا نشد.",
  },
  search: {
    placeholder: "جستجوی فیلم یا سریال…",
    title: "جستجو",
    resultsFor: "نتایج برای",
    noResults: "نتیجه‌ای مطابق جستجوی شما پیدا نشد.",
    empty: "برای شروع جستجو چیزی بنویس.",
    all: "همه",
    movies: "فیلم‌ها",
    tv: "سریال‌ها",
    results: "نتایج جستجو",
    seeAll: "نمایش همه نتایج برای",
    noSuggestions: "نتیجه‌ای پیدا نشد",
    searching: "در حال جستجو…",
  },
  profile: {
    title: "پروفایل",
    settings: "تنظیمات",
    memberSince: "عضویت از",
    stats: { watchlist: "لیست تماشا", likes: "پسندیده", watched: "دیده‌شده" },
    tabs: {
      watchlist: "لیست تماشا",
      likes: "پسندیده‌ها",
      continue: "ادامه تماشا",
      history: "تاریخچه تماشا",
    },
    empty: {
      watchlist: "لیست تماشای شما خالی است. عنوان‌ها را نشان کنید تا بعداً ببینید.",
      likes: "هنوز چیزی نپسندیده‌اید. روی ♥ عنوان‌های محبوبتان بزنید.",
      continue: "چیزی در حال تماشا نیست. یک فیلم تازه شروع کنید!",
      history: "تاریخچه تماشای شما اینجا نمایش داده می‌شود.",
      cta: "گشتی در فیلم‌ها بزنید",
    },
    remove: "حذف",
    finished: "دیده‌شده",
    left: "دقیقه مانده",
    seasonShort: "فصل",
    episodeShort: "قسمت",
    like: "پسندیدن",
    liked: "پسندیده‌اید",
    loginToLike: "برای پسندیدن وارد شوید",
    back: "بازگشت به پروفایل",
    profileSection: "اطلاعات پروفایل",
    displayName: "نام نمایشی",
    avatar: "آواتار",
    presets: "انتخاب آواتار",
    upload: "آپلود عکس",
    removeAvatar: "حذف آواتار",
    cropHint: "برای جابه‌جایی بکشید و با اسلایدر بزرگ‌نمایی کنید.",
    zoom: "بزرگ‌نمایی",
    usePhoto: "استفاده از این عکس",
    cancel: "انصراف",
    save: "ذخیره تغییرات",
    saved: "ذخیره شد ✓",
    imageTooBig: "حجم تصویر بیش از حد مجاز است.",
    imageInvalid: "لطفاً یک تصویر PNG، JPEG یا WebP انتخاب کنید.",
    nameInvalid: "نام نمایشی باید بین ۲ تا ۵۰ نویسه باشد.",
    passwordSection: "تغییر رمز عبور",
    currentPassword: "رمز عبور فعلی",
    newPassword: "رمز عبور جدید",
    confirmPassword: "تکرار رمز عبور جدید",
    changePassword: "تغییر رمز عبور",
    passwordChanged: "رمز عبور تغییر کرد ✓",
    wrongPassword: "رمز عبور فعلی اشتباه است.",
    passwordTooShort: "رمز عبور جدید باید حداقل ۸ نویسه باشد.",
    passwordMismatch: "رمزهای جدید با هم یکسان نیستند.",
    accountSection: "حساب کاربری",
    logoutHint: "خروج از آکو فیلم در این دستگاه.",
  },
  lists: {
    menuLists: "فهرست‌ها",
    menuMovieWorld: "سینمای جهان",
    menuTvWorld: "سریال‌های جهان",
    menuGenres: "ژانرها",
    allGenres: "همه ژانرها",
    rank: "رتبه",
    movieGenreTitle: "فیلم‌های {genre}",
    tvGenreTitle: "سریال‌های {genre}",
    movie: {
      popular: { label: "محبوب", title: "فیلم‌های محبوب" },
      top250: { label: "۲۵۰ فیلم برتر", title: "۲۵۰ فیلم برتر" },
      nowPlaying: { label: "در حال اکران", title: "فیلم‌های در حال اکران" },
      upcoming: { label: "به‌زودی", title: "فیلم‌های به‌زودی" },
      animation: { label: "انیمیشن", title: "انیمیشن‌ها" },
      hindi: { label: "فیلم هندی", title: "فیلم‌های هندی" },
      korean: { label: "فیلم کره‌ای", title: "فیلم‌های کره‌ای" },
      japanese: { label: "فیلم ژاپنی", title: "فیلم‌های ژاپنی" },
      turkish: { label: "فیلم ترکی", title: "فیلم‌های ترکی" },
      iranian: { label: "فیلم ایرانی", title: "فیلم‌های ایرانی" },
      french: { label: "فیلم فرانسوی", title: "فیلم‌های فرانسوی" },
    },
    tv: {
      popular: { label: "محبوب", title: "سریال‌های محبوب" },
      top250: { label: "۲۵۰ سریال برتر", title: "۲۵۰ سریال برتر" },
      onTheAir: { label: "در حال پخش", title: "سریال‌های در حال پخش" },
      documentary: { label: "مستند", title: "سریال‌های مستند" },
      korean: { label: "سریال کره‌ای", title: "سریال‌های کره‌ای" },
      turkish: { label: "سریال ترکی", title: "سریال‌های ترکی" },
      anime: { label: "سریال ژاپنی / انیمه", title: "انیمه‌ها" },
      hindi: { label: "سریال هندی", title: "سریال‌های هندی" },
      spanish: { label: "سریال اسپانیایی", title: "سریال‌های اسپانیایی‌زبان" },
      british: { label: "سریال بریتانیایی", title: "سریال‌های بریتانیایی" },
    },
    genreNames: {
      "28": "اکشن",
      "35": "کمدی",
      "18": "درام",
      "27": "ترسناک",
      "878": "علمی‌تخیلی",
      "80": "جنایی",
      "10749": "عاشقانه",
      "53": "هیجان‌انگیز",
      "10759": "اکشن و ماجراجویی",
      "10765": "علمی‌تخیلی و فانتزی",
      "9648": "معمایی",
      "10751": "خانوادگی",
    },
  },
  detail: {
    overview: "خلاصه داستان",
    cast: "بازیگران",
    trailer: "پخش تریلر",
    rating: "امتیاز",
    genres: "ژانرها",
    released: "انتشار",
    runtime: "مدت زمان",
    minutes: "دقیقه",
    play: "پخش",
    playSoon: "پخش در فاز ۳ اضافه می‌شود 🎬",
    back: "بازگشت",
    userScore: "امتیاز کاربران",
    topCast: "بازیگران اصلی",
    recommendations: "پیشنهادها",
    watch: "تماشا",
    watchHint: "یکی از منابع زیر را برای شروع پخش انتخاب کن.",
    noOverview: "هنوز خلاصه‌ای برای این عنوان ثبت نشده است.",
    originalTitle: "نام اصلی",
    votes: "رأی",
    hours: "ساعت",
    crew: {
      Director: "کارگردان",
      Creator: "سازنده",
      Screenplay: "فیلمنامه",
      Writer: "نویسنده",
      Novel: "رمان",
      Story: "داستان",
    },
  },
  episodes: {
    title: "قسمت‌ها",
    season: "فصل",
    episode: "قسمت",
    episodesCount: "قسمت",
    loading: "در حال بارگذاری قسمت‌ها…",
    error: "بارگذاری قسمت‌ها ممکن نشد.",
    retry: "تلاش دوباره",
    none: "قسمتی برای این فصل ثبت نشده است.",
    selected: "انتخاب‌شده",
    noOverview: "خلاصه‌ای موجود نیست.",
  },
  footer: {
    about:
      "آکو فیلم یک سایت تماشای آنلاین فیلم و سریال در مرورگر است. اطلاعات فیلم‌ها از TMDB.",
    browse: "مرور",
    account: "حساب کاربری",
    rights: "تمامی حقوق محفوظ است.",
    disclaimer:
      "این محصول از API سایت TMDB استفاده می‌کند اما مورد تأیید TMDB نیست.",
  },
  auth: {
    loginTitle: "ورود به حساب کاربری",
    registerTitle: "ساخت حساب کاربری",
    loginIntro: "وارد شو تا فیلم‌هایی که می‌بینی ذخیره شوند و از همان‌جا ادامه بدهی.",
    registerIntro: "ثبت‌نام رایگان و ساده است. فرم زیر را پر کن و شروع کن.",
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
  common: {
    loading: "در حال بارگذاری…",
    movie: "فیلم",
    tv: "سریال",
    notRated: "—",
    close: "بستن",
    error: "مشکلی پیش آمد.",
  },
};

const dictionaries: Record<Locale, Dict> = { en, fa };

export function getDictionary(locale: Locale): Dict {
  return dictionaries[locale];
}

export type { Dict };
