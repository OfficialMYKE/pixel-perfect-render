import { useEffect, useRef, useState } from "react";
import cityVideo from "@/assets/city-opens.mp4.asset.json";

interface CityVideoHeroProps {
  videoSrc?: string;
  title: string;
  tagline: string;
  scrollHint: string;
  className?: string;
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** Full reveal time in ms — the video advances on its own, scroll only nudges it. */
const AUTO_MS = 13000;
/** How much of the reveal a full scroll-through can add (diluted, never dominant). */
const SCROLL_WEIGHT = 0.4;
/** Smoothing factor: lower = softer, more dissolved motion. */
const EASE = 0.06;

/** Auto-playing reveal: the video runs by itself, scroll adds a soft, diluted nudge. */
export default function CityVideoHero({ videoSrc = cityVideo.url, title, tagline, scrollHint, className = "" }: CityVideoHeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const taglineRef = useRef<HTMLParagraphElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const section = sectionRef.current;
    if (!video || !section) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let duration = 0;
    let auto = 0;
    let current = 0;
    let frameId = 0;
    let last = 0;
    let seeking = false;
    let failed = false;
    let started = false;
    let wasAtTop = true;

    const headerHeight = () => document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
    const atTop = () => section.getBoundingClientRect().top >= headerHeight() - 2;

    const loaded = () => {
      duration = Number.isFinite(video.duration) ? video.duration : 0;
      video.pause();
      setReady(true);
      if (reduced) {
        auto = 1;
        video.currentTime = duration * 0.92;
      }
    };
    const error = () => { failed = true; setReady(false); };
    const seeked = () => { seeking = false; };

    video.addEventListener("loadeddata", loaded);
    video.addEventListener("error", error);
    video.addEventListener("seeked", seeked);
    if (video.readyState >= 2) loaded();
    else video.play().then(() => video.pause()).catch(() => undefined);

    const frame = (now: number) => {
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;

      // Replay only when the hero comes back to the top after having been left.
      const top = atTop();
      if (!wasAtTop && top && auto > 0.05) auto = 0;
      wasAtTop = top;

      if (!reduced && !failed && auto < 1) {
        auto = clamp(auto + dt / AUTO_MS);
        if (auto > 0) started = true;
      }

      // Scroll contributes a diluted nudge, never the whole reveal.
      const rect = section.getBoundingClientRect();
      const scrolled = headerHeight() - rect.top;
      const nudge = clamp(scrolled / (window.innerHeight * 1.2)) * SCROLL_WEIGHT;
      const target = reduced ? 1 : clamp(auto + nudge);

      current += (target - current) * EASE;
      if (Math.abs(target - current) < 0.0008) current = target;

      if (duration > 0 && !seeking && Math.abs(video.currentTime - current * Math.max(0, duration - 0.04)) > 0.05) {
        seeking = true;
        video.currentTime = current * Math.max(0, duration - 0.04);
      }

      // Dissolve: soft while the title leaves, sharp while the city plays.
      const dissolve = (1 - clamp(current / 0.3)) * 6 + clamp((current - 0.8) / 0.2) * 3;
      video.style.transform = `scale(${1 + current * 0.06})`;
      video.style.filter = `blur(${dissolve}px)`;

      const a = 1 - clamp((current - 0.15) / 0.3);
      if (titleRef.current) {
        titleRef.current.style.opacity = String(a);
        titleRef.current.style.transform = `translateY(${(1 - a) * -24}px) scale(${0.96 + a * 0.04})`;
        titleRef.current.style.filter = `blur(${(1 - a) * 10}px)`;
      }
      const b = clamp((current - 0.72) / 0.23);
      if (taglineRef.current) {
        taglineRef.current.style.opacity = String(b);
        taglineRef.current.style.transform = `translateY(${(1 - b) * 20}px) scale(${0.97 + b * 0.03})`;
        taglineRef.current.style.filter = `blur(${(1 - b) * 8}px)`;
      }
      if (hintRef.current) hintRef.current.style.opacity = started ? "0" : "1";
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${current})`;

      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(frameId);
      video.removeEventListener("loadeddata", loaded);
      video.removeEventListener("error", error);
      video.removeEventListener("seeked", seeked);
    };
  }, [videoSrc]);

  return (
    <section ref={sectionRef} className={`city-hero ${className}`} data-ready={ready} aria-label={title}>
      <video ref={videoRef} src={videoSrc} muted playsInline preload="auto" className="city-hero__video" />
      <div className="city-hero__shade" />
      <h1 ref={titleRef} className="city-hero__title">{title}</h1>
      <p ref={taglineRef} className="city-hero__tagline">{tagline}</p>
      <div ref={hintRef} className="city-hero__hint"><span>{scrollHint}</span><svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M7 1 L7 17 M2 12 L7 17 L12 12" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
      <div className="city-hero__track"><div ref={progressRef} className="city-hero__progress" /></div>
    </section>
  );
}
