import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import { PostHogProvider } from '@/components/posthog-provider'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Mirmis — Your business data, AI-ready',
  description:
    'Connect your Google Sheets. We organize it automatically. Then ask any AI tool questions about your business in plain English.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://mirmis.com'),
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <ClerkProvider>
          <PostHogProvider>{children}</PostHogProvider>
        </ClerkProvider>
      </body>
    </html>
  )
}
