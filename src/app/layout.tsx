import type { Metadata } from "next";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/500.css";
import "@fontsource/vazirmatn/600.css";
import "@fontsource/vazirmatn/700.css";
import "@fontsource/vazirmatn/800.css";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "استراتژیک — شبیه‌سازی ژئوپلیتیک",
  description:
    "بازی استراتژیک نوبتی چندملیتی با موتور شبیه‌سازی واقع‌گرایانه. ایران، آمریکا، چین، روسیه، اسرائیل، عربستان و ترکیه.",
  keywords: [
    "geopolitical",
    "strategy",
    "turn-based",
    "ایران",
    "بازی استراتژیک",
  ],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body className="font-sans antialiased bg-background text-foreground">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
