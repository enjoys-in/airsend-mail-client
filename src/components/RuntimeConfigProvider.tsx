"use client"

import { useRef } from "react"
import { setSecurityConfig } from "@/lib/security"

/**
 * RuntimeConfigProvider — receives the client config from the server component (layout.tsx)
 * and stores it in module-level memory via setSecurityConfig().
 * Server-only settings are never passed here: request signing runs on the server only.
 */
export function RuntimeConfigProvider({
    encryptionKey,
    children,
}: {
    encryptionKey: string
    children: React.ReactNode
}) {
    const initialized = useRef(false)
    if (!initialized.current) {
        initialized.current = true
        setSecurityConfig({ encryptionKey })
    }
    return <>{children}</>
}
