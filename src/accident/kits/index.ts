import { airFlorida90Kit } from './airflorida90'
import { eastern401Kit } from './eastern401'
import { tenerifeKit } from './tenerife'
import { united173Kit } from './united173'
import type { Kit } from './types'

export const KITS: Record<string, Kit> = {
  tenerife: tenerifeKit,
  'eastern-401': eastern401Kit,
  'united-173': united173Kit,
  'air-florida-90': airFlorida90Kit,
}
