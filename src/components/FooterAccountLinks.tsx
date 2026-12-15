"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth-context";

type L = { href: string; label: string };

/** Footer "account" links: login/register for guests, profile links for users. */
export function FooterAccountLinks({ guest, user }: { guest: L[]; user: L[] }) {
  const { user: me } = useAuth();
  return (
    <>
      {(me ? user : guest).map((l) => (
        <li key={l.href}>
          <Link href={l.href} className="transition-colors hover:text-white">
            {l.label}
          </Link>
        </li>
      ))}
    </>
  );
}
