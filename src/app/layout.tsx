import type { Metadata, Viewport } from "next";
import { Baloo_2, Nunito } from "next/font/google";
import { IslandAppProvider } from "@/components/providers/island-app-provider";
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
  title: "Sổ Đảo Xanh — Quản lý chi tiêu nhẹ nhàng",
  description:
    "Sổ chi tiêu cá nhân không cần đăng nhập: nhập tiền đầu tuần, ghi thu chi, theo dõi khoản cố định và so sánh tháng trước.",
  manifest: "/manifest.webmanifest",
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
    <html lang="vi" className={`${baloo.variable} ${nunito.variable}`}>
      <body className="min-h-screen bg-island-cream text-island-bark antialiased selection:bg-island-honey/40">
        <IslandAppProvider>{children}</IslandAppProvider>
      </body>
    </html>
  );
}
