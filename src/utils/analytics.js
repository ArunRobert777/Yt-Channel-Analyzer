import { parseISO8601Duration, toNumber } from './youtube';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'this',
  'that',
  'you',
  'your',
  'are',
  'how',
  'why',
  'what',
  'from',
  'into',
  'video',
  'shorts',
  'short',
  'youtube'
]);

const CONSERVATIVE_RPM = {
  shortsLow: 0.01,
  shortsHigh: 0.06,
  longFormLow: 0.75,
  longFormHigh: 3
};

export function calculateAnalytics(channel, videos, options = {}) {
  const dateRangeDays = options.dateRangeDays || 'all';
  const enrichedVideos = videos.map((video) => {
    const durationSeconds = parseISO8601Duration(video.contentDetails.duration);
    const stats = video.statistics || {};

    return {
      id: video.id,
      title: video.snippet.title,
      thumbnail:
        video.snippet.thumbnails?.medium?.url ||
        video.snippet.thumbnails?.default?.url ||
        channel.thumbnail,
      publishedAt: video.snippet.publishedAt,
      durationSeconds,
      isShort: durationSeconds <= 60,
      views: toNumber(stats.viewCount),
      likes: toNumber(stats.likeCount),
      comments: toNumber(stats.commentCount),
      engagementRate:
        toNumber(stats.viewCount) > 0
          ? ((toNumber(stats.likeCount) + toNumber(stats.commentCount)) / toNumber(stats.viewCount)) * 100
          : 0
    };
  });
  const filteredVideos = filterByDateRange(enrichedVideos, dateRangeDays);

  const analyzedCount = filteredVideos.length || 1;
  const totals = filteredVideos.reduce(
    (acc, video) => {
      acc.views += video.views;
      acc.likes += video.likes;
      acc.comments += video.comments;
      acc.shorts += video.isShort ? 1 : 0;
      return acc;
    },
    { views: 0, likes: 0, comments: 0, shorts: 0 }
  );

  const sortedByDate = [...filteredVideos].sort(
    (a, b) => new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime()
  );
  const firstUpload = sortedByDate[0]?.publishedAt;
  const lastUpload = sortedByDate.at(-1)?.publishedAt;
  const activeWeeks = getWeeksBetween(firstUpload, lastUpload);

  const averageViews = totals.views / analyzedCount;
  const averageLikes = totals.likes / analyzedCount;
  const averageComments = totals.comments / analyzedCount;
  const engagementRate = totals.views > 0 ? ((totals.likes + totals.comments) / totals.views) * 100 : 0;
  const shortsVideos = filteredVideos.filter((video) => video.isShort);
  const longFormVideos = filteredVideos.filter((video) => !video.isShort);
  const performanceBase = averageViews || 1;
  const videosWithScores = filteredVideos.map((video) => ({
    ...video,
    performanceScore: getPerformanceScore(video, performanceBase)
  }));
  const trend = calculateTrend(sortedByDate);
  const formatWinner = getFormatWinner(shortsVideos, longFormVideos);
  const formatComparison = {
    shorts: summarizeGroup(shortsVideos),
    longForm: summarizeGroup(longFormVideos),
    winner: formatWinner
  };
  const bestPosting = getBestPostingWindows(filteredVideos);
  const keywordInsights = getKeywordInsights(filteredVideos);
  const topVideos = [...videosWithScores].sort((a, b) => b.views - a.views).slice(0, 5);
  const weakVideos = [...videosWithScores].sort((a, b) => a.performanceScore.viewsIndex - b.performanceScore.viewsIndex).slice(0, 5);
  const revenueEstimate = estimateRevenue(shortsVideos, longFormVideos);

  const analytics = {
    dateRangeDays,
    dateRangeLabel: getDateRangeLabel(dateRangeDays),
    allVideos: videosWithScores,
    totalFetchedVideos: enrichedVideos.length,
    analyzedVideos: filteredVideos.length,
    averageViews,
    averageLikes,
    averageComments,
    shortsCount: totals.shorts,
    longFormCount: filteredVideos.length - totals.shorts,
    uploadsPerWeek: filteredVideos.length / activeWeeks,
    engagementRate,
    trend,
    formatComparison,
    revenueEstimate,
    bestPosting,
    keywordInsights,
    healthSummary: getHealthSummary({
      channel,
      analyzedVideos: filteredVideos.length,
      shortsCount: totals.shorts,
      longFormCount: filteredVideos.length - totals.shorts,
      uploadsPerWeek: filteredVideos.length / activeWeeks,
      engagementRate,
      averageViews,
      trend,
      formatWinner
    }),
    topVideos,
    weakVideos,
    videosByType: {
      shorts: totals.shorts,
      longForm: filteredVideos.length - totals.shorts
    },
    recentVideos: [...videosWithScores]
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 12),
    timelineVideos: sortedByDate.slice(-24)
  };

  return {
    ...analytics,
    recommendations: generateRecommendations(channel, analytics)
  };
}

function estimateRevenue(shortsVideos, longFormVideos) {
  const shortsViews = shortsVideos.reduce((sum, video) => sum + video.views, 0);
  const longFormViews = longFormVideos.reduce((sum, video) => sum + video.views, 0);
  const shortsLow = (shortsViews / 1000) * CONSERVATIVE_RPM.shortsLow;
  const shortsHigh = (shortsViews / 1000) * CONSERVATIVE_RPM.shortsHigh;
  const longFormLow = (longFormViews / 1000) * CONSERVATIVE_RPM.longFormLow;
  const longFormHigh = (longFormViews / 1000) * CONSERVATIVE_RPM.longFormHigh;

  return {
    shortsViews,
    longFormViews,
    totalViews: shortsViews + longFormViews,
    low: shortsLow + longFormLow,
    high: shortsHigh + longFormHigh,
    shortsLow,
    shortsHigh,
    longFormLow,
    longFormHigh,
    rpm: CONSERVATIVE_RPM,
    disclaimer:
      'This is a conservative public-data estimate only. YouTube does not expose actual channel revenue through the public API, and the real amount could be more or less.'
  };
}

function filterByDateRange(videos, dateRangeDays) {
  if (dateRangeDays === 'all') return videos;

  const cutoff = Date.now() - Number(dateRangeDays) * 24 * 60 * 60 * 1000;

  return videos.filter((video) => new Date(video.publishedAt).getTime() >= cutoff);
}

function getWeeksBetween(firstDate, lastDate) {
  if (!firstDate || !lastDate) return 1;

  const first = new Date(firstDate).getTime();
  const last = new Date(lastDate).getTime();
  const millisecondsPerWeek = 7 * 24 * 60 * 60 * 1000;

  return Math.max(1, (last - first) / millisecondsPerWeek);
}

function summarizeGroup(videos) {
  const count = videos.length || 1;
  const totals = videos.reduce(
    (acc, video) => {
      acc.views += video.views;
      acc.likes += video.likes;
      acc.comments += video.comments;
      return acc;
    },
    { views: 0, likes: 0, comments: 0 }
  );

  return {
    count: videos.length,
    averageViews: totals.views / count,
    averageLikes: totals.likes / count,
    averageComments: totals.comments / count,
    engagementRate: totals.views > 0 ? ((totals.likes + totals.comments) / totals.views) * 100 : 0
  };
}

function getFormatWinner(shortsVideos, longFormVideos) {
  const shorts = summarizeGroup(shortsVideos);
  const longForm = summarizeGroup(longFormVideos);

  if (!shorts.count && !longForm.count) return 'Not enough videos yet';
  if (!shorts.count) return 'Long-form only';
  if (!longForm.count) return 'Shorts only';

  return shorts.averageViews >= longForm.averageViews ? 'Shorts' : 'Long-form';
}

function calculateTrend(sortedVideos) {
  if (sortedVideos.length < 4) {
    return {
      direction: 'Not enough data',
      viewChangePercent: 0,
      recentAverageViews: 0,
      previousAverageViews: 0
    };
  }

  const midpoint = Math.floor(sortedVideos.length / 2);
  const previous = sortedVideos.slice(0, midpoint);
  const recent = sortedVideos.slice(midpoint);
  const previousAverageViews = average(previous.map((video) => video.views));
  const recentAverageViews = average(recent.map((video) => video.views));
  const viewChangePercent =
    previousAverageViews > 0 ? ((recentAverageViews - previousAverageViews) / previousAverageViews) * 100 : 0;

  return {
    direction: viewChangePercent > 10 ? 'Improving' : viewChangePercent < -10 ? 'Declining' : 'Stable',
    viewChangePercent,
    recentAverageViews,
    previousAverageViews
  };
}

function getBestPostingWindows(videos) {
  const days = new Map();
  const hours = new Map();

  videos.forEach((video) => {
    const date = new Date(video.publishedAt);
    const day = date.toLocaleDateString('en', { weekday: 'long' });
    const hour = `${String(date.getHours()).padStart(2, '0')}:00`;

    addWindowStat(days, day, video.views);
    addWindowStat(hours, hour, video.views);
  });

  return {
    bestDay: getBestWindow(days),
    bestHour: getBestWindow(hours)
  };
}

function addWindowStat(map, key, views) {
  const current = map.get(key) || { label: key, count: 0, views: 0 };
  current.count += 1;
  current.views += views;
  map.set(key, current);
}

function getBestWindow(map) {
  const values = [...map.values()].map((item) => ({
    ...item,
    averageViews: item.views / item.count
  }));

  return values.sort((a, b) => b.averageViews - a.averageViews)[0] || null;
}

function getKeywordInsights(videos) {
  const keywords = new Map();

  videos.forEach((video) => {
    const words = video.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOP_WORDS.has(word));

    [...new Set(words)].forEach((word) => {
      const current = keywords.get(word) || { keyword: word, count: 0, views: 0 };
      current.count += 1;
      current.views += video.views;
      keywords.set(word, current);
    });
  });

  return [...keywords.values()]
    .filter((item) => item.count >= 2)
    .map((item) => ({ ...item, averageViews: item.views / item.count }))
    .sort((a, b) => b.averageViews - a.averageViews)
    .slice(0, 8);
}

function getPerformanceScore(video, averageViews) {
  const viewsIndex = video.views / averageViews;
  const engagementBoost = Math.min(video.engagementRate / 5, 1.5);
  const score = Math.round((viewsIndex * 70 + engagementBoost * 30) * 10) / 10;

  return {
    score,
    label: viewsIndex >= 2 ? 'Breakout' : viewsIndex >= 1.1 ? 'Above average' : viewsIndex >= 0.75 ? 'Average' : 'Under average',
    viewsIndex
  };
}

function getHealthSummary({
  channel,
  analyzedVideos,
  shortsCount,
  longFormCount,
  uploadsPerWeek,
  engagementRate,
  averageViews,
  trend,
  formatWinner
}) {
  if (!analyzedVideos) {
    return 'No videos matched the selected range. Try a wider range or fetch more uploads.';
  }

  const shortsShare = Math.round((shortsCount / analyzedVideos) * 100);
  const reachRatio = channel.subscriberCount > 0 ? averageViews / channel.subscriberCount : 0;

  return `${channel.title} publishes about ${uploadsPerWeek.toFixed(2)} videos per week in this sample. Shorts are ${shortsShare}% of analyzed uploads, with ${formatWinner} currently leading by average views. Recent performance is ${trend.direction.toLowerCase()}, engagement is ${engagementRate.toFixed(2)}%, and each video averages ${reachRatio.toFixed(2)} views per subscriber.`;
}

function getDateRangeLabel(dateRangeDays) {
  if (dateRangeDays === 'all') return 'All fetched uploads';
  return `Last ${dateRangeDays} days`;
}

function generateRecommendations(channel, analytics) {
  if (!analytics.analyzedVideos) {
    return [
      {
        priority: 'High',
        category: 'Data Quality',
        title: 'Analyze a wider sample before making strategy calls',
        insight: `${channel.title} has no videos in the selected range.`,
        recommendation: 'Switch to a wider date range or fetch more uploads so the recommendations can use a meaningful sample.',
        actions: ['Use all fetched uploads for the first audit.', 'Re-run the analysis after increasing the max uploads limit.']
      }
    ];
  }

  const recommendations = [
    getFormatRecommendation(channel, analytics),
    getCadenceRecommendation(channel, analytics),
    getTrendRecommendation(channel, analytics),
    getKeywordRecommendation(channel, analytics),
    getPackagingRecommendation(channel, analytics),
    getRevenueRecommendation(channel, analytics),
    getPostingWindowRecommendation(channel, analytics),
    getEngagementRecommendation(channel, analytics)
  ].filter(Boolean);

  return recommendations.slice(0, 6);
}

function getRevenueRecommendation(channel, analytics) {
  const estimate = analytics.revenueEstimate;

  if (!estimate.totalViews) return null;

  const longFormShare = estimate.low > 0 ? estimate.longFormLow / estimate.low : 0;

  if (longFormShare >= 0.8 && analytics.longFormCount > 0) {
    return {
      priority: 'Medium',
      category: 'Monetization',
      title: 'Long-form likely carries most ad revenue',
      insight: `${channel.title}'s conservative estimate is ${formatCurrencyPlain(estimate.low)}+, with long-form contributing most of that because long-form RPM is usually higher than Shorts RPM.`,
      recommendation: 'Use Shorts for reach, but protect long-form topics that can generate deeper watch time and stronger monetization.',
      actions: ['Create follow-ups to the best long-form videos.', 'Use Shorts to preview those full videos.', 'Track long-form views separately from Shorts reach.']
    };
  }

  return {
    priority: 'Low',
    category: 'Monetization',
    title: 'Revenue estimate is intentionally conservative',
    insight: `${channel.title}'s selected sample has a conservative low estimate of ${formatCurrencyPlain(estimate.low)}.`,
    recommendation: 'Treat this as a floor-style planning number, not a verified earnings report. Actual revenue could be more or less depending on niche, geography, watch time, ads, and monetization status.',
    actions: ['Use the estimate for rough planning only.', 'Compare Shorts and long-form revenue separately.', 'Confirm real values only inside YouTube Studio if you own the channel.']
  };
}

function getFormatRecommendation(channel, analytics) {
  const { shorts, longForm, winner } = analytics.formatComparison;
  const shortsShare = analytics.analyzedVideos ? Math.round((analytics.shortsCount / analytics.analyzedVideos) * 100) : 0;

  if (shorts.count && longForm.count) {
    const stronger = winner === 'Shorts' ? shorts : longForm;
    const weaker = winner === 'Shorts' ? longForm : shorts;
    const lift = weaker.averageViews > 0 ? stronger.averageViews / weaker.averageViews : 0;

    return {
      priority: lift >= 1.5 ? 'High' : 'Medium',
      category: 'Format Strategy',
      title: `${winner} is the stronger discovery format right now`,
      insight: `${channel.title}'s ${winner.toLowerCase()} videos average ${formatPlain(stronger.averageViews)} views, compared with ${formatPlain(weaker.averageViews)} for the other format.`,
      recommendation:
        winner === 'Shorts'
          ? 'Use Shorts as the top-of-funnel engine, but connect them to related long-form videos so discovery turns into deeper watch sessions.'
          : 'Lean into long-form as the core content product, then use Shorts as trailers, clips, and topic tests for upcoming full videos.',
      actions: [
        winner === 'Shorts'
          ? 'Turn each strong long-form idea into 3-5 Shorts with pinned links to the full video.'
          : 'Create follow-up long-form videos around the topics already winning in the top videos list.',
        `Keep the mix intentional: Shorts are currently ${shortsShare}% of analyzed uploads.`,
        'Review this split every 30 days instead of changing formats after one upload.'
      ]
    };
  }

  if (shorts.count && !longForm.count) {
    return {
      priority: 'Medium',
      category: 'Format Strategy',
      title: 'The channel is currently Shorts-heavy',
      insight: `${channel.title} has ${shorts.count} Shorts and no long-form uploads in this sample.`,
      recommendation: 'Keep using Shorts for reach, but test one deeper video around a proven Short topic to see whether viewers will follow into longer sessions.',
      actions: ['Pick the best-performing Short topic.', 'Create one 6-10 minute follow-up.', 'Pin the long-form link on related Shorts.']
    };
  }

  if (longForm.count && !shorts.count) {
    return {
      priority: 'Medium',
      category: 'Format Strategy',
      title: 'Shorts are an untapped testing channel',
      insight: `${channel.title} has ${longForm.count} long-form videos and no Shorts in this sample.`,
      recommendation: 'Repurpose the strongest moments from top long-form videos into Shorts to test discovery without changing the main content strategy.',
      actions: ['Clip 2-3 moments from each top video.', 'Use the Short title to test a sharper hook.', 'Track whether related long-form views lift after posting.']
    };
  }

  return null;
}

function getCadenceRecommendation(channel, analytics) {
  if (analytics.uploadsPerWeek < 0.75) {
    return {
      priority: 'High',
      category: 'Upload Cadence',
      title: 'Consistency is likely limiting momentum',
      insight: `${channel.title} is publishing about ${analytics.uploadsPerWeek.toFixed(2)} videos per week in this sample.`,
      recommendation: 'Move to a simple repeatable schedule before increasing production complexity.',
      actions: ['Commit to one reliable upload slot per week.', 'Batch titles and outlines before recording.', 'Use Shorts or clips only if they do not disrupt the main cadence.']
    };
  }

  if (analytics.uploadsPerWeek > 5 && analytics.engagementRate < 2) {
    return {
      priority: 'High',
      category: 'Upload Cadence',
      title: 'High volume may be diluting engagement',
      insight: `${channel.title} posts ${analytics.uploadsPerWeek.toFixed(2)} videos per week, while engagement is ${analytics.engagementRate.toFixed(2)}%.`,
      recommendation: 'Reduce low-conviction uploads and give more attention to packaging, topic selection, and viewer payoff.',
      actions: ['Pause the weakest recurring format for two weeks.', 'Rewrite titles before publishing.', 'Compare average views after reducing volume.']
    };
  }

  return {
    priority: 'Medium',
    category: 'Upload Cadence',
    title: 'The posting rhythm is workable',
    insight: `${channel.title} is publishing about ${analytics.uploadsPerWeek.toFixed(2)} videos per week.`,
    recommendation: 'Keep the cadence stable while running controlled experiments with format, title style, and posting window.',
    actions: ['Change one variable at a time.', 'Review results after 6-10 uploads.', 'Protect the schedule that viewers can learn to expect.']
  };
}

function getTrendRecommendation(channel, analytics) {
  if (analytics.trend.direction === 'Improving') {
    return {
      priority: 'High',
      category: 'Momentum',
      title: 'Recent uploads are outperforming older ones',
      insight: `Recent average views are up ${analytics.trend.viewChangePercent.toFixed(1)}% for ${channel.title}.`,
      recommendation: 'Double down on the recent topics, formats, and packaging choices before the signal cools off.',
      actions: ['Create sequels to the top 2 recent winners.', 'Reuse the strongest title patterns.', 'Avoid major format changes for the next few uploads.']
    };
  }

  if (analytics.trend.direction === 'Declining') {
    return {
      priority: 'High',
      category: 'Momentum',
      title: 'Recent uploads are losing reach',
      insight: `Recent average views are down ${Math.abs(analytics.trend.viewChangePercent).toFixed(1)}% for ${channel.title}.`,
      recommendation: 'Audit the last few uploads for topic drift, weaker titles, or a mismatch between thumbnail promise and video payoff.',
      actions: ['Compare the last 5 titles against the top 5 titles.', 'Revive one proven topic with a fresher angle.', 'Avoid experimenting with too many new formats at once.']
    };
  }

  return {
    priority: 'Medium',
    category: 'Momentum',
    title: 'Performance is stable, so experiments matter',
    insight: `${channel.title}'s recent view trend is ${analytics.trend.direction.toLowerCase()}.`,
    recommendation: 'Use the stable baseline to run small experiments that are easy to measure.',
    actions: ['Test one new title structure.', 'Try the best posting window for the next 3 uploads.', 'Compare results against the current average views.']
  };
}

function getKeywordRecommendation(channel, analytics) {
  const topKeyword = analytics.keywordInsights[0];

  if (!topKeyword) {
    return {
      priority: 'Low',
      category: 'Content Topics',
      title: 'Topic signals are still thin',
      insight: `${channel.title} does not have enough repeated high-performing title keywords in this sample.`,
      recommendation: 'Start grouping videos into clearer recurring topics so winners become easier to detect.',
      actions: ['Use consistent topic language in titles.', 'Create 2-3 videos around one promising theme.', 'Compare the series average against the channel average.']
    };
  }

  return {
    priority: 'High',
    category: 'Content Topics',
    title: `Build a repeatable series around "${topKeyword.keyword}"`,
    insight: `Videos mentioning "${topKeyword.keyword}" average ${formatPlain(topKeyword.averageViews)} views across ${topKeyword.count} uploads.`,
    recommendation: 'Treat this keyword as a proven audience signal and develop it into a series, playlist, or recurring angle.',
    actions: [
      `Plan 3 follow-up videos using "${topKeyword.keyword}" from different angles.`,
      'Keep the title promise specific rather than repeating the exact same title.',
      'Link related videos together with cards, end screens, and pinned comments.'
    ]
  };
}

function getPackagingRecommendation(channel, analytics) {
  const underperformingEngaged = analytics.weakVideos.find(
    (video) => video.views < analytics.averageViews * 0.75 && video.engagementRate > analytics.engagementRate
  );

  if (underperformingEngaged) {
    return {
      priority: 'High',
      category: 'Packaging',
      title: 'Some good videos may not be getting enough clicks',
      insight: `"${underperformingEngaged.title}" is below average on views but above the channel engagement rate after people watch.`,
      recommendation: 'This points to a packaging problem more than a content problem. Improve the title, thumbnail, and first-line promise.',
      actions: ['Rewrite the title with a clearer outcome.', 'Test a simpler thumbnail idea.', 'Use this video topic again with stronger packaging.']
    };
  }

  const topVideo = analytics.topVideos[0];
  if (!topVideo) return null;

  return {
    priority: 'Medium',
    category: 'Packaging',
    title: 'Use the top video as a packaging template',
    insight: `"${topVideo.title}" is the strongest video in this sample with ${formatPlain(topVideo.views)} views.`,
    recommendation: 'Look for what the title promises clearly, then reuse that structure with new topics instead of copying the exact wording.',
    actions: ['Identify the promise in the top title.', 'Write 5 variations before recording the next related video.', 'Compare the new upload against average views.']
  };
}

function getPostingWindowRecommendation(channel, analytics) {
  const { bestDay, bestHour } = analytics.bestPosting;

  if (!bestDay || !bestHour) return null;

  return {
    priority: 'Low',
    category: 'Publishing Window',
    title: `Test ${bestDay.label} around ${bestHour.label}`,
    insight: `${channel.title}'s strongest observed window is ${bestDay.label}, with ${bestHour.label} also standing out by average views.`,
    recommendation: 'Use this as a scheduling test, not a hard rule. Posting time is a correlation signal and should be validated over several uploads.',
    actions: ['Schedule the next 3 uploads near this window.', 'Keep topic and format similar during the test.', 'Compare the result against average views.']
  };
}

function getEngagementRecommendation(channel, analytics) {
  if (analytics.engagementRate < 1.5) {
    return {
      priority: 'High',
      category: 'Engagement',
      title: 'Viewer interaction needs a stronger prompt',
      insight: `${channel.title}'s engagement rate is ${analytics.engagementRate.toFixed(2)}% in this sample.`,
      recommendation: 'Add more reasons for viewers to respond instead of relying on a generic like-and-subscribe reminder.',
      actions: ['Ask one specific question tied to the video topic.', 'Pin the best viewer response.', 'Use community posts to continue the discussion after publishing.']
    };
  }

  if (analytics.engagementRate > 5 && analytics.averageViews < channel.subscriberCount * 0.25) {
    return {
      priority: 'Medium',
      category: 'Engagement',
      title: 'The audience that watches is responding well',
      insight: `${channel.title}'s engagement rate is ${analytics.engagementRate.toFixed(2)}%, but average views are modest relative to subscribers.`,
      recommendation: 'The content may be resonating with a smaller core audience. Focus on broader packaging and discovery without weakening the topic depth.',
      actions: ['Rewrite titles for clearer stakes.', 'Create Shorts from the best moments.', 'Share one strong clip or quote outside YouTube.']
    };
  }

  return null;
}

function formatPlain(value) {
  return new Intl.NumberFormat('en', {
    notation: Number(value) >= 1000000 ? 'compact' : 'standard',
    maximumFractionDigits: 1
  }).format(Number(value || 0));
}

function formatCurrencyPlain(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: Number(value || 0) >= 1000 ? 0 : 2
  }).format(Number(value || 0));
}

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
