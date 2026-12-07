const HOME_CACHE_KEY = "almuhtada_home_cache";
const HOME_CACHE_TTL = 5 * 60 * 1000;
const COOKIE_CONSENT_KEY = "almuhtada_cookie_consent";

interface CacheEntry<T> {
  timestamp: number;
  data: T;
}

const canUseCache = () =>
  typeof window !== "undefined" &&
  window.localStorage.getItem(COOKIE_CONSENT_KEY) === "accepted";

export const getCachedHomeFeed = <T>(): T | null => {
  if (!canUseCache()) return null;

  try {
    const cached = JSON.parse(
      window.localStorage.getItem(HOME_CACHE_KEY) || "null",
    ) as CacheEntry<T> | null;

    if (!cached || Date.now() - cached.timestamp > HOME_CACHE_TTL) return null;
    return cached.data;
  } catch {
    window.localStorage.removeItem(HOME_CACHE_KEY);
    return null;
  }
};

export const setCachedHomeFeed = <T>(data: T): void => {
  if (!canUseCache()) return;

  window.localStorage.setItem(
    HOME_CACHE_KEY,
    JSON.stringify({ timestamp: Date.now(), data }),
  );
};
