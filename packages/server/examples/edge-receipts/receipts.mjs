import { z } from 'zod'

const outcomes = ['accepted', 'held', 'rejected']
export const receiptFilter = z.strictObject({
  outcome: z.enum(['all', ...outcomes]).default('all'),
})
const receipt = z.strictObject({
  id: z.string().regex(/^FX-[0-9]{3}$/),
  title: z.string().min(1).max(90),
  outcome: z.enum(outcomes),
  check: z.string().min(1).max(140),
  rationale: z.string().min(1).max(280),
  next: z.string().min(1).max(200),
})
export const receiptOutput = z.strictObject({
  source: z.literal('synthetic'),
  receipts: z.array(receipt).max(6),
})
const fixture = receiptOutput.parse({
  source: 'synthetic',
  receipts: [
    { id: 'FX-101', title: 'Starter archive', outcome: 'accepted',
      check: 'The clean install must match the release archive digest.',
      rationale: 'The sample consumer opened the application from the sealed archive.',
      next: 'Attach the clean-install receipt to the release candidate.' },
    { id: 'FX-102', title: 'Staged rollout', outcome: 'held',
      check: 'Independent review must cover the exact build revision.',
      rationale: 'The sample receipt has no reviewer signature for this revision.',
      next: 'Request a review of the pinned revision.' },
    { id: 'FX-103', title: 'Preview artifact', outcome: 'rejected',
      check: 'The preview must serve the digest pinned in the build manifest.',
      rationale: 'The sample preview reported a different digest.',
      next: 'Rebuild from the pinned source and verify the served artifact.' },
    { id: 'FX-104', title: 'Workspace recovery', outcome: 'accepted',
      check: 'The export must restore in a clean session.',
      rationale: 'The sample import recovered all three example records.',
      next: 'Retain both the export and the import receipt.' },
    { id: 'FX-105', title: 'Checkout rehearsal', outcome: 'held',
      check: 'A payment sandbox must confirm delivery and revocation.',
      rationale: 'The sample contains only a local test receipt.',
      next: 'Complete the sandbox transaction and refund.' },
  ],
})
export function selectReceipts(outcome = 'all') {
  return {
    source: fixture.source,
    receipts: fixture.receipts
      .filter(item => outcome === 'all' || item.outcome === outcome)
      .map(item => ({ ...item })),
  }
}
export function summarizeReceipts(result) {
  return ['Synthetic release fixtures.', ...result.receipts.map(item =>
    `${item.id} · ${item.title} · ${item.outcome}\nCheck: ${item.check}\nEvidence: ${item.rationale}\nNext: ${item.next}`,
  )].join('\n\n')
}
