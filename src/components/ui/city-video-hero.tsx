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

/** Scroll-scrub reveal, with an exit into the store and reverse re-entry. */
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
    let target = 0;
    let current = 0;
    let frameId = 0;
    let locked = false;
    let lockY = 0;
    let touchY = 0;
    let previousY = window.scrollY;
    let seeking = false;
    let failed = false;
    let started = false;
    let previousBody: string | null = null;
    const headerHeight = () => document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
    const atHero = () => section.getBoundingClientRect().top >= headerHeight() - 2 && section.getBoundingClientRect().top <= headerHeight() + 2;
    const lock = () => {
      if (locked || reduced || failed || duration <= 0) return;
      lockY = window.scrollY;
      previousBody = document.body.getAttribute("style");
      Object.assign(document.body.style, { position: "fixed", top: `-${lockY}px`, left: "0", right: "0", width: "100%", overscrollBehavior: "none" });
      locked = true;
    }
    const unlock = () => {
      if (!locked) return;
      locked = false;
      if (previousBody === null) document.body.removeAttribute("style");
      else document.body.setAttribute("style", previousBody);
      window.scrollTo(0, lockY);
      previousY = lockY;
    }
    const loaded = () => {
      duration = Number.isFinite(video.duration) ? video.duration : 0;
      video.pause();
      setReady(true);
      if (reduced) {
        video.currentTime = duration * 0.92;
        return;
      }
      if (atHero()) lock();
    };
    const error = () => { failed = true; setReady(false); unlock(); };
    const seeked = () => { seeking = false; };
    video.addEventListener("loadeddata", loaded);
    video.addEventListener("error", error);
    video.addEventListener("seeked", seeked);
    if (video.readyState >= 2) loaded();
    else video.play().then(() => video.pause()).catch(() => undefined);

    const delta = (amount: number) => {
      if (!locked) return false;
      if (amount > 0 && target >= 1 && current > 0.985) { unlock(); return false; }
      target = clamp(target + amount / 3200);
      if (target > 0) started = true;
      return true;
    }
    const excluded = (event: Event) => event.target instanceof Element && Boolean(event.target.closest("header, button, a, input, select, textarea, [role=dialog], .ck"));
    const wheel = (event: WheelEvent) => {
      if (excluded(event)) return;
      const amount = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1);
      if (delta(amount)) event.preventDefault();
    };
    const touchStart = (event: TouchEvent) => { touchY = event.touches[0]?.clientY ?? 0; };
    const touchMove = (event: TouchEvent) => {
      if (excluded(event)) return;
      const y = event.touches[0]?.clientY ?? touchY;
      const amount = touchY - y;
      touchY = y;
      if (delta(amount)) event.preventDefault();
    };
    const key = (event: KeyboardEvent) => {
      if (excluded(event)) return;
      const amount = event.key === "ArrowDown" ? 100 : event.key === "ArrowUp" ? -100 : event.key === "PageDown" || event.key === " " ? 600 : event.key === "PageUp" ? -600 : 0;
      if (amount && delta(amount)) event.preventDefault();
      if (event.key === "Escape") unlock();
    };
    const scroll = () => {
      const y = window.scrollY;
      if (!locked && y < previousY && section.getBoundingClientRect().top >= headerHeight() - 2 && section.getBoundingClientRect().bottom > headerHeight()) lock();
      previousY = y;
    };
    const frame = () => {
      current += (target - current) * 0.18;
      if (duration > 0 && !seeking && Math.abs(video.currentTime - current * Math.max(0, duration - 0.04)) > 0.025) {
        seeking = true;
        video.currentTime = current * Math.max(0, duration - 0.04);
      }
      video.style.transform = `scale(${1 + current * 0.06})`;
      const a = 1 - clamp(current / 0.35);
      if (titleRef.current) {
        titleRef.current.style.opacity = String(a);
        titleRef.current.style.transform = `translateY(${(1 - a) * -24}px) scale(${0.96 + a * 0.04})`;
        titleRef.current.style.filter = `blur(${(1 - a) * 10}px)`;
      }
      const b = clamp((current - 0.82) / 0.18);
      if (taglineRef.current) {
        taglineRef.current.style.opacity = String(b);
        taglineRef.current.style.transform = `translateY(${(1 - b) * 20}px) scale(${0.97 + b * 0.03})`;
        taglineRef.current.style.filter = `blur(${(1 - b) * 8}px)`;
      }
      if (hintRef.current) hintRef.current.style.opacity = started ? "0" : "1";
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${current})`;
      frameId = requestAnimationFrame(frame);
    }
    if (!reduced) frameId = requestAnimationFrame(frame);
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: false });
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      cancelAnimationFrame(frameId);
      video.removeEventListener("loadeddata", loaded);
      video.removeEventListener("error", error);
      video.removeEventListener("seeked", seeked);
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll);
      unlock();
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
