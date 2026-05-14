import './styles.css';
import { fetchChannelDetails, fetchUploadsPlaylist, fetchVideoStats } from './api/youtube';
import { renderApp, renderDashboard, renderError, renderVideoTable, setLoading } from './components/render';
import { DEFAULT_MAX_VIDEOS } from './config';
import { calculateAnalytics } from './utils/analytics';
import { getCacheKey, readCache, writeCache } from './utils/cache';
import { extractChannelInfo } from './utils/youtube';

const root = document.querySelector('#app');
let currentAnalytics = null;
let currentCacheKey = '';
let currentVideoPage = 1;

renderApp(root);
restoreTheme();

document.querySelector('#maxVideosInput').value = String(DEFAULT_MAX_VIDEOS);
document.querySelector('#themeToggle').addEventListener('click', toggleTheme);
document.querySelector('#analyzerForm').addEventListener('submit', handleAnalyze);
document.querySelector('#refreshButton').addEventListener('click', handleRefresh);
document.addEventListener('change', handleDashboardChange);
document.addEventListener('click', handleDashboardClick);

async function handleAnalyze(event, options = {}) {
  event?.preventDefault();
  const input = document.querySelector('#channelInput').value;
  const compareInput = document.querySelector('#compareInput').value;
  const maxVideos = Number(document.querySelector('#maxVideosInput').value || DEFAULT_MAX_VIDEOS);
  const dateRangeDays = document.querySelector('#dateRangeInput').value;
  const cacheKey = getCacheKey(`${input}:${compareInput}:${dateRangeDays}`, maxVideos);
  const cached = readCache(cacheKey);
  currentCacheKey = cacheKey;

  if (cached && !options.forceRefresh) {
    currentAnalytics = cached.analytics;
    currentVideoPage = 1;
    renderDashboard({ ...cached, fromCache: true });
    return;
  }

  try {
    setLoading(true);

    const primary = await analyzeChannel(input, maxVideos, dateRangeDays);
    const comparison = compareInput.trim() ? await analyzeChannel(compareInput, maxVideos, dateRangeDays) : null;
    const quotaEstimate = combineQuotaEstimates([primary.quotaEstimate, comparison?.quotaEstimate].filter(Boolean));
    const payload = {
      channel: primary.channel,
      analytics: primary.analytics,
      comparison,
      quotaEstimate
    };

    currentAnalytics = primary.analytics;
    currentVideoPage = 1;
    writeCache(cacheKey, payload);
    renderDashboard({ ...payload, fromCache: false });
  } catch (error) {
    renderError(error.message);
  } finally {
    setLoading(false);
  }
}

async function analyzeChannel(input, maxVideos, dateRangeDays) {
  const channelInfo = extractChannelInfo(input);
  const channel = await fetchChannelDetails(channelInfo);

  // The uploads playlist is the quota-friendly way to enumerate channel uploads.
  const uploads = await fetchUploadsPlaylist(channel.uploadsPlaylistId, maxVideos);
  const videoIds = uploads.map((item) => item.contentDetails.videoId).filter(Boolean);
  const videos = await fetchVideoStats(videoIds);
  const analytics = calculateAnalytics(channel, videos, { dateRangeDays });
  const quotaEstimate = estimateQuotaUsage({ channelInfo, uploadsCount: uploads.length, videosCount: videos.length });

  return { channel, analytics, quotaEstimate };
}

function handleRefresh() {
  if (currentCacheKey) {
    localStorage.removeItem(currentCacheKey);
  }

  handleAnalyze(null, { forceRefresh: true });
}

function handleDashboardChange(event) {
  if (!currentAnalytics || !['videoFilter', 'videoSort'].includes(event.target.id)) {
    return;
  }

  const filter = document.querySelector('#videoFilter')?.value || 'all';
  const sort = document.querySelector('#videoSort')?.value || 'views';
  currentVideoPage = 1;
  renderCurrentVideoPage(filter, sort);
}

function handleDashboardClick(event) {
  const button = event.target.closest('.video-page-button');

  if (!button || !currentAnalytics) {
    return;
  }

  const filter = document.querySelector('#videoFilter')?.value || 'all';
  const sort = document.querySelector('#videoSort')?.value || 'views';
  currentVideoPage = Number(button.dataset.page || 1);
  renderCurrentVideoPage(filter, sort);
}

function renderCurrentVideoPage(filter, sort) {
  const table = document.querySelector('#videoTable');

  if (table) {
    table.innerHTML = renderVideoTable(currentAnalytics, filter, sort, currentVideoPage);
  }
}

function estimateQuotaUsage({ channelInfo, uploadsCount, videosCount }) {
  const usedSearch = channelInfo.type === 'query';
  const channelLookupUnits = channelInfo.type === 'handle' ? 2 : 1;
  const searchUnits = usedSearch ? 100 : 0;
  const playlistPages = Math.max(1, Math.ceil(uploadsCount / 50));
  const videoPages = Math.max(1, Math.ceil(videosCount / 50));

  return {
    units: channelLookupUnits + searchUnits + playlistPages + videoPages,
    details: {
      channelLookupUnits,
      searchUnits,
      playlistPages,
      videoPages
    }
  };
}

function combineQuotaEstimates(estimates) {
  return {
    units: estimates.reduce((sum, estimate) => sum + estimate.units, 0),
    details: estimates.map((estimate) => estimate.details)
  };
}

function restoreTheme() {
  const savedTheme = localStorage.getItem('yt-analyzer-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

  document.documentElement.classList.toggle('dark', savedTheme ? savedTheme === 'dark' : prefersDark);
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('yt-analyzer-theme', isDark ? 'dark' : 'light');
}
