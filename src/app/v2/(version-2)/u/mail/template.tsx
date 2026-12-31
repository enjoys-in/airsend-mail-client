import React from 'react'

import { SpotToolbar } from '../../_components/SpotToolbar'
import { MailList } from '../../_components/mail'
import { MobileMailHeader } from './_components/MobileMailHeader'
import MailSplitWrapper from './_components/MailSplitWrapper'
import { VacationBanner } from './_components/VacationBanner'
import { MobileComposeButton } from '../../_components/mail/composeMail'

const MailTemplate = ({ children }: { children: React.ReactNode }) => {

    return (
        // On a desktop the mail screen is the window's height: the header and toolbar stay, and only the list (or the
        // open mail) scrolls, in its own area. Phones scroll the page as before.
        <div className="flex flex-col flex-1 min-w-0 md:min-h-0 md:overflow-hidden">
            <MobileMailHeader />
            <SpotToolbar />
            <VacationBanner />
            <MailList className="md:flex md:flex-1 md:min-h-0 md:flex-col">
                <MailSplitWrapper>
                    {children}
                </MailSplitWrapper>
            </MailList>
            <MobileComposeButton />
        </div>
    )
}

export default MailTemplate