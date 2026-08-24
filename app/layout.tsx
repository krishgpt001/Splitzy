import type { Metadata } from "next";
import "./globals.css";
import RegisterServiceWorker from "@/components/RegisterServiceWorker";

export const metadata: Metadata = {
  title: "Splitzy — split expenses with your flatmates",
  description: "Track shared expenses, balances, and get per-person Excel sheets.",
  manifest: "/manifest.json",
  icons: { icon: "/icon-192.png", apple: "/icon-180.png" },
  appleWebApp: {
    capable: true,
    title: "Splitzy",
    statusBarStyle: "default",
  },
};

export const viewport = {
  themeColor: "#046be1",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
