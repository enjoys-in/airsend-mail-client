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
import { Sparkles } from 'lucide-react'

// A new key, so people who dismissed the old closing notice see once that AirSend is active again.
const SEEN_KEY = 'activeNoticeConfirmed'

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
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/10">
                            <Sparkles className="h-5 w-5 text-emerald-500" />
                        </div>
                        <AlertDialogTitle className="text-xl">
                            Airsend Mail is active
                        </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="pt-3 text-sm leading-relaxed">
                        Airsend Mail isn&apos;t closing. We&apos;re active again and development continues, with new
                        features and updates on the way. Your mail, domains and files stay exactly where they are.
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
