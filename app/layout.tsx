import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Work Skill Match · Pencari Magang",
  description: "Temukan rekomendasi magang dari jurusan, keterampilan, dan pengalamanmu.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
