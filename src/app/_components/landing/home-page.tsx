"use client"

import { ConfirmationModal } from '@/components/common/confirmationModal';
import { LandingPage } from './index'
import HomeLayout from './home-layout'

export default function HomePage() {
  return (
    <HomeLayout>
      <LandingPage />
      <ConfirmationModal title="Confirmation" message="It's Under Development" onConfirm={() => { }} />
    </HomeLayout>
  )
}
