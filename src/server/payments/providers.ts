import 'server-only'
import { availableProviders, type Provider } from '@/lib/services/payments'
import { getSettings } from '@/lib/services/settings'

/** Configured providers the admin has not switched off in platform settings (the test gateway is governed by env only). */
export async function enabledProviders(): Promise<Provider[]> {
  const { paymentProviders } = await getSettings()
  return availableProviders().filter((p) => p === 'manual' || paymentProviders.includes(p))
}
