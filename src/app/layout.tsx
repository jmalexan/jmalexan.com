import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { clsx } from 'clsx';
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'jmalexan',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const navLinks = [
    { href: "/about", label: "about" },
    { href: "/projects", label: "projects" },
    { href: "/blog", label: "blog" },
    { href: "mailto:me@jmalexan.com", label: "contact" },
  ]
  return (
    <html lang="en">
      <header>
        <link rel="me" href="https://mastodon.social/@NotDisliked" />
      </header>
      <body className={clsx(inter.className, "bg-black text-white")}>
        <div className="p-5 w-[48rem] max-w-full">
          {children}
        </div>
      </body>
    </html>
  )
}
