import type { Metadata, Viewport } from "next";
import QueryProvider from "@/components/providers/QueryProvider";
import "../index.css";

export const metadata: Metadata = {
  title: "Indra ERP",
  description: "ERP Application",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Indra ERP",
  },
  icons: {
    icon: "/IndraLogo.png",
    apple: "/IndraLogo.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1.0,
  themeColor: "#4f46e5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
