import { eastern401Kit } from './eastern401'
import { tenerifeKit } from './tenerife'
import type { Kit } from './types'

export const KITS: Record<string, Kit> = {
  tenerife: tenerifeKit,
  'eastern-401': eastern401Kit,
}
