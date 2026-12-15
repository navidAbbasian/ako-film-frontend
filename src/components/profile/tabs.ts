// Shared by the server page and the client view (must not be "use client").
export const PROFILE_TABS = ["watchlist", "likes", "continue", "history"] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];
