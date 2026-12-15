import type { Metadata, Viewport } from "next";
import { Baloo_2, Nunito } from "next/font/google";
import { IslandAppProvider } from "@/components/providers/island-app-provider";
import { CapaCursorController } from "@/components/capa/capa-cursor-controller";
import "./globals.css";

const baloo = Baloo_2({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
  variable: "--font-baloo",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sổ Đảo Capa — Quản lý chi tiêu nhẹ nhàng",
  description:
    "Sổ chi tiêu cá nhân không cần đăng nhập: nhập tiền đầu tuần, ghi thu chi, theo dõi khoản cố định và so sánh tháng trước.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/brand-logo.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#FBF6E9",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      data-theme="light"
      suppressHydrationWarning
      className={`${baloo.variable} ${nunito.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('island_finance_theme');if(t==='dark'){document.documentElement.setAttribute('data-theme','dark');}var l=localStorage.getItem('island_finance_locale');if(l==='en'){document.documentElement.lang='en';}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-island-cream text-island-bark antialiased selection:bg-island-honey/40">
        <CapaCursorController />
        <IslandAppProvider>{children}</IslandAppProvider>
      </body>
    </html>
  );
}
