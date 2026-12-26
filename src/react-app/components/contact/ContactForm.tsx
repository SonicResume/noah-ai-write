
import SecurityVerification from "./SecurityVerification";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";

export default function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [showVerification, setShowVerification] = useState(false);
  const [status, setStatus] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (busy) return;

    if (!showVerification) {
      setShowVerification(true);
      setStatus("");
      return;
    }

    const form = e.currentTarget;
    setBusy(true);
    setStatus("");
    setSuccess(false);

    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          (() => {
      const data = Object.fromEntries(new FormData(form));
      return {
        ...data,
        message: [
          `Company: ${data.company || "Not provided"}`,
          `Telephone: ${data.telephone || "Not provided"}`,
          `Preferred completion: ${data.deadline || "Flexible"}`,
          "",
          String(data.message || "")
        ].join("\n")
      };
    })()
        ),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Delivery failed.");
      }

      setSuccess(true);
      setStatus("Thank you. Your service request has been received. We will contact you with a personalized quotation.");
      form.reset();
      setShowVerification(false);

    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : "Unable to send message."
      );
    } finally {
      setBusy(false);
    }
  }

  const field =
    "w-full mt-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-[#0A1F44] outline-none focus:border-[#16865d] focus:ring-2 focus:ring-[#16865d]/20";

  return (
    <form
      onSubmit={submit}
      className="w-full rounded-3xl bg-white p-7 sm:p-10 text-[#0A1F44] shadow-lg space-y-5"
    >

      <div className="mb-6">
        <h2 className="text-2xl font-bold">
          Request a Custom Quotation
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Describe your requirements. We will review your request and provide a personalized offer.
        </p>
      </div>

      <label className="block text-sm font-semibold">
        Full Name
        <input
          name="name"
          required
          maxLength={150}
          autoComplete="name"
          placeholder="Your full name"
          className={field}
        />
      </label>

      <label className="block text-sm font-semibold">
        Email Address
        <input
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          placeholder="you@example.com"
          className={field}
        />
      </label>


      <label className="block text-sm font-semibold">
        Company Name (optional)
        <input name="company" maxLength={150} className={field} />
      </label>

      <label className="block text-sm font-semibold">
        Telephone (optional)
        <input name="telephone" type="tel"
          maxLength={40} className={field} />
      </label>

      <label className="block text-sm font-semibold">
        Service Required
        <select name="subject" required defaultValue="" className={field}>
          <option value="" disabled>Select a service</option>
          <option>Professional Report Preparation</option>
          <option>Document Reconstruction</option>
          <option>Chronology Preparation</option>
          <option>Document Comparison</option>
          <option>Professional Document Revision</option>
          <option>Confidential Document Redaction</option>
          <option>Other Custom Request</option>
        </select>
      </label>

      <label className="block text-sm font-semibold">
        Describe Your Requirements
        <textarea name="message" required rows={6}
          maxLength={4000}
          placeholder="Describe your project, document type, approximate number of pages and expected results."
          className={field} />
      </label>

      <label className="block text-sm font-semibold">
        Preferred Completion Date
        <input name="deadline" type="date" className={field} />
      </label>

      <p className="text-xs text-slate-500">
        No payment is required to request a quotation.
        Please do not include confidential records or sensitive
        personal information in this initial request.
      </p>

      <div hidden aria-hidden="true">
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {showVerification && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-5">
          <div role="dialog" aria-modal="true"
            aria-label="Security Verification"
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-4">

            <h3 className="text-xl font-bold text-[#0A1F44]">
              Verify your submission
            </h3>

            <p className="text-sm text-slate-500">
              Complete the security check to submit your service request.
            </p>

            <SecurityVerification />

            <button
              type="submit"
              disabled={busy}
              className="w-full !bg-[#16865d] !text-white !border-0 !rounded-xl !py-3 font-bold"
            >
              {busy ? "Sending..." : "Verify & Send"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setShowVerification(false)}
              className="w-full !bg-transparent !border-0 text-sm"
            >
              Cancel
            </button>

            {status && (
              <p role="status" className="text-sm text-red-600">
                {status}
              </p>
            )}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full flex items-center justify-center gap-3 !border-0 !rounded-xl !bg-[#16865d] hover:!bg-[#11704e] !text-white !py-4 font-bold disabled:opacity-50"
      >
        <Send size={18} />
        {busy ? "Sending..." : "Request a Quotation"}
      </button>

      {status && (
        <p
          role="status"
          className={`rounded-lg p-3 text-sm ${
            success
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {status}
        </p>
      )}

    </form>
  );
}
