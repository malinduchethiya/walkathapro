export type VastTrackingEventName =
  | 'start'
  | 'firstQuartile'
  | 'midpoint'
  | 'thirdQuartile'
  | 'complete'
  | 'mute'
  | 'unmute'
  | 'pause'
  | 'resume'
  | 'skip';

export interface VastMediaFile {
  url: string;
  type: string;
  delivery: string;
  width: number;
  height: number;
}

export interface VastTrackingMap {
  start: string[];
  firstQuartile: string[];
  midpoint: string[];
  thirdQuartile: string[];
  complete: string[];
  mute: string[];
  unmute: string[];
  pause: string[];
  resume: string[];
  skip: string[];
}

export interface ParsedVastDocument {
  kind: 'empty' | 'wrapper' | 'inline';
  vastAdTagUri: string | null;
  impressions: string[];
  errorUrls: string[];
  clickThrough: string | null;
  clickTracking: string[];
  tracking: VastTrackingMap;
  durationSeconds: number | null;
  skipOffsetSeconds: number | null;
  mediaFiles: VastMediaFile[];
}

export interface ResolvedVastAd {
  mediaFile: VastMediaFile;
  impressions: string[];
  errorUrls: string[];
  clickThrough: string | null;
  clickTracking: string[];
  tracking: VastTrackingMap;
  durationSeconds: number | null;
  skipOffsetSeconds: number | null;
}

function emptyTrackingMap(): VastTrackingMap {
  return {
    start: [],
    firstQuartile: [],
    midpoint: [],
    thirdQuartile: [],
    complete: [],
    mute: [],
    unmute: [],
    pause: [],
    resume: [],
    skip: [],
  };
}

export function decodeXmlText(raw: string): string {
  const cdataMatch = raw.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  const unwrapped = cdataMatch ? cdataMatch[1] : raw;
  return unwrapped
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function parseVastDurationSeconds(
  value: string | null | undefined,
  totalDurationSeconds?: number | null
): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (trimmed.endsWith('%')) {
    const pct = Number(trimmed.slice(0, -1));
    if (!Number.isFinite(pct) || pct < 0 || !totalDurationSeconds || totalDurationSeconds <= 0) {
      return null;
    }
    return Math.round((totalDurationSeconds * pct) / 100);
  }

  const parts = trimmed.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    if (Number.isFinite(h) && Number.isFinite(m) && Number.isFinite(s)) {
      return h * 3600 + m * 60 + s;
    }
  }

  const numeric = Number(trimmed);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : null;
}

function getAttr(attrString: string, name: string): string {
  const regex = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = attrString.match(regex);
  return match ? (match[1] ?? match[2] ?? '').trim() : '';
}

function extractTagUrls(xml: string, tagName: string): string[] {
  const urls: string[] = [];
  const regex = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const sanitized = sanitizeHttpUrl(decodeXmlText(match[1]));
    if (sanitized) urls.push(sanitized);
  }
  return urls;
}

export function parseVastXml(xmlText: string): ParsedVastDocument {
  const result: ParsedVastDocument = {
    kind: 'empty',
    vastAdTagUri: null,
    impressions: [],
    errorUrls: [],
    clickThrough: null,
    clickTracking: [],
    tracking: emptyTrackingMap(),
    durationSeconds: null,
    skipOffsetSeconds: null,
    mediaFiles: [],
  };

  if (!xmlText || typeof xmlText !== 'string') return result;

  const isWrapper = /<Wrapper\b/i.test(xmlText);
  const isInLine = /<InLine\b/i.test(xmlText);
  if (!isWrapper && !isInLine) {
    return result;
  }

  result.kind = isWrapper ? 'wrapper' : 'inline';
  result.impressions = extractTagUrls(xmlText, 'Impression');
  result.errorUrls = extractTagUrls(xmlText, 'Error');
  result.clickTracking = extractTagUrls(xmlText, 'ClickTracking');

  const vastTagMatches = extractTagUrls(xmlText, 'VASTAdTagURI');
  if (vastTagMatches.length > 0) {
    result.vastAdTagUri = vastTagMatches[0];
  }

  const clickThroughMatches = extractTagUrls(xmlText, 'ClickThrough');
  if (clickThroughMatches.length > 0) {
    result.clickThrough = clickThroughMatches[0];
  }

  const durationMatch = xmlText.match(/<Duration\b[^>]*>([\s\S]*?)<\/Duration>/i);
  if (durationMatch) {
    result.durationSeconds = parseVastDurationSeconds(decodeXmlText(durationMatch[1]));
  }

  const linearMatch = xmlText.match(/<Linear\b([^>]*)>/i);
  if (linearMatch) {
    const rawSkip = getAttr(linearMatch[1], 'skipoffset');
    if (rawSkip) {
      result.skipOffsetSeconds = parseVastDurationSeconds(rawSkip, result.durationSeconds);
    }
  }

  const trackingRegex = /<Tracking\b([^>]*)>([\s\S]*?)<\/Tracking>/gi;
  let trackMatch: RegExpExecArray | null;
  while ((trackMatch = trackingRegex.exec(xmlText)) !== null) {
    const eventName = getAttr(trackMatch[1], 'event') as VastTrackingEventName;
    if (eventName in result.tracking) {
      const url = sanitizeHttpUrl(decodeXmlText(trackMatch[2]));
      if (url) result.tracking[eventName].push(url);
    }
  }

  const mediaRegex = /<MediaFile\b([^>]*)>([\s\S]*?)<\/MediaFile>/gi;
  let mediaMatch: RegExpExecArray | null;
  while ((mediaMatch = mediaRegex.exec(xmlText)) !== null) {
    const attrs = mediaMatch[1];
    const url = sanitizeHttpUrl(decodeXmlText(mediaMatch[2]));
    if (!url) continue;
    const type = getAttr(attrs, 'type').toLowerCase() || 'video/mp4';
    const delivery = getAttr(attrs, 'delivery').toLowerCase() || 'progressive';
    const width = Number(getAttr(attrs, 'width')) || 0;
    const height = Number(getAttr(attrs, 'height')) || 0;
    result.mediaFiles.push({ url, type, delivery, width, height });
  }

  return result;
}

export function selectBestMediaFile(mediaFiles: VastMediaFile[]): VastMediaFile | null {
  if (!mediaFiles || mediaFiles.length === 0) return null;

  const playable = mediaFiles.filter((file) => {
    const t = file.type;
    return (
      t.includes('mp4') ||
      t.includes('webm') ||
      t.includes('ogg') ||
      file.url.toLowerCase().includes('.mp4') ||
      file.url.toLowerCase().includes('.webm')
    );
  });

  if (playable.length === 0) return null;

  const scored = [...playable].sort((a, b) => {
    const score = (f: VastMediaFile) => {
      let s = 0;
      if (f.type.includes('mp4')) s += 100;
      else if (f.type.includes('webm')) s += 80;
      if (f.delivery === 'progressive') s += 40;
      if (f.width > 0 && f.width <= 1280) s += 20;
      return s;
    };
    return score(b) - score(a);
  });

  return scored[0];
}

function dedupeUrls(urls: string[]): string[] {
  return Array.from(new Set(urls.filter(Boolean)));
}

export async function fetchVastXmlText(
  url: string,
  fetcher: typeof fetch = fetch
): Promise<string> {
  try {
    const res = await fetcher(url, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return '';
    return await res.text();
  } catch {
    // Fallback without credentials if a third-party VAST wrapper responds with ACAO: *
    try {
      const res = await fetcher(url, {
        method: 'GET',
        credentials: 'omit',
        cache: 'no-store',
      });
      if (!res.ok) return '';
      return await res.text();
    } catch {
      return '';
    }
  }
}

export async function resolveVastChain(
  tagUrl: string,
  fetcher: typeof fetch = fetch,
  maxDepth = 5
): Promise<ResolvedVastAd | null> {
  let currentUrl: string | null = sanitizeHttpUrl(tagUrl);
  const visited = new Set<string>();

  const impressions: string[] = [];
  const errorUrls: string[] = [];
  const clickTracking: string[] = [];
  const tracking = emptyTrackingMap();
  let clickThrough: string | null = null;
  let durationSeconds: number | null = null;
  let skipOffsetSeconds: number | null = null;

  for (let depth = 0; depth < maxDepth && currentUrl; depth++) {
    if (visited.has(currentUrl)) break;
    visited.add(currentUrl);

    const xml = await fetchVastXmlText(currentUrl, fetcher);
    if (!xml) return null;

    const parsed = parseVastXml(xml);
    impressions.push(...parsed.impressions);
    errorUrls.push(...parsed.errorUrls);
    clickTracking.push(...parsed.clickTracking);
    if (parsed.clickThrough) {
      clickThrough = parsed.clickThrough;
    }
    if (parsed.durationSeconds !== null) {
      durationSeconds = parsed.durationSeconds;
    }
    if (parsed.skipOffsetSeconds !== null) {
      skipOffsetSeconds = parsed.skipOffsetSeconds;
    }

    (Object.keys(tracking) as VastTrackingEventName[]).forEach((eventName) => {
      tracking[eventName].push(...parsed.tracking[eventName]);
    });

    if (parsed.kind === 'inline') {
      const mediaFile = selectBestMediaFile(parsed.mediaFiles);
      if (!mediaFile) return null;

      return {
        mediaFile,
        impressions: dedupeUrls(impressions),
        errorUrls: dedupeUrls(errorUrls),
        clickThrough,
        clickTracking: dedupeUrls(clickTracking),
        tracking: {
          start: dedupeUrls(tracking.start),
          firstQuartile: dedupeUrls(tracking.firstQuartile),
          midpoint: dedupeUrls(tracking.midpoint),
          thirdQuartile: dedupeUrls(tracking.thirdQuartile),
          complete: dedupeUrls(tracking.complete),
          mute: dedupeUrls(tracking.mute),
          unmute: dedupeUrls(tracking.unmute),
          pause: dedupeUrls(tracking.pause),
          resume: dedupeUrls(tracking.resume),
          skip: dedupeUrls(tracking.skip),
        },
        durationSeconds,
        skipOffsetSeconds,
      };
    }

    if (parsed.kind === 'wrapper' && parsed.vastAdTagUri) {
      currentUrl = parsed.vastAdTagUri;
      continue;
    }

    return null;
  }

  return null;
}
