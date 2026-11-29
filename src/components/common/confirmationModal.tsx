"use client"

import { useEffect, useState } from 'react'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Archive } from 'lucide-react'

// A new key, so people who dismissed the old "under development" notice still see the closing notice once.
const SEEN_KEY = 'closingNoticeConfirmed'

interface ConfirmationModalProps {
    title: string
    message: string
    onConfirm: () => void
}
export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({ title, message, onConfirm }) => {
    const [isOpen, setIsOpen] = useState(false)

    useEffect(() => {
        const hasConfirmed = localStorage.getItem(SEEN_KEY)
        if (!hasConfirmed) {
            setIsOpen(true)
        }
    }, [])

    const handleConfirm = () => {
        localStorage.setItem(SEEN_KEY, 'true')
        setIsOpen(false)
        onConfirm()
    }

    return (
        <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
            <AlertDialogContent className="max-w-lg">
                <AlertDialogHeader>
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/10">
                            <Archive className="h-5 w-5 text-amber-500" />
                        </div>
                        <AlertDialogTitle className="text-xl">
                            Airsend Mail is closing soon
                        </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="pt-3 text-sm leading-relaxed">
                        Running Airsend Mail takes heavy infrastructure, so we&apos;ve decided to close it. Development
                        is complete and the project will be archived &mdash; no new features or updates are planned.
                        You can keep using it until it closes.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleConfirm}>
                        OK
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}
