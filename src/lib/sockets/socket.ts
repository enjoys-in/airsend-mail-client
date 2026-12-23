import { __config } from "@/constants/config";
import { io } from "socket.io-client";
import Cookies from "js-cookie";

/** Same user JWT the REST API sends (api.instance): the /mail handshake is authenticated with it. */
const accessToken = (): string =>
    Cookies.get("access_token") || (typeof window !== "undefined" ? localStorage.getItem("access_token") : null) || "";

export const appSocket = io(`${__config.APP.BASE_URL!}/mail`, {
    // Callback form: every (re)connect reads the current token
    auth: (cb) => cb({ token: accessToken() }),
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    transports: ['websocket', 'polling'],
}); // main namespace