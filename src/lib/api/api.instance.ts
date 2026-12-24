import { __config } from '@/constants/config'
import axios, { AxiosResponse } from 'axios'
import Cookies from 'js-cookie'
import { ApiResponse } from '../types';
import { getMid } from './auth-state';
import { getActiveMailbox, shouldAttachMailboxHeader } from './mailbox-context';
import { broadcastLogout, wipeUserMailDataWithin } from '../auth-sync';
import { clearApiCache, createCachedAdapter, invalidateAfterWrite } from './api-cache';
import { checkAccessToken } from './access-token';



const instance = axios.create({
    baseURL: __config.APP.BASE_URL,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
        // 'Access-Control-Allow-Origin': __config.APP.APP_ENV === "DEV" ? "http://localhost:9500" : "https://airsend.in",
    },
})
instance.defaults.headers["common"] = {
    "Accept": "application/json",
    "Content-Type": "application/json",
    'X-App-Version': '1.0.0',
    'X-App-Name': 'AirSend',
}

/** h-panel admin routes: sent to the Next server, which adds the API key (src/app/api/v1/admin). */
const ADMIN_PREFIX = '/api/v1/admin/';

instance.interceptors.request.use(async (config) => {
    if ((config.url as string)?.startsWith(ADMIN_PREFIX)) config.baseURL = '';
    const isAdminRoute = (config.url as string)?.includes('/admin');
    const adminToken = Cookies.get('admin_access_token') || (typeof window !== 'undefined' ? localStorage.getItem('admin_access_token') : null);
    const userToken = Cookies.get('access_token') || (typeof window !== 'undefined' ? localStorage.getItem('access_token') : null);
    const token = isAdminRoute ? (adminToken || userToken) : (userToken || adminToken);

    if (token && !config.headers['Authorization']) {
        config.headers['Authorization'] = `Bearer ${token}`;
    }

    // No X-Signature from the browser: the API checks it only on /domains, which the browser does not call.
    // Server-side calls (serverAxios) still sign.

    const mid = getMid();
    if (mid) config.headers['X-Tenant-ID'] = mid;

    const activeMailbox = getActiveMailbox();
    // A caller that names the mailbox itself (mail keys and bodies, per mailbox) keeps it
    if (activeMailbox && !config.headers['X-Mailbox-Email'] && shouldAttachMailboxHeader(config.url)) {
        config.headers['X-Mailbox-Email'] = activeMailbox;
    }

    return config;
}, (error) => {
    return Promise.reject(error);
});
// h-panel reads: answered from IndexedDB, refreshed in the background (see api-cache.ts)
instance.defaults.adapter = createCachedAdapter(axios.getAdapter(axios.defaults.adapter));

instance.interceptors.response.use(
    async (response:AxiosResponse<ApiResponse<any>>) => {
        // a response may have set a new access_token cookie: tell token-change listeners (the /mail socket).
        // A cache hit was not answered by the server, so it says nothing about the session.
        checkAccessToken(response.headers?.['x-airsend-cache'] !== 'hit');
        // an admin write makes cached admin reads stale
        return invalidateAfterWrite(response);
    },
    async (error) => {
        if (error?.response?.status === 401) {
            void clearApiCache();
            localStorage.removeItem('admin_access_token');
            localStorage.removeItem('access_token');
            document.cookie = 'admin_access_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
            document.cookie = 'access_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
            document.cookie = 'shield_user=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
            const isHPanel = typeof window !== 'undefined' && window.location.pathname.startsWith('/h-panel');
            broadcastLogout(isHPanel ? 'admin' : 'user');
            // Let the local mail wipe finish (briefly) before leaving the page
            if (!isHPanel) await wipeUserMailDataWithin();
            window.location.href = isHPanel ? '/h-panel' : '/v2';
        }
        return Promise.reject(error);
    }
)
export { instance }


// ---------------------------------------------------------------------------
// CalDev (Calendar) axios instance — same auth pattern, different base URL
// ---------------------------------------------------------------------------

const CALDEV_BASE_URL =
  (typeof window !== 'undefined' && (window as any).__RUNTIME_CONFIG__?.CALDEV_URL) || process.env.CALDEV_URL || "http://localhost:8443";

const caldevInstance = axios.create({
  baseURL: CALDEV_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

caldevInstance.defaults.headers["common"] = {
  Accept: "application/json",
  "Content-Type": "application/json",
  "X-App-Version": "1.0.0",
  "X-App-Name": "AirSend",
};

caldevInstance.interceptors.request.use(
  (config) => {
    const mid = getMid();
    if (mid) config.headers['X-Tenant-ID'] = mid;
    return config;
  },
  (error) => Promise.reject(error),
);

caldevInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      window.location.href = '/v2';
    }
    return Promise.reject(error);
  },
);

export { caldevInstance }