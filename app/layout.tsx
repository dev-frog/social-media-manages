import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Project C',
  description: 'Project C'
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
