import { createHash } from 'crypto';

export function computeDedupHash(companyId: string, externalId: string): string {
  return createHash('sha256')
    .update(companyId + ':' + externalId)
    .digest('hex');
}
