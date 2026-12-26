

import { useEffect, useState } from "react";
import { ShieldCheck, RefreshCw } from "lucide-react";

export default function SecurityVerification() {
  const [question, setQuestion] = useState("");
  const [token, setToken] = useState("");
  const [answer, setAnswer] = useState("");

  async function refresh() {
    setAnswer("");
    setToken("");
    setQuestion("");

    try {
      const res = await fetch("/api/contact-verification", {
        cache: "no-store"
      });

      if (!res.ok) throw new Error();

      const data = await res.json();
      setQuestion(data.question);
      setToken(data.token);
    } catch {
      setQuestion("Please refresh verification");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-[#0A1F44]">
        <ShieldCheck size={19} className="text-[#16865d]" />
        Security Verification
      </div>

      <div className="mt-3 flex items-center gap-3">
        <span className="text-sm font-semibold">
          {question || "Loading..."} =
        </span>

        <input
          name="verificationAnswer"
          value={answer}
          onChange={e => setAnswer(e.target.value)}
          inputMode="numeric"
          aria-label="Verification answer"
          required
          maxLength={3}
          className="w-20 rounded-lg border border-slate-300 bg-white p-2 text-center"
        />

        <button
          type="button"
          onClick={refresh}
          aria-label="Refresh verification"
          className="!border-0 !bg-transparent"
        >
          <RefreshCw size={17} />
        </button>
      </div>

      <input type="hidden" name="verificationToken" value={token} />

      <p className="mt-3 text-[10px] text-slate-500">
        Protected by SonicResume Group Security
      </p>
    </div>
  );
}
