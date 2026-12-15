import type { Metadata } from 'next'

import FormularioFeedback from '@/components/FormularioFeedback'

export const metadata: Metadata = {
  title: 'Feedback · LaudoRápido',
}

export default function FeedbackPage() {
  return <FormularioFeedback />
}
