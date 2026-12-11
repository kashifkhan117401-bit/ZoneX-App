import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZoneX — Product Photography & Model Studio",
  description:
    "Create studio-grade product photography and virtual model lookbooks for e-commerce brands.",
  keywords: "product photography, model studio, e-commerce, product photos, catalog studio",
  openGraph: {
    title: "ZoneX — Product Photography Studio",
    description: "Studio-grade product photos and model lookbooks for e-commerce.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning>
        <head>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        </head>
        <body>
          {children}
          <Toaster
            theme="light"
            position="bottom-right"
            toastOptions={{
              style: {
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                color: "#111827",
                boxShadow: "0 4px 12px rgba(17, 24, 39, 0.08)",
              },
            }}
          />
        </body>
      </html>
    </ClerkProvider>
  );
}
