'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { VAST_TAG_URL } from '@/lib/ad-scripts';
import { resolveVastChain, type ResolvedVastAd, type VastTrackingEventName } from '@/lib/vast-utils';

function fireTrackingUrls(urls: string[]) {
  if (!urls || urls.length === 0) return;
  for (const url of urls) {
    try {
      if (typeof Image !== 'undefined') {
        const img = new Image();
        img.referrerPolicy = 'no-referrer-when-downgrade';
        img.src = url;
      } else {
        fetch(url, { mode: 'no-cors', keepalive: true }).catch(() => {});
      }
    } catch {
      // Ignore beacon errors
    }
  }
}

interface VastVideoAdProps {
  vastTagUrl?: string;
  className?: string;
}

export default function VastVideoAd({
  vastTagUrl = VAST_TAG_URL,
  className = '',
}: VastVideoAdProps) {
  const [ad, setAd] = useState<ResolvedVastAd | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [muted, setMuted] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const firedEventsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    firedEventsRef.current = new Set();

    resolveVastChain(vastTagUrl)
      .then((resolved) => {
        if (!active || !resolved) return;
        setAd(resolved);
        setDismissed(false);
        setElapsedSeconds(0);
      })
      .catch(() => {
        // Stay hidden if VAST request is blocked or empty
      });

    return () => {
      active = false;
    };
  }, [vastTagUrl]);

  const fireOnce = (key: string, urls: string[]) => {
    if (firedEventsRef.current.has(key)) return;
    firedEventsRef.current.add(key);
    fireTrackingUrls(urls);
  };

  const trackEvent = (event: VastTrackingEventName, once = true) => {
    if (!ad) return;
    const urls = ad.tracking[event];
    if (once) {
      fireOnce(`track:${event}`, urls);
    } else {
      fireTrackingUrls(urls);
    }
  };

  if (!ad || dismissed) {
    return null;
  }

  const skipAfter = ad.skipOffsetSeconds ?? 5;
  const remainingSkip = Math.max(0, Math.ceil(skipAfter - elapsedSeconds));
  const canSkip = remainingSkip === 0;

  const handlePlaying = () => {
    fireOnce('impression', ad.impressions);
    trackEvent('start', true);
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const current = video.currentTime || 0;
    const duration =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : ad.durationSeconds || 0;

    setElapsedSeconds(current);

    if (duration > 0) {
      const ratio = current / duration;
      if (ratio >= 0.25) trackEvent('firstQuartile', true);
      if (ratio >= 0.5) trackEvent('midpoint', true);
      if (ratio >= 0.75) trackEvent('thirdQuartile', true);
    }
  };

  const handleEnded = () => {
    trackEvent('complete', true);
    setDismissed(true);
  };

  const handleMediaError = () => {
    fireOnce('error', ad.errorUrls);
    setDismissed(true);
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
    trackEvent(nextMuted ? 'mute' : 'unmute', false);
  };

  const handleSkip = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canSkip) return;
    trackEvent('skip', true);
    setDismissed(true);
  };

  const handleAdClick = () => {
    fireTrackingUrls(ad.clickTracking);
    if (ad.clickThrough) {
      window.open(ad.clickThrough, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      className={`w-full max-w-xl mx-auto bg-[#040a16] border border-[#1a2f59] rounded-xl overflow-hidden ${className}`}
      data-vast-zone="6128034"
    >
      <div className="relative aspect-video bg-black">
        <video
          ref={videoRef}
          src={ad.mediaFile.url}
          autoPlay
          muted={muted}
          playsInline
          preload="metadata"
          onPlaying={handlePlaying}
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded}
          onError={handleMediaError}
          onClick={handleAdClick}
          className={`w-full h-full object-contain ${ad.clickThrough ? 'cursor-pointer' : ''}`}
        />

        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#081226]/85 border border-[#1d3461] text-[11px] font-medium text-slate-200 pointer-events-none">
          Ad
        </div>

        <div className="absolute top-2.5 right-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute video ad' : 'Mute video ad'}
            className="w-8 h-8 rounded-lg bg-[#081226]/85 border border-[#1d3461] text-slate-200 hover:text-white flex items-center justify-center transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleSkip}
            disabled={!canSkip}
            className="h-8 px-2.5 rounded-lg bg-[#081226]/85 border border-[#1d3461] text-xs font-medium text-white disabled:text-slate-300 disabled:opacity-80 inline-flex items-center gap-1 transition-colors"
          >
            {canSkip ? (
              <>
                <span>Skip</span>
                <X className="w-3.5 h-3.5" />
              </>
            ) : (
              <span className="tabular-nums">Skip in {remainingSkip}s</span>
            )}
          </button>
        </div>

        {ad.clickThrough && (
          <button
            type="button"
            onClick={handleAdClick}
            className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-lg bg-[#081226]/90 border border-[#2a4a87] text-xs font-medium text-white hover:bg-[#13254a] transition-colors"
          >
            Learn More
          </button>
        )}
      </div>
    </div>
  );
}
