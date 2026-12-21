import { createHash, randomBytes } from 'crypto'

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function newAgentToken(): { token: string; token_hash: string; token_prefix: string } {
  const token = `vd_${randomBytes(32).toString('base64url')}`
  return {
    token,
    token_hash: hashToken(token),
    token_prefix: token.slice(0, 11),
  }
}
