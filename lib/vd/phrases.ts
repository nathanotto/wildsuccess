import type { FactorType } from './types'

export const FACTOR_LABEL: Record<FactorType, string> = {
  wild_success: 'Wild Successes',
  driver: 'Drivers',
  constraint: 'Constraints and failure points',
  fact: 'Facts',
  assumption: 'Assumptions',
}

export const FACTOR_ORDER: FactorType[] = ['wild_success', 'driver', 'constraint', 'fact', 'assumption']

export function coaPhrase(coa: { do_text: string; in_order_to: string }): string {
  return `Do ${coa.do_text} in order to ${coa.in_order_to}`
}

export function personLabel(displayName: string): string {
  const name = displayName.trim()
  return name || 'Someone'
}

export function agentLabel(displayName: string): string {
  const name = personLabel(displayName)
  return `${name}'s agent for ${name}`
}
