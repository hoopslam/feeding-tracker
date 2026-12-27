import { useRouter } from "expo-router";
import { useCallback } from "react";

/** Back, or Home when a link opened this screen directly. */
export function useGoBack(): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);
}
