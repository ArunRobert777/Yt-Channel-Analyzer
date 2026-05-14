const CHANNEL_ID_PATTERN = /^UC[\w-]{22}$/;

export function extractChannelInfo(rawInput) {
  const input = rawInput.trim();

  if (!input) {
    throw new Error('Enter a YouTube channel URL, @handle, channel ID, or channel name.');
  }

  if (CHANNEL_ID_PATTERN.test(input)) {
    return { type: 'channelId', value: input };
  }

  if (input.startsWith('@')) {
    return { type: 'handle', value: input.slice(1) };
  }

  try {
    const url = new URL(input);
    const pathParts = url.pathname.split('/').filter(Boolean);

    if (pathParts[0]?.startsWith('@')) {
      return { type: 'handle', value: pathParts[0].slice(1) };
    }

    if (pathParts[0] === 'channel' && CHANNEL_ID_PATTERN.test(pathParts[1] || '')) {
      return { type: 'channelId', value: pathParts[1] };
    }

    if (['c', 'user'].includes(pathParts[0]) && pathParts[1]) {
      return { type: 'query', value: pathParts[1].replaceAll('-', ' ') };
    }
  } catch {
    // Non-URL values fall through to search resolution.
  }

  return { type: 'query', value: input.replace(/^@/, '') };
}

export function parseISO8601Duration(duration) {
  const match = duration.match(
    /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/
  );

  if (!match) return 0;

  const [, years, months, weeks, days, hours, minutes, seconds] = match.map((value) =>
    Number(value || 0)
  );

  return (
    years * 365 * 24 * 60 * 60 +
    months * 30 * 24 * 60 * 60 +
    weeks * 7 * 24 * 60 * 60 +
    days * 24 * 60 * 60 +
    hours * 60 * 60 +
    minutes * 60 +
    seconds
  );
}

export function formatNumber(value) {
  return new Intl.NumberFormat('en', {
    notation: Number(value) >= 1000000 ? 'compact' : 'standard',
    maximumFractionDigits: 1
  }).format(Number(value || 0));
}

export function formatDuration(totalSeconds) {
  const seconds = Number(totalSeconds || 0);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function toNumber(value) {
  return Number(value || 0);
}
