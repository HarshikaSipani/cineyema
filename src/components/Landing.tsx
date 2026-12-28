import {
  ArrowUpRight,
  Eye,
  Headphones,
  Lock,
  Sparkles,
  Star,
  Accessibility,
  Volume2,
} from "lucide-react";
import { Logo } from "./Logo.tsx";
import { useStore } from "../store.ts";

const PROBLEMS = [
  {
    num: "01",
    title: "Hidden sightlines & acoustics",
    body: "Flat dots never show whether a pillar blocks the screen, how steeply you tilt your neck, or how close you sit to a loud speaker.",
  },
  {
    num: "02",
    title: "Invisible steps & barriers",
    body: "Standard grids hide how many steps lie between the entrance and your row, leaving wheelchair users and older visitors guessing.",
  },
  {
    num: "03",
    title: "Visual-only booking walls",
    body: "Static seat maps lock out blind and low-vision moviegoers who deserve clear spoken and structured descriptions before paying.",
  },
];

export function Landing() {
  const setPage = useStore((s) => s.setPage);

  return (
    <div className="min-h-screen w-full bg-[#111113] text-[#F4EFE7] flex flex-col selection:bg-[#A52A43] selection:text-[#F4EFE7]">
      {/* Full-Width Sharp Architectural Top Navigation */}
      <header className="sticky top-0 z-30 w-full bg-[#111113]/92 backdrop-blur-md border-b border-[#D6B477]/20">
        <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 h-18 flex items-center justify-between gap-6">
          <a href="#top" className="inline-flex items-center">
            <Logo variant="dark" className="text-2xl" />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-10 text-sm font-medium uppercase tracking-[0.14em] text-[#89858A]"
          >
            <button
              type="button"
              onClick={() => setPage("hall", false)}
              className="hover:text-[#F4EFE7] transition-colors cursor-pointer"
            >
              Explore Theatre
            </button>
            <button
              type="button"
              onClick={() => setPage("concert", false)}
              className="hover:text-[#D6B477] transition-colors cursor-pointer"
            >
              Concert Arena
            </button>
            <a href="#accessibility" className="hover:text-[#F4EFE7] transition-colors">
              Accessibility
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setPage("hall", false)}
            className="min-h-[44px] px-6 rounded-none bg-[#6D1528] hover:bg-[#A52A43] border border-[#D6B477]/40 text-[#F4EFE7] text-sm font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
          >
            Get Started
          </button>
        </div>
      </header>

      <main id="top" className="flex-1 w-full">
        {/* Full-Width Widescreen Editorial Hero */}
        <section className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 pt-16 pb-14 text-center space-y-7">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.26em] text-[#D6B477] bg-[#1A171B] border border-[#D6B477]/35 rounded-none px-5 py-2">
            Know the space before you enter it
          </p>

          <h1 className="text-5xl sm:text-6xl lg:text-8xl font-bold tracking-tight leading-[1.02] text-[#F4EFE7] max-w-5xl mx-auto">
            Your cinema. Your comfort.{" "}
            <span className="text-[#D6B477] italic font-serif">Your way.</span>
          </h1>

          <p className="text-lg sm:text-xl lg:text-2xl text-[#89858A] max-w-3xl mx-auto">
            Explore every seat before you book, in the way that works for you.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
            <button
              type="button"
              onClick={() => setPage("hall", false)}
              className="min-h-[64px] px-14 rounded-none bg-[#6D1528] hover:bg-[#A52A43] border border-[#D6B477]/50 text-[#F4EFE7] font-semibold text-lg uppercase tracking-[0.16em] inline-flex items-center gap-3 transition-all cursor-pointer shadow-[0_12px_40px_rgba(109,21,40,0.55)]"
            >
              Explore Theatre
              <ArrowUpRight className="w-5 h-5 text-[#D6B477]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setPage("concert", false)}
              className="min-h-[64px] px-10 rounded-none bg-[#18161B] hover:bg-[#241E28] border border-[#D6B477]/45 text-[#D6B477] hover:text-[#F4EFE7] font-semibold text-base uppercase tracking-[0.16em] inline-flex items-center gap-2.5 transition-all cursor-pointer"
            >
              Concert Arena
              <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Full-Width Widescreen Cinema Preview Strip */}
        <section className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 pb-20">
          <div className="rounded-none bg-[#17161A] text-[#F4EFE7] p-8 sm:p-12 lg:p-14 border border-[#6D1528]/60 shadow-[0_24px_64px_rgba(0,0,0,0.55)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs uppercase tracking-[0.2em] text-[#89858A] pb-6 border-b border-[#27242A]">
              <span className="text-[#D6B477]">Now Showing • Jailer 2</span>
              <span>4:00 pm (Captions) • 7:00 pm (Audio Description + Captions)</span>
            </div>

            <div className="py-10 flex flex-col items-center gap-8" aria-hidden="true">
              {/* Sharp champagne-gold & velvet widescreen bar */}
              <div className="w-full max-w-4xl h-16 rounded-none bg-gradient-to-b from-[#D6B477] via-[#A52A43] to-[#231318] border border-[#D6B477]/40 shadow-[0_20px_60px_rgba(165,42,67,0.35)] flex items-center justify-center">
                <span className="text-xs font-semibold tracking-[0.38em] text-[#111113] uppercase">
                  14m Cinema Screen
                </span>
              </div>

              {/* Minimalist sharp-edged velvet seating rows */}
              <div className="space-y-2.5">
                {[0, 1, 2, 3, 4].map((r) => (
                  <div key={r} className="flex items-center justify-center gap-7">
                    <div className="flex gap-2">
                      {[0, 1, 2].map((c) => (
                        <span
                          key={c}
                          className="w-6 h-3 rounded-none bg-[#6D1528]/80"
                        />
                      ))}
                    </div>
                    <div className="flex gap-2">
                      {[0, 1, 2, 3, 4, 5].map((c) => {
                        const highlight = r === 3 && (c === 2 || c === 3);
                        return (
                          <span
                            key={c}
                            className={`w-6 h-3 rounded-none ${
                              highlight
                                ? "bg-[#D6B477] ring-2 ring-[#F4EFE7]"
                                : "bg-[#A52A43]/85"
                            }`}
                          />
                        );
                      })}
                    </div>
                    <div className="flex gap-2">
                      {[0, 1, 2].map((c) => (
                        <span
                          key={c}
                          className="w-6 h-3 rounded-none bg-[#6D1528]/80"
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-6 border-t border-[#27242A] flex flex-wrap items-center justify-between gap-4 text-sm text-[#89858A]">
              <span>10 tiered rows • Step-free Row A &amp; VIP Row J • Wheelchair spaces J4 &amp; J11</span>
              <button
                type="button"
                onClick={() => setPage("hall", false)}
                className="text-[#D6B477] hover:text-[#F4EFE7] font-semibold uppercase tracking-wider text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                Step inside the 3D hall
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Full-Width Asymmetric Editorial Split: What flat seat maps leave out */}
        <section className="w-full border-t border-[#242228]">
          <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 py-20 grid lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#D6B477]">
                The Problem
              </p>
              <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-[#F4EFE7]">
                What flat seat maps leave out
              </h2>
              <p className="text-lg text-[#89858A] max-w-md">
                A grid of identical dots tells you where a chair sits on paper—never how it actually feels to sit there.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#27242A] border-y border-[#27242A]">
              {PROBLEMS.map((p) => (
                <div key={p.num} className="py-8 flex gap-6 items-start">
                  <span className="font-mono text-base font-bold text-[#D6B477] pt-1">
                    {p.num}
                  </span>
                  <div className="space-y-1.5">
                    <h3 className="text-xl font-semibold text-[#F4EFE7]">{p.title}</h3>
                    <p className="text-base text-[#89858A] leading-relaxed">{p.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Full-Width Sharp Asymmetric Bento Feature Grid */}
        <section className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 py-20 space-y-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#D6B477]">
              Capabilities
            </p>
            <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-[#F4EFE7] mt-2">
              Built for clarity
            </h2>
          </div>

          <div className="grid md:grid-cols-12 gap-6">
            {/* Large Burgundy spotlight card */}
            <div className="md:col-span-7 bg-[#6D1528] text-[#F4EFE7] rounded-none p-9 lg:p-11 flex flex-col justify-between gap-10 border border-[#A52A43]/70">
              <div className="w-12 h-12 rounded-none bg-[#111113]/40 border border-[#D6B477]/35 flex items-center justify-center text-[#D6B477]">
                <Eye className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-3">
                <h3 className="text-2xl lg:text-3xl font-bold">3D Hall &amp; True Seat View</h3>
                <p className="text-base lg:text-lg text-[#F4EFE7]/85 max-w-2xl">
                  Inspect rows, aisles, pillars, and exits in 3D. Click any seat to fly smoothly into its true eye-height view at a fixed 60-degree lens.
                </p>
              </div>
            </div>

            {/* Secondary dark velvet card */}
            <div className="md:col-span-5 bg-[#19181C] border border-[#D6B477]/30 rounded-none p-9 lg:p-11 flex flex-col justify-between gap-10">
              <div className="w-12 h-12 rounded-none bg-[#6D1528]/50 border border-[#D6B477]/35 flex items-center justify-center text-[#D6B477]">
                <Sparkles className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-3">
                <h3 className="text-2xl lg:text-3xl font-bold text-[#F4EFE7]">Gemini Seat Agent</h3>
                <p className="text-base text-[#89858A]">
                  Describe what you need in English, Hindi, or Hinglish. Gemini understands intent while deterministic code picks real seats and prices.
                </p>
              </div>
            </div>

            {/* Bottom 3 balanced cards */}
            <div className="md:col-span-4 bg-[#17161A] border border-[#29262C] rounded-none p-8 space-y-3">
              <Star className="w-5 h-5 text-[#D6B477]" aria-hidden="true" />
              <h3 className="text-xl font-bold text-[#F4EFE7]">Personal 5-star ratings</h3>
              <p className="text-sm text-[#89858A] leading-relaxed">
                Every seat adapts its score to your comfort needs, acoustics, sightline, and real visitor feedback.
              </p>
            </div>

            <div className="md:col-span-4 bg-[#17161A] border border-[#29262C] rounded-none p-8 space-y-3">
              <Lock className="w-5 h-5 text-[#A52A43]" aria-hidden="true" />
              <h3 className="text-xl font-bold text-[#F4EFE7]">10-minute seat hold</h3>
              <p className="text-sm text-[#89858A] leading-relaxed">
                Lock adjacent seats atomically with a live server countdown and instant confirmation.
              </p>
            </div>

            <div className="md:col-span-4 bg-[#17161A] border border-[#29262C] rounded-none p-8 space-y-3">
              <Headphones className="w-5 h-5 text-[#D6B477]" aria-hidden="true" />
              <h3 className="text-xl font-bold text-[#F4EFE7]">Three ways to explore</h3>
              <p className="text-sm text-[#89858A] leading-relaxed">
                Switch anytime between 3D, spoken Listen mode, and a keyboard-friendly Read seat table.
              </p>
            </div>
          </div>
        </section>

        {/* Full-Width Sharp Accessibility & Final CTA Band */}
        <section id="accessibility" className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 pb-20">
          <div className="rounded-none bg-[#18161B] border border-[#6D1528] p-9 sm:p-12 lg:p-14 grid md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#D6B477]">
                <Accessibility className="w-4 h-4" aria-hidden="true" />
                Accessibility first
              </div>
              <h2 className="text-3xl lg:text-4xl font-bold tracking-tight text-[#F4EFE7]">
                Designed for every way you navigate
              </h2>
              <p className="text-base lg:text-lg text-[#89858A] max-w-3xl">
                Fair access pricing ensures step-free VIP Row J never costs extra when needed. Press Space for voice booking, check Audio Description and Captions per show, or navigate completely by keyboard in Read and Listen tabs.
              </p>
              <div className="flex flex-wrap gap-3 pt-2 text-xs font-medium text-[#F4EFE7]">
                <span className="inline-flex items-center gap-1.5 bg-[#111113] border border-[#D6B477]/35 rounded-none px-4 py-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-[#D6B477]" aria-hidden="true" />
                  Space-bar voice mode
                </span>
                <span className="bg-[#111113] border border-[#D6B477]/35 rounded-none px-4 py-1.5">
                  Fair access pricing (Rs 320)
                </span>
                <span className="bg-[#111113] border border-[#D6B477]/35 rounded-none px-4 py-1.5">
                  Full keyboard &amp; screen-reader support
                </span>
              </div>
            </div>

            <div className="md:col-span-4 flex md:justify-end">
              <button
                type="button"
                onClick={() => setPage("hall", false)}
                className="min-h-[56px] px-9 rounded-none bg-[#D6B477] hover:bg-[#F4EFE7] text-[#111113] font-bold text-base uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                Open the Theatre
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full border-t border-[#242228] py-8 text-center text-sm tracking-wide text-[#89858A]">
        Cin-eye-ma • Know the space before you enter it
      </footer>
    </div>
  );
}
