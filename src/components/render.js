import Chart from 'chart.js/auto';
import { formatDuration, formatNumber } from '../utils/youtube';

let videoTypeChart;
let recentViewsChart;
let trendChart;
const VIDEO_PAGE_SIZE = 20;

export function renderApp(root) {
  root.innerHTML = `
    <main class="min-h-screen bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-100">
      <section class="relative isolate overflow-hidden border-b border-slate-200 bg-slate-950 text-white dark:border-slate-800">
        <div class="absolute inset-0 opacity-70">
          <div class="hero-grid absolute inset-0"></div>
          <div class="absolute right-[-8rem] top-20 hidden w-[52rem] max-w-none lg:block">
            ${heroPreview()}
          </div>
        </div>

        <nav class="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
          <a class="flex items-center gap-3" href="#">
            <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600 text-sm font-black">YA</span>
            <span class="text-sm font-semibold uppercase tracking-[0.2em] text-slate-200">Channel Analyzer</span>
          </a>
          <button id="themeToggle" class="btn-ghost" type="button">Theme</button>
        </nav>

        <div class="relative z-10 mx-auto grid max-w-7xl gap-8 px-4 pb-8 pt-10 sm:px-6 lg:grid-cols-[0.95fr_0.72fr] lg:px-8 lg:pb-14 lg:pt-16">
          <div class="max-w-3xl">
            <p class="text-sm font-semibold uppercase tracking-[0.22em] text-red-300">Creator intelligence dashboard</p>
            <h1 class="mt-5 max-w-4xl text-4xl font-semibold tracking-tight sm:text-6xl">
              Turn any YouTube channel into a focused growth audit.
            </h1>
            <p class="mt-5 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
              Compare formats, spot winning topics, review upload momentum, and get personal recommendations from the channel's own data.
            </p>
            <div class="mt-7 flex flex-wrap gap-3 text-sm">
              <span class="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-slate-200">Shorts vs long-form</span>
              <span class="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-slate-200">Trend analysis</span>
              <span class="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-slate-200">Growth advice</span>
            </div>
          </div>

          <div class="card border-white/10 bg-white/95 p-4 text-slate-950 shadow-2xl shadow-black/30 dark:bg-slate-900/95 dark:text-slate-100">
            <div class="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 class="text-xl font-bold">Analyze a channel</h2>
                <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Use 0 for max uploads to fetch every page.</p>
              </div>
              <span class="rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-200">MVP</span>
            </div>
            <form id="analyzerForm" class="mt-4 grid gap-3">
              <input id="channelInput" class="input" placeholder="Paste a channel URL, @handle, channel ID, or channel name" />
              <input id="compareInput" class="input" placeholder="Optional: compare against another channel" />
              <div class="grid gap-3 sm:grid-cols-2">
                <select id="maxVideosInput" class="input">
                  <option value="50">50 uploads</option>
                  <option value="100">100 uploads</option>
                  <option value="200" selected>200 uploads</option>
                  <option value="500">500 uploads</option>
                  <option value="0">All uploads</option>
                </select>
                <select id="dateRangeInput" class="input">
                  <option value="30">Last 30 days</option>
                  <option value="90">Last 90 days</option>
                  <option value="365">Last 1 year</option>
                  <option value="all" selected>All fetched uploads</option>
                </select>
              </div>
              <div class="grid gap-3 sm:grid-cols-[1fr_auto]">
                <button id="analyzeButton" class="btn-primary" type="submit">Analyze</button>
                <button id="refreshButton" class="btn-secondary hidden" type="button">Refresh cache</button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <section class="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="mx-auto grid max-w-7xl gap-4 px-4 py-6 sm:px-6 md:grid-cols-3 lg:px-8">
          ${toolCard('Benchmark the channel', 'Read subscriber scale, average views, upload frequency, and engagement in one clean summary.')}
          ${toolCard('Find content leverage', 'Surface winning formats, title keywords, top videos, and posting windows from the sample.')}
          ${toolCard('Get next actions', 'Use prioritized recommendations that explain the insight and the practical move to try next.')}
        </div>
      </section>

      <section class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div id="status"></div>
        <div id="results" class="hidden space-y-6"></div>
      </section>
    </main>
  `;
}

export function setLoading(isLoading) {
  const button = document.querySelector('#analyzeButton');
  const status = document.querySelector('#status');

  button.disabled = isLoading;
  button.textContent = isLoading ? 'Analyzing...' : 'Analyze';

  if (isLoading) {
    status.innerHTML = `
      <div class="card grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <p class="font-semibold">Fetching channel intelligence...</p>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">Resolving the channel, reading the uploads playlist, and batching video statistics.</p>
        </div>
        <div class="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-red-600 dark:border-slate-700 dark:border-t-red-500"></div>
      </div>
    `;
  }
}

export function renderError(message) {
  document.querySelector('#results').classList.add('hidden');
  document.querySelector('#status').innerHTML = `
    <div class="rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
      ${escapeHtml(message)}
    </div>
  `;
}

export function renderDashboard({ channel, analytics, comparison, quotaEstimate, fromCache }) {
  const results = document.querySelector('#results');
  const refreshButton = document.querySelector('#refreshButton');
  const subscriberText = channel.hiddenSubscriberCount ? 'Hidden' : formatNumber(channel.subscriberCount);

  refreshButton.classList.remove('hidden');
  document.querySelector('#status').innerHTML = fromCache
    ? `<div class="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">Loaded from local cache. Use refresh cache to request fresh data.</div>`
    : '';

  results.classList.remove('hidden');
  results.innerHTML = `
    <section class="card overflow-hidden">
      <div class="grid gap-5 p-5 md:grid-cols-[auto_1fr_auto] md:items-center">
        <img class="h-24 w-24 rounded-lg object-cover" src="${channel.thumbnail}" alt="${escapeHtml(channel.title)} thumbnail" />
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-2xl font-bold">${escapeHtml(channel.title)}</h2>
            <span class="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-200">${analytics.dateRangeLabel}</span>
          </div>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">${escapeHtml(channel.description || 'No description available.')}</p>
        </div>
        <a class="btn-secondary" href="https://www.youtube.com/channel/${channel.id}" target="_blank" rel="noreferrer">Open channel</a>
      </div>
    </section>

    <section class="card p-5">
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 class="text-lg font-semibold">Channel Health Summary</h3>
          <p class="mt-2 max-w-5xl text-sm leading-6 text-slate-600 dark:text-slate-300">${escapeHtml(analytics.healthSummary)}</p>
        </div>
        <div class="grid min-w-64 grid-cols-2 gap-3 text-sm">
          <div class="rounded-lg bg-slate-100 p-3 dark:bg-slate-950">
            <p class="text-slate-500 dark:text-slate-400">Trend</p>
            <p class="mt-1 font-bold">${analytics.trend.direction}</p>
          </div>
          <div class="rounded-lg bg-slate-100 p-3 dark:bg-slate-950">
            <p class="text-slate-500 dark:text-slate-400">Quota est.</p>
            <p class="mt-1 font-bold">${quotaEstimate.units} units</p>
          </div>
        </div>
      </div>
    </section>

    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      ${metricCard('Subscribers', subscriberText)}
      ${metricCard('Total Views', formatNumber(channel.totalViews))}
      ${metricCard('Total Videos', formatNumber(channel.totalVideos))}
      ${metricCard('Analyzed Videos', formatNumber(analytics.analyzedVideos))}
      ${metricCard('Average Views', formatNumber(analytics.averageViews))}
      ${metricCard('Average Likes', formatNumber(analytics.averageLikes))}
      ${metricCard('Average Comments', formatNumber(analytics.averageComments))}
      ${metricCard('Engagement Rate', `${analytics.engagementRate.toFixed(2)}%`)}
      ${metricCard('Shorts', formatNumber(analytics.shortsCount))}
      ${metricCard('Long-form', formatNumber(analytics.longFormCount))}
      ${metricCard('Uploads / Week', analytics.uploadsPerWeek.toFixed(2))}
      ${metricCard('Recent View Change', `${analytics.trend.viewChangePercent.toFixed(1)}%`)}
    </section>

    <section class="card overflow-hidden">
      <div class="grid gap-5 p-5 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
        <div>
          <p class="text-sm font-semibold uppercase tracking-[0.18em] text-red-600">Estimated revenue</p>
          <h3 class="mt-2 text-3xl font-bold">${formatCurrency(analytics.revenueEstimate.low)}</h3>
          <p class="mt-2 text-sm text-slate-500 dark:text-slate-400">Conservative low estimate for the selected analyzed sample.</p>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
          ${revenueStat('Estimate range', `${formatCurrency(analytics.revenueEstimate.low)} - ${formatCurrency(analytics.revenueEstimate.high)}`)}
          ${revenueStat('Long-form estimate', `${formatCurrency(analytics.revenueEstimate.longFormLow)} - ${formatCurrency(analytics.revenueEstimate.longFormHigh)}`)}
          ${revenueStat('Shorts estimate', `${formatCurrency(analytics.revenueEstimate.shortsLow)} - ${formatCurrency(analytics.revenueEstimate.shortsHigh)}`)}
        </div>
      </div>
      <div class="border-t border-slate-200 bg-slate-100 px-5 py-4 text-sm leading-6 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
        ${escapeHtml(analytics.revenueEstimate.disclaimer)} RPM assumptions: long-form $${analytics.revenueEstimate.rpm.longFormLow.toFixed(2)}-$${analytics.revenueEstimate.rpm.longFormHigh.toFixed(2)} per 1,000 views, Shorts $${analytics.revenueEstimate.rpm.shortsLow.toFixed(2)}-$${analytics.revenueEstimate.rpm.shortsHigh.toFixed(2)} per 1,000 views.
      </div>
    </section>

    <section class="card p-5">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 class="text-lg font-semibold">Growth Recommendations</h3>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Personalized advice generated from this channel's actual upload, format, and engagement patterns.</p>
        </div>
        <span class="text-sm font-semibold text-red-600">${analytics.recommendations.length} actions</span>
      </div>
      <div class="mt-5 grid gap-4 lg:grid-cols-2">
        ${analytics.recommendations.map(recommendationCard).join('')}
      </div>
    </section>

    ${comparison ? comparisonSection({ channel, analytics }, comparison) : ''}

    <section class="grid gap-6 xl:grid-cols-[1fr_1fr]">
      <div class="card p-5">
        <h3 class="text-lg font-semibold">Shorts vs Long-form</h3>
        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          ${formatCard('Shorts', analytics.formatComparison.shorts)}
          ${formatCard('Long-form', analytics.formatComparison.longForm)}
        </div>
        <p class="mt-4 rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-950">Current winner by average views: <strong>${analytics.formatComparison.winner}</strong></p>
      </div>

      <div class="card p-5">
        <h3 class="text-lg font-semibold">Best Posting Windows</h3>
        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          ${postingCard('Best day', analytics.bestPosting.bestDay)}
          ${postingCard('Best hour', analytics.bestPosting.bestHour)}
        </div>
        <div class="mt-4">
          <h4 class="text-sm font-semibold text-slate-500 dark:text-slate-400">Top title keywords</h4>
          <div class="mt-3 flex flex-wrap gap-2">
            ${keywordTags(analytics.keywordInsights)}
          </div>
        </div>
      </div>
    </section>

    <section class="grid gap-6 lg:grid-cols-3">
      <div class="card p-5">
        <h3 class="text-lg font-semibold">Video Mix</h3>
        <div class="mt-4 h-72"><canvas id="videoTypeChart"></canvas></div>
      </div>
      <div class="card p-5">
        <h3 class="text-lg font-semibold">Recent Views</h3>
        <div class="mt-4 h-72"><canvas id="recentViewsChart"></canvas></div>
      </div>
      <div class="card p-5">
        <h3 class="text-lg font-semibold">Views Over Time</h3>
        <div class="mt-4 h-72"><canvas id="trendChart"></canvas></div>
      </div>
    </section>

    <section class="card overflow-hidden">
      <div class="border-b border-slate-200 p-5 dark:border-slate-800">
        <h3 class="text-lg font-semibold">Top 5 Videos By Views</h3>
      </div>
      ${tableMarkup(analytics.topVideos, false)}
    </section>

    <section class="card overflow-hidden">
      <div class="grid gap-4 border-b border-slate-200 p-5 dark:border-slate-800 lg:grid-cols-[1fr_auto_auto] lg:items-center">
        <div>
          <h3 class="text-lg font-semibold">Video Explorer</h3>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Filter and sort the analyzed video sample.</p>
        </div>
        <select id="videoFilter" class="input lg:w-44">
          <option value="all">All videos</option>
          <option value="shorts">Shorts only</option>
          <option value="long">Long-form only</option>
        </select>
        <select id="videoSort" class="input lg:w-48">
          <option value="views">Sort by views</option>
          <option value="date">Sort by newest</option>
          <option value="likes">Sort by likes</option>
          <option value="comments">Sort by comments</option>
          <option value="score">Sort by score</option>
        </select>
      </div>
      <div id="videoTable">${renderVideoTable(analytics, 'all', 'views', 1)}</div>
    </section>
  `;

  renderCharts(analytics);
}

function comparisonSection(primary, comparison) {
  return `
    <section class="card overflow-hidden">
      <div class="border-b border-slate-200 p-5 dark:border-slate-800">
        <h3 class="text-lg font-semibold">Channel Comparison</h3>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">${escapeHtml(primary.channel.title)} vs ${escapeHtml(comparison.channel.title)}</p>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead class="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
            <tr>
              <th class="px-4 py-3">Metric</th>
              <th class="px-4 py-3">${escapeHtml(primary.channel.title)}</th>
              <th class="px-4 py-3">${escapeHtml(comparison.channel.title)}</th>
              <th class="px-4 py-3">Leader</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
            ${comparisonRow('Subscribers', primary.channel.subscriberCount, comparison.channel.subscriberCount)}
            ${comparisonRow('Total views', primary.channel.totalViews, comparison.channel.totalViews)}
            ${comparisonRow('Average views', primary.analytics.averageViews, comparison.analytics.averageViews)}
            ${comparisonRow('Engagement rate', primary.analytics.engagementRate, comparison.analytics.engagementRate, '%')}
            ${comparisonRow('Uploads / week', primary.analytics.uploadsPerWeek, comparison.analytics.uploadsPerWeek)}
            ${comparisonRow('Shorts count', primary.analytics.shortsCount, comparison.analytics.shortsCount)}
            ${comparisonRow('Long-form count', primary.analytics.longFormCount, comparison.analytics.longFormCount)}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function comparisonRow(label, primaryValue, comparisonValue, suffix = '') {
  const leader = primaryValue === comparisonValue ? 'Tie' : primaryValue > comparisonValue ? 'Primary' : 'Comparison';

  return `
    <tr>
      <td class="px-4 py-4 font-medium">${label}</td>
      <td class="px-4 py-4">${formatMetricValue(primaryValue, suffix)}</td>
      <td class="px-4 py-4">${formatMetricValue(comparisonValue, suffix)}</td>
      <td class="px-4 py-4 font-semibold">${leader}</td>
    </tr>
  `;
}

function heroPreview() {
  return `
    <div class="rounded-lg border border-white/10 bg-white/10 p-3 shadow-2xl shadow-black/40 backdrop-blur">
      <div class="rounded-md bg-slate-950 p-4">
        <div class="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <div class="h-3 w-32 rounded bg-red-500"></div>
            <div class="mt-3 h-6 w-64 rounded bg-white/90"></div>
          </div>
          <div class="h-10 w-10 rounded-lg bg-teal-500"></div>
        </div>
        <div class="mt-4 grid grid-cols-4 gap-3">
          <div class="rounded-md bg-white p-3">
            <div class="h-2 w-16 rounded bg-slate-300"></div>
            <div class="mt-3 h-6 w-20 rounded bg-slate-900"></div>
          </div>
          <div class="rounded-md bg-white p-3">
            <div class="h-2 w-16 rounded bg-slate-300"></div>
            <div class="mt-3 h-6 w-20 rounded bg-red-600"></div>
          </div>
          <div class="rounded-md bg-white p-3">
            <div class="h-2 w-16 rounded bg-slate-300"></div>
            <div class="mt-3 h-6 w-20 rounded bg-teal-600"></div>
          </div>
          <div class="rounded-md bg-white p-3">
            <div class="h-2 w-16 rounded bg-slate-300"></div>
            <div class="mt-3 h-6 w-20 rounded bg-slate-900"></div>
          </div>
        </div>
        <div class="mt-3 grid grid-cols-[1fr_0.7fr] gap-3">
          <div class="rounded-md bg-white p-4">
            <div class="flex h-36 items-end gap-2">
              <div class="h-16 flex-1 rounded-t bg-red-500"></div>
              <div class="h-24 flex-1 rounded-t bg-teal-500"></div>
              <div class="h-12 flex-1 rounded-t bg-red-400"></div>
              <div class="h-28 flex-1 rounded-t bg-teal-600"></div>
              <div class="h-20 flex-1 rounded-t bg-red-500"></div>
              <div class="h-32 flex-1 rounded-t bg-teal-500"></div>
            </div>
          </div>
          <div class="space-y-3 rounded-md bg-white p-4">
            <div class="h-3 w-28 rounded bg-slate-900"></div>
            <div class="h-3 w-full rounded bg-slate-200"></div>
            <div class="h-3 w-4/5 rounded bg-slate-200"></div>
            <div class="h-3 w-5/6 rounded bg-slate-200"></div>
            <div class="mt-4 h-9 w-32 rounded bg-red-600"></div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function formatMetricValue(value, suffix) {
  if (suffix === '%') {
    return `${Number(value || 0).toFixed(2)}%`;
  }

  return formatNumber(value);
}

function revenueStat(label, value) {
  return `
    <article class="rounded-lg bg-slate-100 p-4 dark:bg-slate-950">
      <p class="text-sm font-medium text-slate-500 dark:text-slate-400">${label}</p>
      <p class="mt-2 text-lg font-bold">${value}</p>
    </article>
  `;
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: Number(value || 0) >= 1000 ? 0 : 2
  }).format(Number(value || 0));
}

function recommendationCard(item) {
  return `
    <article class="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
      <div class="flex flex-wrap items-center gap-2">
        <span class="${priorityClass(item.priority)}">${item.priority}</span>
        <span class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">${escapeHtml(item.category)}</span>
      </div>
      <h4 class="mt-3 text-base font-bold">${escapeHtml(item.title)}</h4>
      <p class="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">${escapeHtml(item.insight)}</p>
      <p class="mt-3 text-sm leading-6">${escapeHtml(item.recommendation)}</p>
      <ul class="mt-3 grid gap-2 text-sm text-slate-600 dark:text-slate-300">
        ${item.actions.map((action) => `<li class="rounded-md bg-white px-3 py-2 dark:bg-slate-900">${escapeHtml(action)}</li>`).join('')}
      </ul>
    </article>
  `;
}

function priorityClass(priority) {
  const base = 'rounded-full px-2.5 py-1 text-xs font-bold';

  if (priority === 'High') {
    return `${base} bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-200`;
  }

  if (priority === 'Medium') {
    return `${base} bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200`;
  }

  return `${base} bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200`;
}

export function renderVideoTable(analytics, filter = 'all', sort = 'views', page = 1) {
  let videos = [...analytics.allVideos];

  if (filter === 'shorts') videos = videos.filter((video) => video.isShort);
  if (filter === 'long') videos = videos.filter((video) => !video.isShort);

  videos.sort((a, b) => {
    if (sort === 'date') return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    if (sort === 'likes') return b.likes - a.likes;
    if (sort === 'comments') return b.comments - a.comments;
    if (sort === 'score') return b.performanceScore.score - a.performanceScore.score;
    return b.views - a.views;
  });

  const totalPages = Math.max(1, Math.ceil(videos.length / VIDEO_PAGE_SIZE));
  const safePage = Math.min(Math.max(Number(page) || 1, 1), totalPages);
  const startIndex = (safePage - 1) * VIDEO_PAGE_SIZE;
  const pagedVideos = videos.slice(startIndex, startIndex + VIDEO_PAGE_SIZE);

  return tableMarkup(pagedVideos, true, {
    page: safePage,
    totalPages,
    totalVideos: videos.length,
    startIndex,
    pageSize: VIDEO_PAGE_SIZE
  });
}

function tableMarkup(videos, includeScore, pagination = null) {
  if (!videos.length) {
    return `<div class="p-5 text-sm text-slate-500 dark:text-slate-400">No videos match this view.</div>`;
  }

  return `
    <div class="overflow-x-auto">
      <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
        <thead class="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950 dark:text-slate-400">
          <tr>
            <th class="px-4 py-3">Video</th>
            <th class="px-4 py-3">Type</th>
            <th class="px-4 py-3">Duration</th>
            <th class="px-4 py-3">Views</th>
            <th class="px-4 py-3">Likes</th>
            <th class="px-4 py-3">Comments</th>
            ${includeScore ? '<th class="px-4 py-3">Score</th>' : ''}
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
          ${videos.map((video) => videoRow(video, includeScore)).join('')}
        </tbody>
      </table>
    </div>
    ${pagination ? paginationControls(pagination) : ''}
  `;
}

function paginationControls({ page, totalPages, totalVideos, startIndex, pageSize }) {
  const firstVisible = totalVideos ? startIndex + 1 : 0;
  const lastVisible = Math.min(startIndex + pageSize, totalVideos);

  return `
    <div class="flex flex-col gap-3 border-t border-slate-200 p-4 text-sm dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-slate-500 dark:text-slate-400">
        Showing ${firstVisible}-${lastVisible} of ${totalVideos} videos
      </p>
      <div class="flex items-center gap-2">
        <button class="btn-secondary video-page-button" type="button" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>Previous</button>
        <span class="px-2 font-semibold">Page ${page} of ${totalPages}</span>
        <button class="btn-secondary video-page-button" type="button" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Next</button>
      </div>
    </div>
  `;
}

function toolCard(title, description) {
  return `
    <article class="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
      <h3 class="font-semibold">${title}</h3>
      <p class="mt-2 text-sm leading-5 text-slate-600 dark:text-slate-300">${description}</p>
    </article>
  `;
}

function metricCard(label, value) {
  return `
    <article class="card p-4">
      <p class="text-sm font-medium text-slate-500 dark:text-slate-400">${label}</p>
      <p class="mt-2 text-2xl font-bold">${value}</p>
    </article>
  `;
}

function formatCard(label, stats) {
  return `
    <article class="rounded-lg bg-slate-100 p-4 dark:bg-slate-950">
      <p class="font-semibold">${label}</p>
      <dl class="mt-3 grid gap-2 text-sm">
        <div class="flex justify-between gap-4"><dt class="text-slate-500 dark:text-slate-400">Videos</dt><dd>${formatNumber(stats.count)}</dd></div>
        <div class="flex justify-between gap-4"><dt class="text-slate-500 dark:text-slate-400">Avg views</dt><dd>${formatNumber(stats.averageViews)}</dd></div>
        <div class="flex justify-between gap-4"><dt class="text-slate-500 dark:text-slate-400">Avg likes</dt><dd>${formatNumber(stats.averageLikes)}</dd></div>
        <div class="flex justify-between gap-4"><dt class="text-slate-500 dark:text-slate-400">Engagement</dt><dd>${stats.engagementRate.toFixed(2)}%</dd></div>
      </dl>
    </article>
  `;
}

function postingCard(label, window) {
  return `
    <article class="rounded-lg bg-slate-100 p-4 dark:bg-slate-950">
      <p class="text-sm text-slate-500 dark:text-slate-400">${label}</p>
      <p class="mt-1 text-xl font-bold">${window ? window.label : 'Not enough data'}</p>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">${window ? `${formatNumber(window.averageViews)} avg views across ${window.count} uploads` : ''}</p>
    </article>
  `;
}

function keywordTags(keywords) {
  if (!keywords.length) {
    return `<span class="text-sm text-slate-500 dark:text-slate-400">Not enough repeated title keywords yet.</span>`;
  }

  return keywords
    .map(
      (item) => `
        <span class="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-200">
          ${escapeHtml(item.keyword)} · ${formatNumber(item.averageViews)}
        </span>
      `
    )
    .join('');
}

function videoRow(video, includeScore) {
  return `
    <tr>
      <td class="min-w-80 px-4 py-4">
        <a class="flex items-center gap-3 font-medium text-slate-900 hover:text-red-600 dark:text-slate-100" href="https://www.youtube.com/watch?v=${video.id}" target="_blank" rel="noreferrer">
          <img class="h-12 w-20 rounded object-cover" src="${video.thumbnail}" alt="" />
          <span>${escapeHtml(video.title)}</span>
        </a>
      </td>
      <td class="px-4 py-4">${video.isShort ? 'Short' : 'Long-form'}</td>
      <td class="px-4 py-4 text-slate-600 dark:text-slate-300">${formatDuration(video.durationSeconds)}</td>
      <td class="px-4 py-4 font-semibold">${formatNumber(video.views)}</td>
      <td class="px-4 py-4">${formatNumber(video.likes)}</td>
      <td class="px-4 py-4">${formatNumber(video.comments)}</td>
      ${includeScore ? `<td class="px-4 py-4"><span class="font-semibold">${video.performanceScore.score}</span><span class="block text-xs text-slate-500 dark:text-slate-400">${video.performanceScore.label}</span></td>` : ''}
    </tr>
  `;
}

function renderCharts(analytics) {
  videoTypeChart?.destroy();
  recentViewsChart?.destroy();
  trendChart?.destroy();

  videoTypeChart = new Chart(document.querySelector('#videoTypeChart'), {
    type: 'doughnut',
    data: {
      labels: ['Shorts', 'Long-form'],
      datasets: [
        {
          data: [analytics.videosByType.shorts, analytics.videosByType.longForm],
          backgroundColor: ['#ef4444', '#0f766e']
        }
      ]
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } }
    }
  });

  recentViewsChart = new Chart(document.querySelector('#recentViewsChart'), {
    type: 'bar',
    data: {
      labels: analytics.recentVideos.map((video) => truncate(video.title, 16)).reverse(),
      datasets: [
        {
          label: 'Views',
          data: analytics.recentVideos.map((video) => video.views).reverse(),
          backgroundColor: '#dc2626'
        }
      ]
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { ticks: { maxRotation: 0, autoSkip: true } } }
    }
  });

  trendChart = new Chart(document.querySelector('#trendChart'), {
    type: 'line',
    data: {
      labels: analytics.timelineVideos.map((video) => new Date(video.publishedAt).toLocaleDateString()).slice(-24),
      datasets: [
        {
          label: 'Views',
          data: analytics.timelineVideos.map((video) => video.views).slice(-24),
          borderColor: '#0f766e',
          backgroundColor: 'rgb(15 118 110 / 0.12)',
          fill: true,
          tension: 0.35
        }
      ]
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { ticks: { maxRotation: 0, autoSkip: true } } }
    }
  });
}

function truncate(value, length) {
  return value.length > length ? `${value.slice(0, length)}...` : value;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
