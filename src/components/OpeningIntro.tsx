import { useEffect, useRef, useState } from "react";
import "./OpeningIntro.css";

interface GsapLike {
  set: (target: unknown, vars: Record<string, unknown>) => void;
  to: (target: unknown, vars: Record<string, unknown>) => void;
  timeline: (vars?: Record<string, unknown>) => {
    to: (target: unknown, vars: Record<string, unknown>, position?: number) => ReturnType<GsapLike["timeline"]>;
    set: (target: unknown, vars: Record<string, unknown>, position?: number) => ReturnType<GsapLike["timeline"]>;
    kill: () => void;
  };
}

export function OpeningIntro() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const introRef = useRef<HTMLDivElement | null>(null);
  const stageGlowRef = useRef<HTMLDivElement | null>(null);
  const seamGlowRef = useRef<HTMLDivElement | null>(null);
  const leftCurtainRef = useRef<HTMLDivElement | null>(null);
  const rightCurtainRef = useRef<HTMLDivElement | null>(null);
  const logoStageRef = useRef<HTMLDivElement | null>(null);
  const eyeSvgRef = useRef<SVGSVGElement | null>(null);
  const lightSweepRef = useRef<HTMLDivElement | null>(null);
  const taglineRef = useRef<HTMLParagraphElement | null>(null);
  const tlRef = useRef<{ kill: () => void } | null>(null);

  useEffect(() => {
    if (!visible) return;
    const gsap = (window as unknown as { gsap?: GsapLike }).gsap;

    if (!gsap) {
      // Fallback if offline / CDN blocked
      const timer = window.setTimeout(() => setVisible(false), 1800);
      return () => window.clearTimeout(timer);
    }

    const intro = introRef.current;
    const stageGlow = stageGlowRef.current;
    const seamGlow = seamGlowRef.current;
    const leftCurtain = leftCurtainRef.current;
    const rightCurtain = rightCurtainRef.current;
    const logoStage = logoStageRef.current;
    const eyeSvg = eyeSvgRef.current;
    const lightSweep = lightSweepRef.current;
    const tagline = taglineRef.current;

    if (
      !intro ||
      !stageGlow ||
      !seamGlow ||
      !leftCurtain ||
      !rightCurtain ||
      !logoStage ||
      !eyeSvg ||
      !lightSweep ||
      !tagline
    ) {
      return;
    }

    gsap.set(intro, { autoAlpha: 1, pointerEvents: "auto" });
    gsap.set(stageGlow, { opacity: 0, scale: 0.85 });
    gsap.set(seamGlow, { opacity: 0 });
    gsap.set([leftCurtain, rightCurtain], { xPercent: 0, scaleX: 1 });
    gsap.set(logoStage, { opacity: 0, scale: 0.95 });
    gsap.set(eyeSvg, { scale: 0.9 });
    gsap.set(lightSweep, { xPercent: -90, opacity: 0 });
    gsap.set(tagline, { opacity: 0, y: 8 });

    const tl = gsap.timeline({
      onComplete: () => setVisible(false),
    });

    tl.to(seamGlow, { opacity: 0.85, duration: 0.65, ease: "power2.out" }, 0.1)
      .to(stageGlow, { opacity: 1, scale: 1, duration: 1.3, ease: "power2.out" }, 0.2)
      .to(leftCurtain, { xPercent: -102, scaleX: 0.86, duration: 1.75, ease: "power3.inOut" }, 0.55)
      .to(rightCurtain, { xPercent: 102, scaleX: 0.86, duration: 1.75, ease: "power3.inOut" }, 0.55)
      .to(seamGlow, { opacity: 0, duration: 0.8, ease: "power2.out" }, 0.95)
      .to(logoStage, { opacity: 1, scale: 1, duration: 1.0, ease: "power2.out" }, 1.0)
      .to(eyeSvg, { scale: 1, duration: 0.95, ease: "power2.out" }, 1.05)
      .to(
        lightSweep,
        {
          xPercent: 210,
          duration: 1.05,
          ease: "power2.inOut",
          keyframes: [
            { opacity: 0.95, duration: 0.45 },
            { opacity: 0, duration: 0.6 },
          ],
        },
        1.6
      )
      .to(tagline, { opacity: 0.92, y: 0, duration: 0.65, ease: "power2.out" }, 1.85)
      .set(intro, { pointerEvents: "none" }, 3.3)
      .to(logoStage, { opacity: 0, scale: 1.03, duration: 0.55, ease: "power2.inOut" }, 3.35)
      .to(intro, { autoAlpha: 0, duration: 0.65, ease: "power2.inOut" }, 3.42);

    tlRef.current = tl;
    return () => {
      tl.kill();
    };
  }, [visible]);

  const handleSkip = () => {
    tlRef.current?.kill();
    const gsap = (window as unknown as { gsap?: GsapLike }).gsap;
    if (gsap && introRef.current) {
      gsap.set(introRef.current, { pointerEvents: "none" });
      gsap.to(introRef.current, {
        autoAlpha: 0,
        duration: 0.35,
        ease: "power2.out",
        onComplete: () => setVisible(false),
      });
    } else {
      setVisible(false);
    }
  };

  if (!visible) return null;

  return (
    <div
      ref={introRef}
      className="cinma-intro"
      role="dialog"
      aria-modal="true"
      aria-label="CinEyeMa opening intro"
    >
      <div ref={stageGlowRef} className="cinma-stage-glow" />
      <div ref={seamGlowRef} className="cinma-center-seam-glow" />

      <div ref={logoStageRef} className="cinma-logo-stage">
        <div className="cinma-logo-wrapper">
          <div className="cinma-wordmark">
            <span>CIN</span>
            <svg
              ref={eyeSvgRef}
              className="cinma-eye-svg"
              viewBox="0 0 110 74"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <ellipse cx="55" cy="37" rx="53" ry="35" fill="#1B1B1E" />
              <path d="M15 37C27 16 83 16 95 37C83 58 27 58 15 37Z" fill="#A52A43" />
              <circle cx="55" cy="37" r="18.5" fill="#D6B477" />
              <circle cx="55" cy="37" r="7.5" fill="#111113" />
              <circle cx="63.5" cy="30" r="2.3" fill="#F4EFE7" />
            </svg>
            <span>MA</span>
          </div>
          <div ref={lightSweepRef} className="cinma-light-sweep" />
        </div>
        <p ref={taglineRef} className="cinma-tagline">
          Book Your Seat
        </p>
      </div>

      <div className="cinma-curtains">
        <div ref={leftCurtainRef} className="cinma-curtain cinma-curtain--left" />
        <div ref={rightCurtainRef} className="cinma-curtain cinma-curtain--right" />
      </div>

      <button type="button" onClick={handleSkip} className="cinma-skip-btn">
        Skip Intro
      </button>
    </div>
  );
}
