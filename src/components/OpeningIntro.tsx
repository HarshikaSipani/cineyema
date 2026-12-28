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

function PopcornBagSvg({ flipped = false }: { flipped?: boolean }) {
  return (
    <svg
      viewBox="0 0 160 185"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={flipped ? { transform: "scaleX(-1)" } : undefined}
    >
      {/* 3D Side depth panel */}
      <path
        d="M126 38 L146 24 L132 152 L112 170 Z"
        fill="#530E1D"
      />
      <path d="M133 33 L121 162 L127 157 L139 29 Z" fill="#E9E2D5" opacity="0.88" />
      <path d="M141 28 L129 154 L133 151 L145 25 Z" fill="#A52A43" />

      {/* Warm kraft cardboard interior */}
      <path
        d="M18 36 Q34 16 52 30 Q72 10 92 28 Q112 12 132 28 L126 48 L22 48 Z"
        fill="#7A4F2B"
      />
      <path
        d="M26 40 Q46 24 66 36 Q88 20 112 36 L124 52 L24 52 Z"
        fill="#4D2E16"
      />

      {/* Front red & white scalloped cinema bag */}
      <path
        d="M14 44 Q28 28 42 44 Q56 28 70 44 Q84 28 98 44 Q112 28 126 44 L112 170 L28 170 Z"
        fill="#F8F4EC"
      />
      {/* Crisp vertical crimson stripes */}
      <path d="M24 38 L36 170 L50 170 L40 42 Z" fill="#B22238" />
      <path d="M54 37 L62 170 L76 170 L70 42 Z" fill="#B22238" />
      <path d="M84 37 L88 170 L102 170 L100 42 Z" fill="#B22238" />
      <path d="M114 38 L108 170 L112 170 L126 44 Z" fill="#7D1528" />

      {/* Subtle shadow & champagne gold band */}
      <path
        d="M22 104 L119 104 L116 126 L25 126 Z"
        fill="#111113"
        opacity="0.92"
      />
      <path d="M22 104 L119 104 L119 106 L22 106 Z" fill="#D6B477" />
      <path d="M25 124 L116 124 L116 126 L25 126 Z" fill="#D6B477" />
      <text
        x="70"
        y="119"
        textAnchor="middle"
        fill="#D6B477"
        fontSize="10"
        fontWeight="700"
        letterSpacing="2.4"
        fontFamily="Cinzel, Georgia, serif"
      >
        CINEMA
      </text>

      {/* Top lip highlight */}
      <path
        d="M14 44 Q28 28 42 44 Q56 28 70 44 Q84 28 98 44 Q112 28 126 44"
        stroke="#D6B477"
        strokeWidth="1.5"
        strokeOpacity="0.65"
        fill="none"
      />
    </svg>
  );
}

function PopcornKernelSvg({ variant }: { variant: number }) {
  const butter = variant % 2 === 0 ? "#F2D27E" : "#E6B95C";
  const cream = variant % 3 === 0 ? "#FFF9EB" : "#FAF0D7";
  return (
    <svg viewBox="0 0 38 38" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="13" cy="14" r="8" fill={cream} />
      <circle cx="24" cy="13" r="7.5" fill="#FFFDF5" />
      <circle cx="19" cy="23" r="8.5" fill={butter} />
      <circle cx="12" cy="23" r="6" fill="#E3B65B" />
      <circle cx="26" cy="22" r="6" fill={cream} />
      <circle cx="19" cy="16" r="4.5" fill="#D6B477" opacity="0.6" />
      <circle cx="23" cy="11" r="2.2" fill="#FFFFFF" opacity="0.75" />
    </svg>
  );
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
  const leftBagRef = useRef<HTMLDivElement | null>(null);
  const rightBagRef = useRef<HTMLDivElement | null>(null);
  const popcornLayerRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<{ kill: () => void } | null>(null);

  // 24 kernels bursting from the left bag + 24 from the right bag AFTER the curtains fully open
  const kernels = useRef(
    Array.from({ length: 48 }, (_, i) => {
      const side: "left" | "right" = i < 24 ? "left" : "right";
      const idx = i % 24;
      const spread = idx / 23; // 0..1
      const dir = side === "left" ? 1 : -1;
      return {
        id: i,
        side,
        dx: dir * (40 + spread * 430 + ((idx * 41) % 70 - 30)),
        peakY: -220 - ((idx * 53) % 280),
        endY: 180 + ((idx * 37) % 150),
        rot: dir * (260 + ((idx * 79) % 420)),
        scale: 0.65 + ((idx * 23) % 62) / 100,
        delay: 2.32 + (idx % 5) * 0.032,
      };
    })
  ).current;

  const sparks = useRef(
    Array.from({ length: 20 }, (_, i) => {
      const side: "left" | "right" = i < 10 ? "left" : "right";
      const idx = i % 10;
      const dir = side === "left" ? 1 : -1;
      return {
        id: i,
        side,
        dx: dir * (50 + idx * 38),
        dy: -160 - ((idx * 43) % 200),
        delay: 2.3 + (idx % 4) * 0.025,
      };
    })
  ).current;

  useEffect(() => {
    if (!visible) return;
    const gsap = (window as unknown as { gsap?: GsapLike }).gsap;

    if (!gsap) {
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
      .set(intro, { pointerEvents: "none" }, 4.25)
      .to(logoStage, { opacity: 0, scale: 1.03, duration: 0.55, ease: "power2.inOut" }, 4.3)
      .to(intro, { autoAlpha: 0, duration: 0.65, ease: "power2.inOut" }, 4.38);

    // AFTER curtains are open (~2.0s), both popcorn bags pop up, squash, and explode with popcorn!
    if (leftBagRef.current) {
      gsap.set(leftBagRef.current, { opacity: 0, y: 120, rotation: 6, scaleX: 0.85, scaleY: 0.85 });
      tl.to(
        leftBagRef.current,
        { opacity: 1, y: 0, rotation: 24, scaleX: 1, scaleY: 1, duration: 0.36, ease: "back.out(1.7)" },
        1.98
      )
        .to(
          leftBagRef.current,
          { scaleX: 1.12, scaleY: 0.86, rotation: 34, duration: 0.12, ease: "power2.in" },
          2.24
        )
        .to(
          leftBagRef.current,
          { scaleX: 0.96, scaleY: 1.08, rotation: 42, y: -12, duration: 0.22, ease: "back.out(2.2)" },
          2.36
        )
        .to(
          leftBagRef.current,
          { scaleX: 1, scaleY: 1, rotation: 36, y: 0, duration: 0.35, ease: "power2.out" },
          2.6
        )
        .to(
          leftBagRef.current,
          { opacity: 0, y: 60, duration: 0.5, ease: "power2.in" },
          3.95
        );
    }

    if (rightBagRef.current) {
      gsap.set(rightBagRef.current, { opacity: 0, y: 120, rotation: -6, scaleX: 0.85, scaleY: 0.85 });
      tl.to(
        rightBagRef.current,
        { opacity: 1, y: 0, rotation: -24, scaleX: 1, scaleY: 1, duration: 0.36, ease: "back.out(1.7)" },
        1.98
      )
        .to(
          rightBagRef.current,
          { scaleX: 1.12, scaleY: 0.86, rotation: -34, duration: 0.12, ease: "power2.in" },
          2.24
        )
        .to(
          rightBagRef.current,
          { scaleX: 0.96, scaleY: 1.08, rotation: -42, y: -12, duration: 0.22, ease: "back.out(2.2)" },
          2.36
        )
        .to(
          rightBagRef.current,
          { scaleX: 1, scaleY: 1, rotation: -36, y: 0, duration: 0.35, ease: "power2.out" },
          2.6
        )
        .to(
          rightBagRef.current,
          { opacity: 0, y: 60, duration: 0.5, ease: "power2.in" },
          3.95
        );
    }

    // Explosive popcorn fountain bursting directly out of both bags after curtains open
    if (popcornLayerRef.current) {
      const nodes = popcornLayerRef.current.querySelectorAll(".cinma-popcorn-kernel");
      nodes.forEach((node, idx) => {
        const k = kernels[idx];
        if (!k) return;
        gsap.set(node, { x: 0, y: 0, opacity: 0, rotation: 0, scale: 0.2 });
        tl.to(
          node,
          {
            opacity: 1,
            scale: k.scale,
            x: k.dx * 0.55,
            y: k.peakY,
            rotation: k.rot * 0.5,
            duration: 0.52,
            ease: "power3.out",
          },
          k.delay
        ).to(
          node,
          {
            x: k.dx,
            y: k.endY,
            rotation: k.rot,
            opacity: 0,
            duration: 1.25,
            ease: "power1.in",
          },
          k.delay + 0.48
        );
      });

      const sparkNodes = popcornLayerRef.current.querySelectorAll(".cinma-popcorn-spark");
      sparkNodes.forEach((node, idx) => {
        const sp = sparks[idx];
        if (!sp) return;
        gsap.set(node, { x: 0, y: 0, opacity: 0, scale: 0.3 });
        tl.to(
          node,
          {
            opacity: 0.95,
            scale: 1.4,
            x: sp.dx,
            y: sp.dy,
            duration: 0.55,
            ease: "power3.out",
          },
          sp.delay
        ).to(
          node,
          { opacity: 0, scale: 0.2, duration: 0.5, ease: "power2.in" },
          sp.delay + 0.45
        );
      });
    }

    tlRef.current = tl;
    return () => {
      tl.kill();
    };
  }, [visible, kernels, sparks]);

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

      {/* Symmetrical Red & White Popcorn Bags Bursting Out as Curtains Part */}
      <div ref={popcornLayerRef} className="cinma-popcorn-layer" aria-hidden="true">
        <div ref={leftBagRef} className="cinma-popcorn-bag-wrap cinma-popcorn-bag-wrap--left">
          <PopcornBagSvg />
        </div>
        <div ref={rightBagRef} className="cinma-popcorn-bag-wrap cinma-popcorn-bag-wrap--right">
          <PopcornBagSvg flipped />
        </div>

        {kernels.map((k) => (
          <div
            key={k.id}
            className={`cinma-popcorn-kernel cinma-popcorn-kernel--${k.side}`}
          >
            <PopcornKernelSvg variant={k.id} />
          </div>
        ))}
        {sparks.map((sp) => (
          <div
            key={`sp-${sp.id}`}
            className={`cinma-popcorn-spark cinma-popcorn-spark--${sp.side}`}
          />
        ))}
      </div>

      <button type="button" onClick={handleSkip} className="cinma-skip-btn">
        Skip Intro
      </button>
    </div>
  );
}
