"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "flatsplit_install_dismissed";

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (window.localStorage.getItem(DISMISS_KEY) === "1") return;

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

    function handleBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setDismissed(false);
    }

    if (isIos) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowIosHint(true);
      setDismissed(false);
    } else {
      window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    }

    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  function dismiss() {
    setDismissed(true);
    window.localStorage.setItem(DISMISS_KEY, "1");
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    dismiss();
  }

  if (dismissed || (!deferredPrompt && !showIosHint)) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-md rounded-2xl border border-slate-200 bg-white shadow-lg p-4">
      <div className="flex items-start gap-3">
        <span className="text-2xl">📲</span>
        <div className="flex-1">
          {showIosHint ? (
            <p className="text-sm text-slate-700">
              Add FlatSplit to your Home Screen for instant loading and notifications: tap the Share
              button, then &ldquo;Add to Home Screen&rdquo;.
            </p>
          ) : (
            <p className="text-sm text-slate-700">
              Install FlatSplit for instant loading, even on slow wifi.
            </p>
          )}
          <div className="mt-2 flex gap-3">
            {!showIosHint && (
              <button
                onClick={handleInstall}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Install
              </button>
            )}
            <button onClick={dismiss} className="text-xs font-medium text-slate-400 hover:text-slate-600">
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
