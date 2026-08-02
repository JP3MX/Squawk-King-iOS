// RevenueCat / Capacitor — only active in native mobile builds.
// On web (Railway, browser) all functions are no-ops so the bundle never crashes.

const isNativePlatform = (): boolean => {
  try {
    // @capacitor/core is only present in mobile builds
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Capacitor } = require('@capacitor/core');
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const isNative = isNativePlatform;

export async function initRevenueCat(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const { Purchases } = await import('@revenuecat/purchases-capacitor');
    const apiKey = (import.meta.env.VITE_REVENUECAT_API_KEY as string) ?? '';
    if (!apiKey) return;
    await Purchases.configure({ apiKey, appUserID: null });
  } catch {
    // Not available on this platform — ignore
  }
}

export async function getOfferings(): Promise<any | null> {
  if (!isNativePlatform()) return null;
  try {
    const { Purchases } = await import('@revenuecat/purchases-capacitor');
    const { current } = await Purchases.getOfferings();
    return current;
  } catch { return null; }
}

export async function purchasePackage(pkg: any): Promise<any | null> {
  if (!isNativePlatform()) return null;
  try {
    const { Purchases } = await import('@revenuecat/purchases-capacitor');
    const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg });
    return customerInfo;
  } catch { return null; }
}

export async function checkSubscriptionStatus(): Promise<{ isPro: boolean; isEnterprise: boolean }> {
  if (!isNativePlatform()) return { isPro: false, isEnterprise: false };
  try {
    const { Purchases } = await import('@revenuecat/purchases-capacitor');
    const { customerInfo } = await Purchases.getCustomerInfo();
    return {
      isPro: 'pro' in (customerInfo?.entitlements?.active || {}),
      isEnterprise: 'enterprise' in (customerInfo?.entitlements?.active || {}),
    };
  } catch { return { isPro: false, isEnterprise: false }; }
}
