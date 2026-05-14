import { CACHE_TTL_MS } from '../config';

export function getCacheKey(input, maxVideos) {
  return `yt-analyzer:${input.trim().toLowerCase()}:max:${maxVideos || 'all'}`;
}

export function readCache(key) {
  try {
    const cached = JSON.parse(localStorage.getItem(key));

    if (!cached || Date.now() - cached.createdAt > CACHE_TTL_MS) {
      localStorage.removeItem(key);
      return null;
    }

    return cached.payload;
  } catch {
    return null;
  }
}

export function writeCache(key, payload) {
  localStorage.setItem(
    key,
    JSON.stringify({
      createdAt: Date.now(),
      payload
    })
  );
}
