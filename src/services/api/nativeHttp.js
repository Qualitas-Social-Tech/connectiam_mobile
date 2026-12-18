// Lightweight native HTTP helpers for iOS authenticated requests
// Uses CapacitorHttp to bypass WKWebView cookie limitations for third-party cookies

import { Capacitor, CapacitorHttp, CapacitorCookies } from '@capacitor/core';

const getApiBaseUrl = () => {
  const base = import.meta.env.VITE_FRAPPE_API_URL || '';
  return base.endsWith('/') ? base.slice(0, -1) : base;
};

const getHostFromApiBase = () => {
  try {
    return new URL(getApiBaseUrl()).hostname;
  } catch (e) {
    return window.location.hostname;
  }
};

export const isNativeIOS = () => Capacitor.getPlatform() === 'ios';

export const toAbsoluteUrl = (url) => {
  if (!url) return url;
  if (typeof url !== 'string') return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${getApiBaseUrl()}${url.startsWith('/') ? '' : '/'}${url}`;
};

export const getSidCookie = async () => {
  // Prefer native cookie store on iOS to read HttpOnly cookies
  try {
    if (isNativeIOS()) {
      const cookies = await CapacitorCookies.getCookies({ url: getApiBaseUrl() });
      if (cookies?.value?.sid) return cookies.value.sid;
    }
  } catch (e) {
    // fall back to document cookie below
  }
  try {
    const parts = document.cookie.split('; ').filter(Boolean);
    for (const part of parts) {
      const [name, value] = part.split('=');
      if (name === 'sid') return decodeURIComponent(value);
    }
  } catch (e) {
    // no-op
  }
  return null;
};

const pickContentType = (headers) => {
  if (!headers) return null;
  const entries = Object.entries(headers);
  for (const [k, v] of entries) {
    if (k.toLowerCase() === 'content-type') return v;
  }
  return null;
};

const base64ToBlob = (base64String, mimeType = 'application/octet-stream') => {
  if (!base64String) return new Blob([], { type: mimeType });
  // Ensure we only have the base64 payload
  const commaIndex = base64String.indexOf(',');
  const pureBase64 = commaIndex > -1 ? base64String.slice(commaIndex + 1) : base64String;
  const byteChars = atob(pureBase64);
  const byteNumbers = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  return new Blob([byteNumbers], { type: mimeType });
};

/**
 * Fetch a protected resource as a Blob using native HTTP on iOS.
 * Adds Cookie header with the current sid cookie and X-Frappe-Site-Name host.
 */
export const nativeGetBlob = async (url, accept = '*/*') => {
  const absoluteUrl = toAbsoluteUrl(url);
  const sid = await getSidCookie();

  const headers = {
    Accept: accept,
    'X-Requested-With': 'XMLHttpRequest',
    'X-Frappe-Site-Name': getHostFromApiBase()
  };

  if (sid) {
    headers.Cookie = `sid=${sid}`;
  }

  const response = await CapacitorHttp.request({
    method: 'GET',
    url: absoluteUrl,
    headers,
    responseType: 'arraybuffer',
    webFetchExtra: { credentials: 'include' }
  });

  // On native, data is base64 for arraybuffer
  const mime = pickContentType(response.headers) || accept || 'application/octet-stream';
  const blob = typeof response.data === 'string' ? base64ToBlob(response.data, mime) : new Blob([response.data], { type: mime });
  return blob;
};

export default {
  isNativeIOS,
  toAbsoluteUrl,
  nativeGetBlob,
  getSidCookie
};


