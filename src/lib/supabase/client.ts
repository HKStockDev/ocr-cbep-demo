import { createBrowserClient } from "@supabase/ssr";

/**
 * Use the real Supabase project URL so auth cookie names match middleware
 * (`sb-<project-ref>-auth-token`). Requests are rewritten through `/api/sb`
 * which injects the valid service-role apikey (anon key is invalid).
 */
export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "proxy-key";

  return createBrowserClient(supabaseUrl, key, {
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) => {
        const original =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url;

        if (typeof window !== "undefined" && original.startsWith(supabaseUrl)) {
          const rewritten =
            `${window.location.origin}/api/sb` + original.slice(supabaseUrl.length);
          return fetch(rewritten, init);
        }

        return fetch(input, init);
      },
    },
  });
}
