import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FlatSplit — split expenses with your flatmates",
  description: "Track shared expenses, balances, and get per-person Excel sheets.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
