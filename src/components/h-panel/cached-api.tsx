"use client"

import { Fragment, type ReactNode } from "react"
import { SomethingWentWrong } from "@/components/common/SomethingWentWrong"
import { RowsSkeleton, PageShell, Panel } from "@/components/h-panel/kit"
import { useCachedApis, type CachedApiOptions } from "@/hooks/use-cached-api"

type Single = { url: string; urls?: never; children: (result: any) => ReactNode }
type Many = { urls: string[]; url?: never; children: (results: any[]) => ReactNode }

type Props = (Single | Many) &
  CachedApiOptions & {
    /** While nothing is known yet (no stored copy, API not answered). */
    loading?: ReactNode
    /** When there is nothing to show and the API failed (axios error, or ApiResultError for success:false). */
    error?: (error: unknown) => ReactNode
    /**
     * Remount the children when the data changes (default true), so components that copy their
     * props into state pick up the refreshed data. Only on a real content change.
     */
    remountOnChange?: boolean
  }

/**
 * Renders h-panel data from the IndexedDB cache at once and refreshes it from the API in the
 * background (see hooks/use-cached-api.ts). Use for any page that reads admin APIs.
 *
 *   <CachedApi url="/api/v1/admin/users">{(users) => <UserManagement users={users} />}</CachedApi>
 */
export function CachedApi(props: Props) {
  const urls = props.urls ?? [props.url as string]
  const { results, isLoading, error, version } = useCachedApis(urls, { policy: props.policy })
  const ready = results.every((r) => r !== undefined)

  if (!ready) {
    if (error && !isLoading) return <>{props.error ? props.error(error) : <SomethingWentWrong />}</>
    return <>{props.loading ?? <DefaultLoading />}</>
  }
  const content = props.urls ? (props.children as Many["children"])(results) : (props.children as Single["children"])(results[0])
  return <Fragment key={props.remountOnChange === false ? "static" : version}>{content}</Fragment>
}

function DefaultLoading() {
  return (
    <PageShell>
      <Panel>
        <RowsSkeleton rows={6} />
      </Panel>
    </PageShell>
  )
}
