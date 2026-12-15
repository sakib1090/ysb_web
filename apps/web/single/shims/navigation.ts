// Drop-in replacement for "next/navigation" in the single-file build.
import { useMemo, useSyncExternalStore } from "react";
import { getUrl, navigate, subscribe } from "./router-core";

const useUrl = () => useSyncExternalStore(subscribe, getUrl, getUrl);

export function useRouter() {
  return useMemo(
    () => ({
      push: (href: string) => navigate(href),
      replace: (href: string) => navigate(href, { replace: true }),
      back: () => {
        try {
          history.back();
        } catch {
          navigate("/");
        }
      },
      refresh: () => {},
      prefetch: () => {},
    }),
    [],
  );
}
export function usePathname() {
  return useUrl().split("?")[0];
}
export function useSearchParams() {
  const url = useUrl();
  return useMemo(() => new URLSearchParams(url.split("?")[1] ?? ""), [url]);
}
export function notFound(): never {
  throw new Error("NEXT_NOT_FOUND");
}
export function redirect(href: string): never {
  navigate(href, { replace: true });
  throw new Error("NEXT_REDIRECT");
}
