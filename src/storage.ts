const STORAGE_KEY = 'disabledSites';

export function getSiteKey(hostname?: string): string {
  if (hostname) return hostname;
  return location.hostname || location.origin || 'unknown';
}

export function siteKeyFromUrl(url: string): string | null {
  try {
    const { hostname, origin } = new URL(url);
    return hostname || origin || null;
  } catch {
    return null;
  }
}

export async function getActiveTabSiteKey(): Promise<string | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.startsWith('http')) return null;
  return siteKeyFromUrl(tab.url);
}

/** Puts the active tab’s site first when it appears in the disabled list. */
export function sortDisabledSitesForDisplay(
  sites: string[],
  currentSite: string | null
): string[] {
  const sorted = [...sites].sort();
  if (!currentSite || !sorted.includes(currentSite)) return sorted;
  return [currentSite, ...sorted.filter((s) => s !== currentSite)];
}

export async function getDisabledSites(): Promise<string[]> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const sites = result[STORAGE_KEY];
  return Array.isArray(sites) ? sites.filter((s): s is string => typeof s === 'string') : [];
}

export async function isSiteDisabled(siteKey = getSiteKey()): Promise<boolean> {
  const sites = await getDisabledSites();
  return sites.includes(siteKey);
}

export async function disableSite(siteKey = getSiteKey()): Promise<void> {
  const sites = await getDisabledSites();
  if (sites.includes(siteKey)) return;
  await chrome.storage.local.set({ [STORAGE_KEY]: [...sites, siteKey].sort() });
}

export async function enableSite(siteKey: string): Promise<void> {
  const sites = await getDisabledSites();
  await chrome.storage.local.set({
    [STORAGE_KEY]: sites.filter((s) => s !== siteKey),
  });
}
