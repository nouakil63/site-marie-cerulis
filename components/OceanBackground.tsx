"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useSiteContent } from "@/components/SiteEditor";
import { contentValue } from "@/lib/site-content";

export default function OceanBackground() {
  const content = useSiteContent();
  const photoMode = contentValue(content, "welcome", "backgroundMode") === "photo";
  const poster = contentValue(content, "welcome", "background");
  const videoRef = useRef<HTMLVideoElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean };
    }).connection;
    const syncPreference = () => {
      if (preference.matches || connection?.saveData) {
        videoRef.current?.pause();
        setEnabled(false);
      } else {
        setEnabled(true);
      }
    };
    syncPreference();
    preference.addEventListener("change", syncPreference);
    return () => preference.removeEventListener("change", syncPreference);
  }, []);

  async function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    // A deliberate play request may override reduced motion or data saving.
    if (!enabled) {
      video.src = "/videos/ocean-waves.mp4";
      setEnabled(true);
    }
    try {
      await video.play();
    } catch {
      setPlaying(false);
    }
  }

  return (
    <>
      <div className="welcome-backdrop" aria-hidden="true">
        <div className="welcome-backdrop-frame">
          <img
            src={poster}
            alt=""
            fetchPriority="high"
          />
          <video
            ref={videoRef}
            src={enabled && !photoMode ? "/videos/ocean-waves.mp4" : undefined}
            poster={poster}
            autoPlay={enabled && !photoMode}
            muted
            loop
            playsInline
            preload="none"
            tabIndex={-1}
            onPlaying={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={() => setUnavailable(true)}
            hidden={unavailable || photoMode}
          />
          <div className="welcome-tint" />
        </div>
      </div>
      {!unavailable && !photoMode && (
        <button
          type="button"
          className="welcome-motion"
          onClick={togglePlayback}
          aria-label={playing ? "Mettre la vidéo de vagues en pause" : "Lire la vidéo de vagues"}
        >
          {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          <span>{playing ? "Mettre en pause" : "Animer les vagues"}</span>
        </button>
      )}
    </>
  );
}
