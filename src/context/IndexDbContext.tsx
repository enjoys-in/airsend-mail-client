"use client"
import React, { createContext } from 'react';
import { db, airsendDB } from '@/db';
import dynamic from "next/dynamic"
import { useAppSelector } from '@/store/hooks';
import { clearPlaintextCache } from '@/lib/mail/load-raw-mail';
const IdbSyncHookApi = dynamic(() => import("@/components/common/IdbSyncHookApi"), {
    ssr: false,
})

interface IndexDbContextProps {
    db: typeof db
    airsendDB: typeof airsendDB
}

export const IndexDbContext = createContext<IndexDbContextProps | undefined>(undefined);


export const IndexDbProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // Mails are stored per mailbox; message_id lookups resolve to the account on screen.
    // Set during render (idempotent) so it is in place before any child effect reads mails.
    const email = useAppSelector((state) => state.accounts.currAccount?.email)
    airsendDB.setMailAccount(email)
    // Account switch: the decrypted mails in memory go; each mailbox's ciphertext cache stays
    const previousEmail = React.useRef(email)
    React.useEffect(() => {
        if (previousEmail.current === email) return
        previousEmail.current = email
        clearPlaintextCache()
    }, [email])

    return (
        <IndexDbContext.Provider value={{ db, airsendDB }}>
            <IdbSyncHookApi />
            {children}
        </IndexDbContext.Provider>
    );
};
