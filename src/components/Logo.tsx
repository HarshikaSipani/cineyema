import { useStore } from "../store.ts";

export function Logo({
  className = "",
  variant = "dark",
}: {
  className?: string;
  variant?: "dark" | "light";
}) {
  const voiceState = useStore((s) => s.voiceState);
  const listening = voiceState === "listening";
  const textColor = variant === "light" ? "text-[#141210]" : "text-[#faf3ec]";
  const strokeColor = variant === "light" ? "#b8442a" : "#d43f58";
  const irisColor = variant === "light" ? "#b8442a" : "#7c182c";

  return (
    <span
      className={`inline-flex items-center gap-0.5 font-bold tracking-tight text-2xl select-none ${className}`}
      aria-label="Cin-eye-ma"
    >
      <span className={textColor}>Cin</span>
      <svg
        width="34"
        height="22"
        viewBox="0 0 36 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="mx-0.5 inline-block"
      >
        {listening ? (
          <>
            {/* Closed eye while voice mode listens */}
            <path
              d="M3 12C8 17 28 17 33 12"
              stroke="#c48a2b"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M10 15L8 19M18 16.5V20.5M26 15L28 19"
              stroke="#c48a2b"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {/* Open eye with cinema screen iris */}
            <path
              d="M2.5 12C6.5 5 12 2.5 18 2.5C24 2.5 29.5 5 33.5 12C29.5 19 24 21.5 18 21.5C12 21.5 6.5 19 2.5 12Z"
              fill={variant === "light" ? "#f6f1e9" : "#1a0f16"}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <circle cx="18" cy="12" r="6.5" fill={irisColor} />
            {/* Small curved cinema screen inside iris */}
            <rect
              x="13.2"
              y="9.2"
              width="9.6"
              height="5.6"
              rx="1.2"
              fill="#fff3df"
            />
            <path
              d="M14.5 13.4L16.8 11.2L18.6 12.6L20.3 10.8L21.8 13.4H14.5Z"
              fill={irisColor}
            />
          </>
        )}
      </svg>
      <span className={textColor}>Ma</span>
    </span>
  );
}
