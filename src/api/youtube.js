import { API_BASE_URL, YOUTUBE_API_KEY } from '../config';

async function youtubeRequest(endpoint, params) {
  if (!YOUTUBE_API_KEY) {
    throw new Error('Missing API key. Add VITE_YOUTUBE_API_KEY to your .env file.');
  }

  const url = new URL(`${API_BASE_URL}/${endpoint}`);
  url.search = new URLSearchParams({
    key: YOUTUBE_API_KEY,
    ...params
  }).toString();

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    const message = data.error?.message || 'YouTube API request failed.';
    throw new Error(message);
  }

  return data;
}

export async function fetchChannelDetails(channelInfo) {
  let channelId = channelInfo.type === 'channelId' ? channelInfo.value : null;

  if (!channelId && channelInfo.type === 'handle') {
    const byHandle = await youtubeRequest('channels', {
      part: 'snippet,statistics,contentDetails',
      forHandle: channelInfo.value
    });

    if (byHandle.items?.[0]) {
      return normalizeChannel(byHandle.items[0]);
    }
  }

  if (!channelId) {
    channelId = await resolveChannelIdWithSearch(channelInfo.value);
  }

  const data = await youtubeRequest('channels', {
    part: 'snippet,statistics,contentDetails',
    id: channelId
  });

  if (!data.items?.length) {
    throw new Error('Channel not found. Try a channel ID or exact @handle.');
  }

  return normalizeChannel(data.items[0]);
}

async function resolveChannelIdWithSearch(query) {
  const data = await youtubeRequest('search', {
    part: 'snippet',
    type: 'channel',
    maxResults: '1',
    q: query
  });

  const channelId = data.items?.[0]?.snippet?.channelId;

  if (!channelId) {
    throw new Error('No matching channel found.');
  }

  return channelId;
}

export async function fetchUploadsPlaylist(playlistId, maxVideos = 200) {
  const videos = [];
  let pageToken = '';
  const shouldFetchAll = Number(maxVideos) <= 0;

  do {
    const remaining = shouldFetchAll ? 50 : Math.max(0, Number(maxVideos) - videos.length);
    const data = await youtubeRequest('playlistItems', {
      part: 'snippet,contentDetails',
      playlistId,
      maxResults: String(Math.min(50, remaining || 50)),
      pageToken
    });

    videos.push(...(data.items || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken && (shouldFetchAll || videos.length < Number(maxVideos)));

  return videos;
}

export async function fetchVideoStats(videoIds) {
  const chunks = chunk(videoIds, 50);
  const videos = [];

  for (const ids of chunks) {
    const data = await youtubeRequest('videos', {
      part: 'snippet,statistics,contentDetails',
      id: ids.join(',')
    });

    videos.push(...(data.items || []));
  }

  return videos;
}

function normalizeChannel(item) {
  return {
    id: item.id,
    title: item.snippet.title,
    description: item.snippet.description,
    thumbnail:
      item.snippet.thumbnails?.high?.url ||
      item.snippet.thumbnails?.medium?.url ||
      item.snippet.thumbnails?.default?.url,
    publishedAt: item.snippet.publishedAt,
    subscriberCount: Number(item.statistics.hiddenSubscriberCount ? 0 : item.statistics.subscriberCount || 0),
    hiddenSubscriberCount: Boolean(item.statistics.hiddenSubscriberCount),
    totalViews: Number(item.statistics.viewCount || 0),
    totalVideos: Number(item.statistics.videoCount || 0),
    uploadsPlaylistId: item.contentDetails.relatedPlaylists.uploads
  };
}

function chunk(values, size) {
  const chunks = [];

  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }

  return chunks;
}
