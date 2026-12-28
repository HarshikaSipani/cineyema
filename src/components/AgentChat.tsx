import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, AlertTriangle } from "lucide-react";
import { useStore } from "../store.ts";

const SUGGESTED_PROMPTS = [
  "Two seats near the exit under Rs 700",
  "I need seats with no steps",
  "Mujhe exit ke paas do seats chahiye",
  "I use a wheelchair and need a companion seat",
  "Find the best view",
];

export function AgentChat({
  inputRef,
}: {
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const [draft, setDraft] = useState("");
  const localInputRef = useRef<HTMLInputElement | null>(null);
  const effectiveRef = inputRef ?? localInputRef;
  const listRef = useRef<HTMLDivElement | null>(null);

  const geminiConfigured = useStore((s) => s.geminiConfigured);
  const messages = useStore((s) => s.messages);
  const agentLoading = useStore((s) => s.agentLoading);
  const agentError = useStore((s) => s.agentError);
  const sendAgentMessage = useStore((s) => s.sendAgentMessage);
  const focusAgentOnEnter = useStore((s) => s.focusAgentOnEnter);
  const setPage = useStore((s) => s.setPage);

  useEffect(() => {
    if (focusAgentOnEnter && effectiveRef.current) {
      effectiveRef.current.focus();
      setPage("hall", false);
    }
  }, [focusAgentOnEnter, effectiveRef, setPage]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, agentLoading]);

  const disabled = geminiConfigured === false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || agentLoading || disabled) return;
    const text = draft;
    setDraft("");
    await sendAgentMessage(text);
  };

  return (
    <section
      aria-label="AI booking assistant"
      className="bg-[#150f18] border border-[#3a2430] rounded-2xl p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#f5b942]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#faf3ec]">Seat Assistant</h2>
        </div>
        <span className="text-xs text-[#d9a882] font-medium">
          Powered by Google Gemini
        </span>
      </div>

      {disabled ? (
        <div className="rounded-xl bg-[#27161e] border border-[#733144] p-3.5 text-sm text-[#ffe6df] space-y-2">
          <div className="flex items-center gap-2 font-semibold text-[#fca5a5]">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            Gemini API key or model is not configured
          </div>
          <p>
            Add <code className="bg-[#140b10] px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> and{" "}
            <code className="bg-[#140b10] px-1.5 py-0.5 rounded">GEMINI_MODEL</code> to{" "}
            <code className="bg-[#140b10] px-1.5 py-0.5 rounded">.env</code> and restart the server to enable AI chat.
          </p>
          <p className="text-[#e8c6bc]">
            All quick toggles, comfort needs, ratings, Seat View, and seat holds below work without Gemini.
          </p>
        </div>
      ) : (
        <>
          {/* Suggested prompts */}
          <div className="flex flex-wrap gap-1.5" aria-label="Suggested prompts">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={agentLoading}
                onClick={() => void sendAgentMessage(p)}
                className="min-h-[36px] text-left text-xs px-2.5 py-1.5 rounded-lg bg-[#221726] hover:bg-[#312038] border border-[#3d293b] text-[#f0dfd4] transition-colors cursor-pointer disabled:opacity-50"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Chat log */}
          {messages.length > 0 && (
            <div
              ref={listRef}
              className="max-h-48 overflow-y-auto space-y-2 pr-1"
              aria-label="Conversation history"
            >
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl px-3 py-2 text-sm ${
                    m.role === "user"
                      ? "bg-[#311c28] text-[#faf3ec] ml-6"
                      : "bg-[#1d1524] text-[#f7e9dc] border border-[#3a283f] mr-4"
                  }`}
                >
                  <span className="sr-only">
                    {m.role === "user" ? "You said: " : "Assistant replied: "}
                  </span>
                  {m.text}
                </div>
              ))}
              {agentLoading && (
                <p className="text-sm text-[#d9a882] animate-pulse px-2">
                  Finding your best seats…
                </p>
              )}
            </div>
          )}

          {agentError && (
            <p
              role="alert"
              className="text-sm text-[#fecaca] bg-[#36151c] border border-[#7c2938] rounded-xl px-3 py-2"
            >
              {agentError}
            </p>
          )}
        </>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <label htmlFor="agent-input" className="sr-only">
          Describe the seats you need in English, Hindi, or Hinglish
        </label>
        <input
          id="agent-input"
          ref={effectiveRef}
          type="text"
          maxLength={500}
          disabled={disabled || agentLoading}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            disabled
              ? "Set GEMINI_API_KEY in .env to enable chat"
              : "English, Hindi or Hinglish… e.g. 2 seats near exit under 700"
          }
          className="flex-1 min-h-[44px] rounded-xl bg-[#201624] border border-[#442d3e] px-3.5 text-sm text-[#faf3ec] placeholder:text-[#9c8492] disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || agentLoading || !draft.trim()}
          aria-label="Send message"
          className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#8f1d35] hover:bg-[#a92440] text-white font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Send</span>
        </button>
      </form>
    </section>
  );
}
