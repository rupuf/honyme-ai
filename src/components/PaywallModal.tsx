"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  Loader2,
  QrCode,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import SaleCountdownBanner from "./SaleCountdownBanner";

interface PaywallModalProps {
  open: boolean;
  onClose: () => void;
  planId?: string;
}

interface RazorpayWindow extends Window {
  Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    const win = window as RazorpayWindow;
    if (win.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PaywallModal({ open, onClose, planId = "pro" }: PaywallModalProps) {
  const { publicSettings, refreshAuth } = useAuth();
  const [payMethod, setPayMethod] = useState<"qr" | "razorpay">("qr");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sandboxOrder, setSandboxOrder] = useState<{
    orderId: string;
    amountInr: number;
  } | null>(null);

  // Manual QR Payment state
  const [utrNote, setUtrNote] = useState("");
  const [screenshotData, setScreenshotData] = useState<string>("");
  const [screenshotName, setScreenshotName] = useState<string>("");
  const [qrSuccessMsg, setQrSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const upiLink = publicSettings.upiId
    ? `upi://pay?pa=${encodeURIComponent(publicSettings.upiId)}&pn=${encodeURIComponent(
        publicSettings.siteName
      )}&am=${publicSettings.proPriceInr}&cu=INR`
    : "";

  const qrPreviewSrc =
    publicSettings.qrImageData ||
    (upiLink
      ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
          upiLink
        )}`
      : "");

  const handleScreenshotSelect = (file?: File | null) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image screenshot (JPG or PNG).");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError("Screenshot must be under 3MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setScreenshotData(reader.result);
        setScreenshotName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const submitQrPayment = async () => {
    if (!screenshotData) {
      setError("Please upload your payment screenshot before submitting.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/qr-submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId,
          utrNote,
          screenshotData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit screenshot.");
      setQrSuccessMsg(
        data.message ||
          "Payment screenshot submitted! Your plan will be activated within 20 minutes after verification."
      );
      setScreenshotData("");
      setScreenshotName("");
      setUtrNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  };

  const startCheckout = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to start checkout.");

      if (data.mode === "sandbox") {
        setSandboxOrder({ orderId: data.orderId, amountInr: data.amountInr });
        setBusy(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error("Failed to load Razorpay checkout.");

      const win = window as RazorpayWindow;
      if (!win.Razorpay) throw new Error("Razorpay SDK unavailable.");

      const rzp = new win.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: publicSettings.siteName,
        description: data.planName,
        order_id: data.orderId,
        prefill: data.user,
        theme: { color: "#FF5A1F" },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          setBusy(true);
          try {
            const vRes = await fetch("/api/billing/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(resp),
            });
            const vData = await vRes.json();
            if (!vRes.ok) throw new Error(vData.error || "Verification failed.");
            await refreshAuth();
            onClose();
          } catch (vErr) {
            setError(vErr instanceof Error ? vErr.message : "Verification failed.");
          } finally {
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed.");
      setBusy(false);
    }
  };

  const confirmSandbox = async () => {
    if (!sandboxOrder) return;
    setBusy(true);
    try {
      const res = await fetch("/api/billing/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ razorpay_order_id: sandboxOrder.orderId, sandbox: true }),
      });
      if (!res.ok) throw new Error("Activation failed.");
      setSandboxOrder(null);
      await refreshAuth();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="my-auto w-full max-w-md rounded-2xl border border-white/[0.12] bg-[#0D0D10] p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/15 text-[#FF5A1F]">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                {publicSettings.siteName} Pro
              </h2>
              <p className="text-xs text-zinc-400">
                Unlimited videos, 1080p Full HD &amp; No Watermark
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSandboxOrder(null);
              setQrSuccessMsg(null);
              onClose();
            }}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {qrSuccessMsg ? (
          <div className="mt-5 space-y-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
            <h3 className="text-base font-bold text-white">
              Screenshot Submitted!
            </h3>
            <p className="text-xs leading-relaxed text-emerald-200">
              {qrSuccessMsg}
            </p>
            <button
              type="button"
              onClick={() => {
                setQrSuccessMsg(null);
                onClose();
              }}
              className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-black hover:bg-emerald-400"
            >
              Done
            </button>
          </div>
        ) : sandboxOrder ? (
          <div className="mt-5 space-y-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <div className="font-mono text-[11px] font-bold uppercase text-amber-300">
              Checkout Preview Mode
            </div>
            <p className="text-xs text-zinc-300">
              Order <span className="font-mono">{sandboxOrder.orderId}</span> created for{" "}
              <strong>₹{sandboxOrder.amountInr}/mo</strong>. Confirm below to activate Pro.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={confirmSandbox}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>Confirm ₹{sandboxOrder.amountInr} Activation</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <SaleCountdownBanner compact />

            {/* Payment Method Switch (only show Card/Razorpay if enabled in Admin) */}
            {publicSettings.razorpayEnabled && (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#060607] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setPayMethod("qr");
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                    payMethod === "qr"
                      ? "bg-[#FF5A1F] text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>QR / UPI Pay</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPayMethod("razorpay");
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                    payMethod === "razorpay"
                      ? "bg-[#FF5A1F] text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>Card / Razorpay</span>
                </button>
              </div>
            )}

            {payMethod === "qr" || !publicSettings.razorpayEnabled ? (
              <div className="space-y-3 rounded-xl border border-white/10 bg-[#060607] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-300">
                    Scan &amp; Pay Amount
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-lg font-extrabold text-white">
                      ₹{publicSettings.proPriceInr}
                    </span>
                    <span className="font-mono text-xs text-zinc-500 line-through">
                      ₹1,599
                    </span>
                  </div>
                </div>

                {qrPreviewSrc ? (
                  <div className="flex flex-col items-center rounded-xl bg-white p-3">
                    <img
                      src={qrPreviewSrc}
                      alt="Scan to Pay QR"
                      className="h-44 w-44 object-contain"
                    />
                    {publicSettings.upiId && (
                      <span className="mt-1.5 font-mono text-[11px] font-bold text-black">
                        UPI: {publicSettings.upiId}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-zinc-400">
                    Pay via UPI and upload your payment screenshot below.
                  </div>
                )}

                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  After payment, upload your screenshot below. Normal QR payments are activated{" "}
                  <strong>within 20 minutes</strong>.
                </p>

                <input
                  type="text"
                  value={utrNote}
                  onChange={(e) => setUtrNote(e.target.value)}
                  placeholder="UTR / Transaction ID (Optional)"
                  className="w-full rounded-xl border border-white/10 bg-[#0D0D10] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF5A1F] focus:outline-none"
                />

                <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] py-2.5 text-xs font-bold text-white hover:bg-white/[0.1]">
                  <Upload className="h-3.5 w-3.5 text-[#FF5A1F]" />
                  <span>
                    {screenshotName
                      ? `Selected: ${screenshotName}`
                      : "Upload Payment Screenshot"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleScreenshotSelect(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>

                {error && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={submitQrPayment}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] py-3 text-xs font-extrabold text-black hover:bg-orange-400 disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>Submit Payment Screenshot</span>
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-white/10 bg-[#060607] p-4">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-bold text-white">
                      ₹{publicSettings.proPriceInr}
                    </span>
                    <span className="font-mono text-xs text-zinc-500 line-through">
                      ₹1,599
                    </span>
                    <span className="font-mono text-xs text-zinc-400">/ month</span>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-xs text-zinc-300">
                    {[
                      "Unlimited Daily 50s Video Exports",
                      "1080p Full HD Export Quality",
                      "Zero Watermark on All Videos",
                      "Cloud Project History & Instant Editing",
                    ].map((f) => (
                      <li key={f} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={startCheckout}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] py-3 text-xs font-extrabold text-black hover:bg-orange-400 disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CreditCard className="h-4 w-4" />
                  )}
                  <span>Pay Instantly — ₹{publicSettings.proPriceInr}/mo</span>
                </button>
              </>
            )}

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Secure Checkout • Fast Activation</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
