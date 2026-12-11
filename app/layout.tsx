import type { Metadata } from 'next'
import { ClerkProvider } from '@clerk/nextjs'

import 'react-toastify/dist/ReactToastify.css'
import './globals.css'
import ToastProvider from './ToastProvider'

export const metadata: Metadata = {
  title: 'MatchPoint - Futsal Management System',
  description: 'MatchPoint is a smart futsal booking and matchmaking platform that makes organizing games easier. Users can find nearby futsal venues, check available time slots, book pitches, split payments with teammates, and join open matches. Venue owners can manage their grounds, schedules, bookings, and pricing through a dedicated dashboard. MatchPoint brings players, organizers, and futsal owners together in one platform.',
  icons:{
    icon:"/images/favicon.ico"
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-[#0C1114] text-white">
        <ClerkProvider>
          {children}
          <ToastProvider />
        </ClerkProvider>
      </body>
    </html>
  )
}