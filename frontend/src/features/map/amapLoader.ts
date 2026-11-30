import type { Provider, PublicConfig } from '@soundscape/contracts';

declare global {
  interface Window { AMap?: any; _AMapSecurityConfig?: { securityJsCode: string } }
}

/** Load AMap JS API v2 script once using server-supplied public credentials. */
export function loadAmap(config: PublicConfig): Promise<any> {
  if (window.AMap) return Promise.resolve(window.AMap);
  window._AMapSecurityConfig = { securityJsCode: config.amapSecurityCode };
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-soundscape-amap="true"]');
    if (existing) {
      existing.addEventListener('load', () => window.AMap ? resolve(window.AMap) : reject(new Error('高德地图未完成初始化')));
      existing.addEventListener('error', () => reject(new Error('高德地图脚本加载失败')));
      return;
    }
    const script = document.createElement('script');
    script.dataset.soundscapeAmap = 'true';
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${config.amapKey}`;
    script.async = true;
    script.onload = () => window.AMap ? resolve(window.AMap) : reject(new Error('高德地图未完成初始化'));
    script.onerror = () => reject(new Error('高德地图脚本加载失败'));
    document.head.appendChild(script);
  });
}

/** Return map providers eligible for rendering in the current market selector. */
export function getAvailableMapProviders(providers?: Provider[]): Provider[] {
  return providers?.filter((entry) => entry.kind === 'map' && entry.enabled && (entry.configured || entry.status === 'mock')) ?? [];
}

/** Select the active map provider from an explicit override or market defaults. */
export function selectMapProvider(providers?: Provider[], overrideId?: string): Provider | undefined {
  const available = getAvailableMapProviders(providers);
  return available.find((entry) => entry.id === overrideId)
    ?? available.find((entry) => entry.isDefault && (entry.configured || entry.status === 'mock'))
    ?? available.find((entry) => entry.configured)
    ?? available.find((entry) => entry.status === 'mock');
}
