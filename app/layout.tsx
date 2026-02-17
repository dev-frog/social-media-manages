import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Social Media",
  description: "Project",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
