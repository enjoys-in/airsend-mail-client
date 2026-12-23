import { __config } from "@/constants/config";
import { io } from "socket.io-client";
import { readAccessToken } from "@/lib/api/access-token";

export const appSocket = io(`${__config.APP.BASE_URL!}/mail`, {
    // Callback form: every (re)connect reads the current token — the same user JWT the
    // REST API sends (api.instance); the /mail handshake is authenticated with it
    auth: (cb) => cb({ token: readAccessToken() }),
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    transports: ['websocket', 'polling'],
}); // main namespace