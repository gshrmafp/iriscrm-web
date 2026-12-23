import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { Toaster } from "@/components/ui/sonner";
import { BrandThemeProvider } from "@/components/providers/brand-theme-provider";
import { BRAND_BOOT_SCRIPT } from "@/lib/theme/brand-css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "IRIS CRM — Sales",
  description: "IRIS CRM Platform — Sales Module",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        {/* Paints the cached company brand theme before hydration (no colour flash). */}
        <Script id="iris-brand-boot" strategy="beforeInteractive">
          {BRAND_BOOT_SCRIPT}
        </Script>
        <ThemeProvider>
          <QueryProvider>
            <BrandThemeProvider>
              <AuthProvider>{children}</AuthProvider>
            </BrandThemeProvider>
          </QueryProvider>
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
