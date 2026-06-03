import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // TMDB posters/backdrops/profiles are served from here
    remotePatterns: [{ protocol: "https", hostname: "image.tmdb.org" }],
  },
};

export default nextConfig;
