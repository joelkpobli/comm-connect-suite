import { template as affiliateInvitation } from './affiliate-invitation'
import { cameraRecovery1h, cameraRecovery24h, cameraRecovery72h } from './camera-recovery'
import { template as yearEndOffer } from './year-end-offer'
import { template as paymentReceipt } from './payment-receipt'
import { template as lowBalance } from './low-balance'
import { template as welcome } from './welcome'
import { template as swapLive } from './swap-live'
import { template as liveStreaming } from './live-streaming'
import { template as purchaseThanks } from './purchase-thanks'
import { template as firstSteps } from './first-steps'
import { template as feedbackStars } from './feedback-stars'
import { template as featureWishes } from './feature-wishes'
import { template as confirmationHelp } from './confirmation-help'
import type { ComponentType } from 'react'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'payment-receipt': paymentReceipt,
  'low-balance': lowBalance,
  'welcome': welcome,
  'affiliate-invitation': affiliateInvitation,
  'camera-recovery-1h': cameraRecovery1h,
  'camera-recovery-24h': cameraRecovery24h,
  'camera-recovery-72h': cameraRecovery72h,
  'year-end-offer': yearEndOffer,
  'confirmation-help': confirmationHelp,
  'swap-live': swapLive,
  'live-streaming': liveStreaming,
  'purchase-thanks': purchaseThanks,
  'first-steps': firstSteps,
  'feedback-stars': feedbackStars,
  'feature-wishes': featureWishes,
}
