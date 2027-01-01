'use client'
import React, { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
 
import { useAppSelector } from '@/store/hooks'
import { useSettingsStore } from '@/store/settings'
import { airsendDB } from '@/db'
import { enablePush, pushSupported, subscribeToPush, watchPushKey } from '@/lib/web-push'
import { toast } from 'sonner'
import { useFeatureAccess } from '@/hooks/use-feature-access'

/**
 * Offers new-mail push notifications once. Permission is asked only from the Allow click; with
 * permission already granted and push on in the settings, the subscription is refreshed quietly.
 */
export default function NotificationRequest() {
    const [isVisible, setIsVisible] = React.useState(false);
    const currAcc = useAppSelector((state) => state.accounts.currAccount)
    const pushOn = useSettingsStore((s) => s.settings?.notifications?.push_notification)
    // An organization member's notifications are their admin's: the browser is asked only when their admin turned push
    // on, and their answer doesn't change the setting
    const { isRestrictedSettings } = useFeatureAccess()

    useEffect(() => {
        if (!pushSupported() || !currAcc || currAcc.role !== "USER") return
        const timer = setTimeout(() => {
            if (Notification.permission === "granted") {
                if (pushOn) subscribeToPush().catch((err) => console.error("Push subscription failed", err))
                return
            }
            if ((!isRestrictedSettings || pushOn) && Notification.permission === "default" && localStorage.getItem('notificationPreference') === null) {
                setIsVisible(true)
            }
        }, 2000)
        return () => clearTimeout(timer)
    }, [currAcc, pushOn, isRestrictedSettings])

    // a VAPID key rotated on the server while the app is open: subscribe again with the new key
    useEffect(() => {
        if (!pushSupported() || !currAcc || currAcc.role !== "USER" || !pushOn) return
        return watchPushKey(() => useSettingsStore.getState().settings?.notifications?.push_notification === true)
    }, [currAcc, pushOn])

    const handleAllow = async () => {
        setIsVisible(false)
        let enabled = false
        try {
            enabled = await enablePush()
        } catch (err) {
            console.error("Push subscription failed", err)
        }
        localStorage.setItem('notificationPreference', enabled ? 'allowed' : 'denied')
        if (!enabled) {
            toast.error("Notifications are blocked or unavailable in this browser")
            return
        }
        if (isRestrictedSettings) return
        const current = useSettingsStore.getState().settings?.notifications
        const notifications = { ...(current ?? {}), push_notification: true } as NonNullable<typeof current>
        if (currAcc?.email) await airsendDB.updateNestedItem("settings", currAcc.email, "settings.notifications", notifications).catch(() => {})
        useSettingsStore.getState().setSettings({ notifications })
    }

    const handleConfirmDeny = () => {
        localStorage.setItem('notificationPreference', 'denied')
        setIsVisible(false)

    }

    return isVisible ? (
        <AnimatePresence>
            <motion.div
                key={"empty"}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.5 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="fixed inset-0 bg-black z-40"
            />
            <motion.div
                key={"notification"}
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="fixed bottom-0 left-0 right-0 md:bottom-4 md:right-4 md:left-auto z-50"
            >
                <Card className="w-full md:w-96 bg-white/90 dark:bg-gray-800/90 shadow-lg backdrop-blur-sm">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-2xl font-bold">Enable Notifications 🥹</CardTitle>
                        <Button variant="ghost" size="icon" onClick={handleConfirmDeny}>
                            <X className="h-4 w-4" />
                        </Button>
                    </CardHeader>
                    <CardContent>
                        <p className="text-gray-600 dark:text-gray-300">
                            Allow us to send you push notifications to stay updated.<br />
                            Please Dedo Na Permisssion, Fir Tumhe Kaise Pta Chalega Kisne Tumhe Kab or Kyu Yaad Kia.
                        </p>
                    </CardContent>
                    <CardFooter className="flex justify-between">
                        <Button variant="outline" onClick={handleConfirmDeny}>
                            Not Now
                        </Button>
                        <Button onClick={handleAllow} className="bg-blue-600 hover:bg-blue-700 text-white">
                            <Bell className="mr-2 h-4 w-4" /> Allow Notifications
                        </Button>
                    </CardFooter>
                </Card>
            </motion.div>
        </AnimatePresence>
    ) : null
}

