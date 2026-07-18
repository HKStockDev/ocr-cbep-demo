"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/lib/types";

export function AppShell({
  children,
  role,
  email,
}: {
  children: React.ReactNode;
  role?: UserRole;
  email?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const nav = [
    { href: "/", label: "Search" },
    { href: "/scan", label: "OCR Scan" },
    ...(role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col px-4 pb-8 pt-4">
      <header className="mb-6 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-warehouse-muted">
            Warehouse Demo
          </p>
          <h1 className="text-xl font-bold text-warehouse-text">CBEP Lookup</h1>
          {email && (
            <p className="mt-1 text-xs text-warehouse-muted">
              {email}
              {role ? ` · ${role}` : ""}
            </p>
          )}
        </div>
        <button type="button" onClick={signOut} className="btn-secondary py-2 text-sm">
          Sign out
        </button>
      </header>

      <nav className="mb-6 flex gap-2">
        {nav.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 rounded-lg px-3 py-2 text-center text-sm font-semibold ${
                active
                  ? "bg-warehouse-accent text-white"
                  : "border border-warehouse-border bg-warehouse-panel text-warehouse-muted"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <main className="flex-1">{children}</main>
    </div>
  );
}
