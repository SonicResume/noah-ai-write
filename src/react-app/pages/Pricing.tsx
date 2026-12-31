"use client";

import { useState } from "react";
import { auth } from "../firebase";

const plans = [
  {
    name: "Free",
    planKey: "free",
    price: 0,
    desc: "Turn photos, scans, and handwriting into editable digital text.",
    stripePriceId: null,
    features: [
      "5 free AI requests per day",
      "Extract text from images",
      "Handwritten text recognition",
      "Camera capture",
      "Image upload",
      "Recent scan history",
    ],
  },
  {
    name: "Pro",
    planKey: "pro",
    price: 19,
    desc: "Extract text, then use AI to rewrite, improve, summarize, and translate it.",
    stripePriceId: "price_1UrV2xPE4wCsfg73GYyUFa8F",
    features: [
      "Unlimited OCR scans",
      "Handwriting-to-text",
      "Image & camera capture",
      "Editable extracted text",
      "AI writing tools",
      "AI translation",
      "Scan history",
    ],
  },
  {
    name: "Business",
    planKey: "business",
    price: 29,
    desc: "Turn documents into usable text and move directly into AI-powered writing and translation.",
    stripePriceId: "price_1UrV6yPE4wCsfg73v2btA5Le",
    features: [
      "Everything in Pro",
      "High-volume OCR",
      "Advanced document processing",
      "AI rewriting & editing",
      "AI translation",
      "Document history",
      "Priority processing",
    ],
  },
  {
    name: "Premium",
    planKey: "premium",
    price: 49,
    desc: "Capture → OCR → Edit → Write → Translate — all in one workflow.",
    stripePriceId: "price_1UrV84PE4wCsfg73BufS9XQj",
    features: [
      "Everything in Business",
      "Unlimited OCR",
      "Advanced document extraction",
      "Handwriting recognition",
      "AI writing & rewriting",
      "AI translation",
      "Document history",
      "Fastest processing",
      "Priority support",
    ],
  },
];

export default function PricingPage() {
  const [loading, setLoading] = useState<string | null>(null);

  async function checkout(plan: (typeof plans)[number]) {
  if (plan.planKey === "free") {
    window.location.href = "/login";
    return;
  }

  await auth.authStateReady();
  const account = auth.currentUser;
  if (!account?.email) {
    window.location.href = "/login";
    return;
  }

  setLoading(plan.planKey);

  try {
    const res = await fetch(
      "https://billing-service-qorj.onrender.com/apps/noah-ai-writer/checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await account.getIdToken(true)}`,
        },
        body: JSON.stringify({
          price_id: plan.stripePriceId,
          email: account.email,
          plan: plan.planKey,
          success_url: `${window.location.origin}/success`,
          cancel_url: `${window.location.origin}/pricing`,
        }),
      }
    );

    const text = await res.text();

    let data: { url?: string; error?: string; detail?: string } = {};

    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Checkout service returned invalid data (${res.status})`);
    }

    if (!res.ok) {
      throw new Error(
        data.error ||
          data.detail ||
          `Checkout failed (${res.status})`
      );
    }

    if (!data.url) {
      throw new Error("Checkout URL was not returned.");
    }

    sessionStorage.setItem("noah_pending_plan", plan.planKey);
    const url = new URL(data.url);
    if (url.origin !== "https://checkout.stripe.com") {
      throw new Error("Invalid checkout address.");
    }
    window.location.assign(url.href);
  } catch (err) {
    console.error("Checkout error:", err);
    alert(
      err instanceof Error
        ? err.message
        : "Something went wrong starting checkout."
    );
  } finally {
    setLoading(null);
  }
}

  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* Background Glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute left-0 top-0 h-[500px] w-[500px] rounded-full bg-blue-100/40 blur-3xl" />
        <div className="absolute right-0 bottom-0 h-[500px] w-[500px] rounded-full bg-emerald-100/40 blur-3xl" />
      </div>

      <section className="relative z-10 max-w-7xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <div className="inline-flex px-4 py-2 rounded-full border border-blue-500/40 bg-blue-500/10 text-blue-700 text-sm mb-6">
            AI Writer
          </div>

          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Flexible Pricing for
            <span className="block bg-gradient-to-r from-blue-700 via-blue-600 to-emerald-600 bg-clip-text text-transparent">
              AI Writing & Document Editing
            </span>
          </h1>

          <p className="mt-8 text-xl text-slate-600 max-w-3xl mx-auto">
            Choose a subscription for AI writing, grammar correction, document scanning, paraphrasing and translation.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((plan) => {
            const featured = plan.planKey === "business";

            return (
              <div
                key={plan.planKey}
                className={`relative rounded-3xl border transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl overflow-hidden ${
                  featured
                    ? "border-[#35D07F] shadow-lg bg-emerald-50"
                    : "border-slate-200 bg-white"
                }`}
              >
                {featured && (
                  <div className="bg-gradient-to-r from-[#35D07F] to-[#2DBA70] text-white text-center py-3 font-bold">
                    RECOMMENDED
                  </div>
                )}

                <div className="p-8">
                  <h2 className="text-3xl font-bold">
                    {plan.planKey === "free"
                      ? "Free"
                      : plan.planKey === "pro"
                      ? "Pro"
                      : plan.planKey === "business"
                      ? "Business"
                      : "Premium"}
                  </h2>

                  <p className="text-slate-600 mt-3">{plan.desc}</p>

                  <div className="mt-8">
                    <span className="text-5xl font-bold">
                      ${plan.price}
                    </span>

                    <span className="text-slate-500 text-lg">/month</span>
                  </div>

                  <button
                    onClick={() => checkout(plan)}
                    disabled={loading !== null}
                    className={`mt-8 w-full rounded-xl py-4 font-bold text-lg transition ${
                      featured
                        ? "bg-gradient-to-r from-[#35D07F] to-[#2DBA70] text-white hover:scale-105"
                        : plan.planKey === "free"
                        ? "bg-slate-100 hover:bg-slate-200 text-slate-900"
                        : "bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white"
                    }`}
                  >
                    {loading === plan.planKey
                      ? "Processing..."
                      : plan.planKey === "free"
                      ? "Start Free"
                      : "Upgrade Now"}
                  </button>

                  <div className="mt-10 space-y-4">
                    {plan.features.map((feature) => (
                      <div
                        key={feature}
                        className="flex items-start gap-3"
                      >
                        <div className="text-[#35D07F] mt-0.5">
                          ✓
                        </div>

                        <span className="text-slate-700">
                          {feature}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-20 text-center text-slate-500 text-sm">
          Secure payments powered by Stripe • Cancel anytime • No hidden fees
        </div>
      </section>
    </main>
  );
}