import React from 'react'

import { SpotToolbar } from '../../_components/SpotToolbar'
import { MailList } from '../../_components/mail'
import { MobileMailHeader } from './_components/MobileMailHeader'
import MailSplitWrapper from './_components/MailSplitWrapper'
import { VacationBanner } from './_components/VacationBanner'
import { MobileComposeButton } from '../../_components/mail/composeMail'

const MailTemplate = ({ children }: { children: React.ReactNode }) => {

    return (
        <div className="flex flex-col flex-1 min-w-0">
            <MobileMailHeader />
            <SpotToolbar />
            <VacationBanner />
            <MailList>
                <MailSplitWrapper>
                    {children}
                </MailSplitWrapper>
            </MailList>
            <MobileComposeButton />
        </div>
    )
}

export default MailTemplate