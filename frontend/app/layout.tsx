import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HTML2MEDIA — HTML to MP4 & MP3",
  description: "Ubah animasi HTML menjadi video MP4 atau audio MP3."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
