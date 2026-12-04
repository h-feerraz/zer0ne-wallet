import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "01 Wallet",
  description:
    "Finanças pessoais pelo Método de Fluxo de Caixa: o saldo projetado de cada dia dos próximos 12 meses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head><script dangerouslySetInnerHTML={{ __html: `try { if (localStorage.getItem('zer0ne-theme') === 'dark') document.documentElement.classList.add('dark') } catch (_) {}` }} /></head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
