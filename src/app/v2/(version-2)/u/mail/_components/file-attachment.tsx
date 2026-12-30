import React from 'react'
import { FileText, Download, FileImage, Share2, Info, Eye } from 'lucide-react'
import { FaFilePdf } from 'react-icons/fa'
import type { FileAttachmentInterface } from '@/lib/types/mail.interface'
import { cn } from '@/lib/utils'
import { attachmentKind, viewerMimeType } from '@/lib/mail/attachment-kind'
import { AttachmentPreview, attachmentBytes, type PreviewItem } from './attachment-preview'

const FileAttachment = ({
    attachments,
    messageId,
}: {
    attachments: FileAttachmentInterface[]
    messageId: string
}) => {
    const getDisplayName = (attachment: FileAttachmentInterface, index: number) =>
        attachment.filename ||
        (attachment.mimeType?.toLowerCase().includes('calendar') ? 'invite.ics' : `attachment-${index + 1}`)

    const getFileIcon = (filename?: string | null) => {
        const ext = (filename || '').split('.').pop()?.toLowerCase()
        switch (ext) {
            case 'pdf':
                return <FaFilePdf className="w-6 h-6 text-red-600" />
            case 'txt':
                return <FileText className="w-6 h-6 text-gray-300" />
            case 'jpg':
            case 'jpeg':
            case 'png':
            case 'gif':
                return <FileImage className="w-6 h-6 text-blue-500" />
            default:
                return <FileText className="w-6 h-6 text-gray-300" />
        }
    }

    // Images, PDFs and text open in the viewer (attachment-kind); the rest download
    const kinds = React.useMemo(
        () => attachments.map((a, i) => attachmentKind(a.mimeType, getDisplayName(a, i))),
        [attachments],
    )
    const previewItems = React.useMemo(() => {
        const items: (PreviewItem & { index: number })[] = []
        attachments.forEach((a, i) => {
            const kind = kinds[i]
            if (kind) items.push({ index: i, kind, name: getDisplayName(a, i), mimeType: a.mimeType, content: a.content as unknown as ArrayBuffer })
        })
        return items
    }, [attachments, kinds])
    const [previewIndex, setPreviewIndex] = React.useState<number | null>(null)
    const openPreview = (index: number) => {
        const at = previewItems.findIndex((p) => p.index === index)
        if (at >= 0) setPreviewIndex(at)
    }

    // One blob URL per image thumbnail, made once and released with the attachments (it was a new URL each render)
    const thumbnails = React.useMemo(
        () => attachments.map((a, i) =>
            kinds[i] === 'image'
                ? URL.createObjectURL(new Blob([attachmentBytes(a.content as unknown as ArrayBuffer) as BlobPart], { type: viewerMimeType('image', a.mimeType) }))
                : null),
        [attachments, kinds],
    )
    React.useEffect(() => () => {
        for (const url of thumbnails) if (url) URL.revokeObjectURL(url)
    }, [thumbnails])

    const saveFile = (content: unknown, name: string, mimeType?: string | null) => {
        const blob = new Blob([attachmentBytes(content as ArrayBuffer) as BlobPart], { type: mimeType || 'application/octet-stream' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = name
        document.body.appendChild(a)
        a.click()
        a.remove()
        URL.revokeObjectURL(url)
    }

    const handleDownload = (index: number) => {
        const attachment = attachments[index]
        saveFile(attachment.content, getDisplayName(attachment, index), attachment.mimeType)
    }

    return (
        <div className="space-y-4 p-4">
            {/* Header */}
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">
                    {attachments.length} attachment{attachments.length > 1 ? 's' : ''}
                </span>
                <span aria-hidden="true">•</span>
                <span>Scanned by Airsend</span>
                <Info aria-hidden="true" className="size-4 text-muted-foreground" />
            </div>

            {/* Attachments Grid */}
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {attachments.map((attachment, index) => {
                    const displayName = getDisplayName(attachment, index)
                    const opens = !!kinds[index]
                    return (
                    <div
                        key={`${displayName}-${index}`}
                        className="relative group overflow-hidden rounded-md border border-border bg-transparent shadow-sm"
                    >
                        {/* Media Preview */}
                        {thumbnails[index] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={thumbnails[index] as string}
                                alt={displayName}
                                className="h-40 w-full object-cover"
                            />
                        ) : (
                            <div className="h-40 w-full flex items-center justify-center bg-muted">
                                {getFileIcon(displayName)}
                            </div>
                        )}

                        {/* Overlay Info & Actions (visible on hover) */}
                        <div
                            // A click on the card opens it in the viewer (images, PDFs, text); its buttons do their own thing
                            onClick={opens ? () => openPreview(index) : undefined}
                            role={opens ? 'button' : undefined}
                            aria-label={opens ? `Open ${displayName}` : undefined}
                            className={cn(
                                'absolute inset-0 bg-black/60 text-white opacity-0 group-hover:opacity-100',
                                'transition-opacity duration-300 flex flex-col justify-between',
                                opens && 'cursor-pointer',
                            )}
                        >
                            {/* File Info */}
                            <div className="p-3">
                                <div className="truncate text-sm font-medium">{displayName}</div>
                                <div className="text-xs text-gray-300">{attachment.mimeType || 'application/octet-stream'}</div>
                            </div>

                            {/* Actions */}
                            <div className="p-3 flex items-center gap-2">
                                {opens && (
                                    <button
                                        type="button"
                                        aria-label={`Open ${displayName}`}
                                        title="Open"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            openPreview(index)
                                        }}
                                        className={cn(
                                            'inline-flex items-center justify-center',
                                            'rounded-md bg-white/15 text-white',
                                            'px-3 py-2 text-sm font-medium',
                                            'hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                                        )}
                                    >
                                        <Eye className="size-5" aria-hidden="true" />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    aria-label={`Download ${displayName}`}
                                    title="Download"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        handleDownload(index)
                                    }}
                                    className={cn(
                                        'inline-flex items-center justify-center',
                                        'rounded-md bg-primary text-primary-foreground',
                                        'px-3 py-2 text-sm font-medium',
                                        'hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                                    )}
                                >
                                    <Download className="size-5" aria-hidden="true" />
                                </button>
                                <div className="ml-auto flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                    <IconButton label="Share">
                                        <Share2 className="size-5" aria-hidden="true" />
                                    </IconButton>
                                </div>
                            </div>
                        </div>
                    </div>
                )})}
            </div>

            <AttachmentPreview
                items={previewItems}
                index={previewIndex}
                onIndexChange={setPreviewIndex}
                onClose={() => setPreviewIndex(null)}
                onDownload={(item) => saveFile(item.content, item.name, item.mimeType)}
            />
        </div>
    )
}

function IconButton({
    label,
    className,
    children,
    onClick,
}: {
    label: string
    className?: string
    children: React.ReactNode
    onClick?: () => void
}) {
    return (
        <button
            type="button"
            aria-label={label}
            onClick={onClick}
            className={cn(
                'inline-flex items-center justify-center rounded-md bg-muted text-foreground/90',
                'border border-border shadow-sm',
                'size-10 hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                className
            )}
        >
            {children}
        </button>
    )
}

export default FileAttachment
