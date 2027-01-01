"use client";
import React from "react";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Fragment } from "react";

import { useMailStore } from "@/store/mails";
import { capitalCase } from "change-case";
import { useParams, usePathname } from "next/navigation";
import { useSettingsStore } from "@/store/settings";
import { settingsLabel } from "./mail/settingsMenu";

import { RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CustomEventKey, useCustomEvent } from "@/hooks/use-custom-event";
const BreadcrumbInfo = React.memo(() => {
    const selected_mailbox = useMailStore((s) => s.selected_mailbox);
    const params = useParams();

    const activeItem = useSettingsStore((s) => s.activeItem);

    const { emit } = useCustomEvent(CustomEventKey.SyncSettings);
    const pathname = usePathname();

    return (
        <Fragment>
            <Breadcrumb>
                <BreadcrumbList>
                    <BreadcrumbItem>
                        {/* Mail folders only: not /v2/u/mail-merge */}
                        {/\/v2\/u\/mail(\/|$)/.test(pathname) && (
                            <>
                                <BreadcrumbLink href="/v2/u/mail/inbox">Mail</BreadcrumbLink>
                                <BreadcrumbSeparator />
                                <BreadcrumbPage>
                                    {capitalCase(selected_mailbox || (params as any)["folder"] || "Inbox")}
                                </BreadcrumbPage>
                            </>
                        )}
                        {pathname.includes("/v2/u/settings") && (
                            <>
                                <BreadcrumbLink href="/v2/u/mail">Settings</BreadcrumbLink>
                                <BreadcrumbSeparator />
                                <BreadcrumbPage>{settingsLabel(activeItem)}</BreadcrumbPage>
                                <BreadcrumbSeparator />
                                <Button
                                    onClick={emit}
                                    size={"icon"}
                                    variant={"ghost"}
                                    className="ml-2 rounded-full"
                                >
                                    <RefreshCcw />
                                </Button>

                            </>
                        )}
                    </BreadcrumbItem>
                </BreadcrumbList>
            </Breadcrumb>
        </Fragment>
    );
});

BreadcrumbInfo.displayName = "BreadcrumbInfo";

export default BreadcrumbInfo;