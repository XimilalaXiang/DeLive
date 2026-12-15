import type { ProviderConfigData } from '../types'
import type { ASRProviderInfo, ASRVendor } from '../types/asr'
import { throwUserError } from './userErrors'
import type { ProviderConfigTester } from './providerConfigTestShared'
import { realtimeProviderConfigTesters } from './providerConfigTestRealtime'
import { batchProviderConfigTesters } from './providerConfigTestBatch'
import { localProviderConfigTesters } from './providerConfigTestLocal'

const providerConfigTesters: Partial<Record<ASRVendor, ProviderConfigTester>> = {
  ...realtimeProviderConfigTesters,
  ...batchProviderConfigTesters,
  ...localProviderConfigTesters,
}

export async function testProviderConfig(
  provider: ASRProviderInfo | undefined,
  config: ProviderConfigData
): Promise<void> {
  if (!provider?.capabilities.supportsConfigTest) {
    return
  }

  const tester = providerConfigTesters[provider.id]
  if (!tester) {
    throwUserError('providerConfigTestNotImplemented')
  }

  await tester(config)
}
