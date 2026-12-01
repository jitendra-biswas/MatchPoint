import React from 'react'
import Navbar from '@/app/Components/Navbar'
import Hero from './Components/Hero'
import FeaturedFootsalArena from '@/app/Components/FeaturedFootsalArena'
import HowMatchPointWork from './Components/HowMatchPointWork'
import FutsalBusinessOwnerLandingpageSection from './Components/FutsalBusinessOwnerLandingpageSection'
import ReviewSectionLandingPage from './Components/ReviewSectionLandingPage'
import Footer from './Components/Footer'
import { connection } from 'next/server'
import { getPublicVenues } from '@/lib/public-venues'

export const instant = false

const page = async () => {
  await connection()
  const venues = await getPublicVenues()

  return (
    <div>
      <Navbar />
      <Hero />
      <FeaturedFootsalArena arenas={venues} />
      <HowMatchPointWork />
      <FutsalBusinessOwnerLandingpageSection />
      <ReviewSectionLandingPage />
      <Footer />
    </div>
  )
}

export default page
