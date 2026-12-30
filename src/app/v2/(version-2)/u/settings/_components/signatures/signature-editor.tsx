"use client"

import React, { useEffect, useRef, useState } from "react"
import {
  Bold, Italic, Underline, Strikethrough, AlignLeft, AlignCenter, AlignRight,
  List, ListOrdered, Link2, ImageIcon, Superscript, Subscript, Unlink, Code2
} from "lucide-react"
import DOMPurify from "dompurify"
import { cn } from "@/lib/utils"
import { normalizeHref } from "@/app/v2/(version-2)/u/compose/_components/mail-editor/link-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

/**
 * Signature HTML safe to keep: tables, inline styles, links and images stay (what signature generators make);
 * scripts, styles, forms and frames go. A whole page pasted keeps only its body.
 */
export function cleanSignatureHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: ["style", "script", "form", "input", "button", "textarea", "select", "iframe", "object", "embed", "meta", "link", "base"],
    ADD_ATTR: ["target"],
  }).trim()
}

/** Plain text pasted that is HTML code (e.g. a signature copied from a generator's "copy HTML"). */
function looksLikeHtml(text: string): boolean {
  const t = text.trim()
  if (!/^<[a-z!][\s\S]*>$/i.test(t)) return false
  const doc = new DOMParser().parseFromString(t, "text/html")
  return doc.body.querySelector("*") !== null
}

/** Plain text as HTML: escaped, line breaks kept. */
function textAsHtml(text: string): string {
  const div = document.createElement("div")
  div.textContent = text
  return div.innerHTML.replace(/\r?\n/g, "<br>")
}

interface SignatureEditorProps {
  value: string
  onChange: (value: string) => void
}

/** What the link or image box works on: the selection when it was opened, and the link the caret was in. */
interface Target {
  kind: "link" | "image"
  range: Range
  link: HTMLAnchorElement | null
}

function UrlForm({ target, onApply, onRemove }: {
  target: Target
  onApply: (url: string, text: string) => void
  onRemove: () => void
}) {
  const isImage = target.kind === "image"
  const [url, setUrl] = useState(target.link?.getAttribute("href") ?? "")
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  // Nothing selected: the link needs a text of its own
  const needsText = !isImage && !target.link && target.range.collapsed

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation() // events of a popover reach the form around the editor
        const href = normalizeHref(url)
        if (!href || (isImage && !/^https?:/i.test(href))) {
          setError(isImage ? "Enter the web address of an image" : "Enter a web address, email or phone number")
          return
        }
        onApply(href, text.trim())
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="signature-url" className="text-xs">{isImage ? "Image address" : "Link"}</Label>
        <Input
          id="signature-url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setError(null)
          }}
          placeholder={isImage ? "https://example.com/logo.png" : "Web address, email or phone"}
          className="h-8 text-xs"
        />
      </div>
      {needsText && (
        <div className="space-y-1">
          <Label htmlFor="signature-link-text" className="text-xs">Text to show (optional)</Label>
          <Input id="signature-link-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="My website" className="h-8 text-xs" />
        </div>
      )}
      {error && <p role="alert" className="text-[11px] text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        {target.link && (
          <Button type="button" size="sm" variant="ghost" onClick={onRemove} className="h-8 gap-1.5 text-xs text-destructive hover:text-destructive">
            <Unlink className="h-3.5 w-3.5" /> Remove
          </Button>
        )}
        <Button type="submit" size="sm" className="h-8 text-xs">{isImage ? "Insert" : target.link ? "Save" : "Add link"}</Button>
      </div>
    </form>
  )
}

export function SignatureEditor({ value, onChange }: SignatureEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  // The last value we emitted, so our own changes don't reset innerHTML; null until the stored signature is shown
  const lastEmittedRef = useRef<string | null>(null)
  const [target, setTarget] = useState<Target | null>(null)
  // HTML code view: the signature's source in a text box, null in the formatted view
  const [source, setSource] = useState<string | null>(null)

  // Clear contentEditable DOM on unmount to prevent React "removeChild" errors
  useEffect(() => {
    const editor = editorRef.current
    return () => {
      if (editor) {
        while (editor.firstChild) editor.removeChild(editor.firstChild)
      }
      lastEmittedRef.current = null
    }
  }, [])

  // Only update innerHTML when value changes from an external source
  useEffect(() => {
    if (editorRef.current && value !== lastEmittedRef.current) {
      editorRef.current.innerHTML = value
      lastEmittedRef.current = value
    }
  }, [value])

  const formatText = (tag: string) => {
    const selection = document.getSelection()
    if (!selection || selection.rangeCount === 0) return

    const range = selection.getRangeAt(0)
    const content = range.extractContents()

    const el = document.createElement(tag)
    el.appendChild(content)
    range.insertNode(el)

    // Move the caret after the inserted element
    range.setStartAfter(el)
    range.setEndAfter(el)
    selection.removeAllRanges()
    selection.addRange(range)

    updateContent()
  }

  const updateContent = () => {
    if (editorRef.current) {
      const html = editorRef.current.innerHTML
      lastEmittedRef.current = html
      onChange(html)
    }
  }

  /**
   * Paste: formatted content (a web page, Word, Gmail) and HTML code alike come in as the signature they make,
   * cleaned (cleanSignatureHtml); any other text as text.
   */
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const editor = editorRef.current
    if (!editor) return
    const html = e.clipboardData.getData("text/html")
    const text = e.clipboardData.getData("text/plain")
    if (!html && !text) return // e.g. an image file: the browser's own paste
    e.preventDefault()
    // HTML code copied from a code editor or GitHub also carries a highlighted copy of that code: the code wins
    const isCode = looksLikeHtml(text) && (!html || (new DOMParser().parseFromString(html, "text/html").body.textContent ?? "").includes("<"))
    const markup = isCode ? cleanSignatureHtml(text) : html ? cleanSignatureHtml(html) : textAsHtml(text)
    if (!markup) return

    const selection = document.getSelection()
    let range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null
    if (!range || !editor.contains(range.commonAncestorContainer)) {
      range = document.createRange()
      range.selectNodeContents(editor)
      range.collapse(false)
    }
    range.deleteContents()
    const fragment = range.createContextualFragment(markup)
    const last = fragment.lastChild
    range.insertNode(fragment)
    if (last) {
      const caret = document.createRange()
      caret.setStartAfter(last)
      caret.collapse(true)
      selection?.removeAllRanges()
      selection?.addRange(caret)
    }
    updateContent()
  }

  /** Into the HTML code view, or back to the formatted one with the code as written (cleaned). */
  const toggleSource = () => {
    const editor = editorRef.current
    if (!editor) return
    if (source === null) {
      setTarget(null)
      setSource(editor.innerHTML)
      return
    }
    const clean = cleanSignatureHtml(source)
    editor.innerHTML = clean
    lastEmittedRef.current = clean
    onChange(clean)
    setSource(null)
  }

  const handleSourceChange = (code: string) => {
    setSource(code)
    const clean = cleanSignatureHtml(code)
    lastEmittedRef.current = clean
    onChange(clean)
  }

  /** Remembers the selection (the end of the signature when there is none in it): the box takes the focus. */
  const openTarget = (kind: Target["kind"]) => {
    const editor = editorRef.current
    if (!editor) return
    const selection = document.getSelection()
    let range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null
    if (!range || !editor.contains(range.commonAncestorContainer)) {
      range = document.createRange()
      range.selectNodeContents(editor)
      range.collapse(false)
    }
    const node = range.commonAncestorContainer
    const link = (node instanceof Element ? node : node.parentElement)?.closest("a") ?? null
    setTarget({ kind, range, link: link && editor.contains(link) ? link : null })
  }

  /** Puts the caret after `node`, saves the change and closes the box. */
  const finish = (node: Node) => {
    setTarget(null)
    updateContent()
    editorRef.current?.focus()
    const caret = document.createRange()
    caret.setStartAfter(node)
    caret.collapse(true)
    const selection = document.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(caret)
  }

  const applyTarget = (url: string, text: string) => {
    if (!target) return
    const { kind, range, link } = target
    if (kind === "image") {
      const img = document.createElement("img")
      img.src = url
      img.alt = "Image"
      img.style.maxWidth = "100%"
      range.collapse(false)
      range.insertNode(img)
      return finish(img)
    }
    if (link) {
      link.setAttribute("href", url)
      return finish(link)
    }
    const anchor = document.createElement("a")
    anchor.setAttribute("href", url)
    if (range.collapsed) {
      anchor.textContent = text || url.replace(/^(mailto|tel):/i, "")
    } else {
      anchor.appendChild(range.extractContents())
      // a link can't hold other links: keep their text
      anchor.querySelectorAll("a").forEach((inner) => inner.replaceWith(...inner.childNodes))
    }
    range.insertNode(anchor)
    finish(anchor)
  }

  const removeLink = () => {
    const link = target?.link
    if (!link) return
    const last = link.lastChild
    link.replaceWith(...link.childNodes)
    if (last) finish(last)
    else {
      setTarget(null)
      updateContent()
    }
  }

  const urlButton = (kind: Target["kind"], label: string, icon: React.ReactNode) => (
    <Popover open={target?.kind === kind} onOpenChange={(open) => (open ? openTarget(kind) : setTarget(null))}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={label}
          aria-label={label}
          onMouseDown={(e) => e.preventDefault()} // keep the text selected
          className="p-1 hover:bg-gray-800 rounded"
        >
          {icon}
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-72 p-3" onCloseAutoFocus={(e) => e.preventDefault()}>
        {target?.kind === kind && <UrlForm target={target} onApply={applyTarget} onRemove={removeLink} />}
      </PopoverContent>
    </Popover>
  )

  const wrapWith = (tag: keyof HTMLElementTagNameMap) => () => formatText(tag)

  const insertList = (ordered: boolean) => {
    const tag = ordered ? "ol" : "ul"
    formatText(tag)
  }

  const justify = (align: "left" | "center" | "right") => {
    if (editorRef.current) {
      editorRef.current.style.textAlign = align
      updateContent()
    }
  }

  return (
    <div className="space-y-2">
      <div className="border border-gray-700 rounded-md overflow-hidden">
        {/* Stays mounted in the code view (hidden) so the formatted view comes back as it was */}
        <div
          ref={editorRef}
          contentEditable
          dir="ltr"
          onInput={updateContent}
          onPaste={handlePaste}
          aria-label="Signature"
          className={cn(
            "min-h-[100px] text-left p-2 font-mono text-sm bg-white text-black [&_a]:text-blue-600 [&_a]:underline",
            source !== null && "hidden"
          )}
        />
        {source !== null && (
          <textarea
            value={source}
            onChange={(e) => handleSourceChange(e.target.value)}
            spellCheck={false}
            dir="ltr"
            aria-label="Signature HTML"
            placeholder="<table>…</table>"
            className="block w-full min-h-[160px] resize-y p-2 font-mono text-xs bg-white text-black outline-none"
          />
        )}

        <div className="bg-black border-t border-gray-700 p-1 flex items-center gap-1 overflow-x-auto">
          {/* Formatting acts on the formatted view only */}
          <fieldset disabled={source !== null} className="contents [&_button:disabled]:opacity-40">
          <button onClick={wrapWith("strong")} className="p-1 hover:bg-gray-800 rounded"  type="button" ><Bold className="h-4 w-4" /></button>
          <button onClick={wrapWith("em")} className="p-1 hover:bg-gray-800 rounded" type="button" ><Italic className="h-4 w-4" /></button>
          <button onClick={wrapWith("u")} className="p-1 hover:bg-gray-800 rounded" type="button" ><Underline className="h-4 w-4" /></button>
          <button onClick={wrapWith("s")} className="p-1 hover:bg-gray-800 rounded" type="button" ><Strikethrough className="h-4 w-4" /></button>
          <button onClick={wrapWith("sub")} className="p-1 hover:bg-gray-800 rounded" type="button" ><Subscript className="h-4 w-4" /></button>
          <button onClick={wrapWith("sup")} className="p-1 hover:bg-gray-800 rounded" type="button" ><Superscript className="h-4 w-4" /></button>

          <div className="h-4 border-r border-gray-700 mx-1"></div>

          <button onClick={() => insertList(false)} className="p-1 hover:bg-gray-800 rounded" type="button" ><List className="h-4 w-4" /></button>
          <button onClick={() => insertList(true)} className="p-1 hover:bg-gray-800 rounded" type="button" ><ListOrdered className="h-4 w-4" /></button>

          <div className="h-4 border-r border-gray-700 mx-1"></div>

          <button onClick={() => justify("left")} className="p-1 hover:bg-gray-800 rounded" type="button" ><AlignLeft className="h-4 w-4" /></button>
          <button onClick={() => justify("center")} className="p-1 hover:bg-gray-800 rounded" type="button" ><AlignCenter className="h-4 w-4" /></button>
          <button onClick={() => justify("right")} className="p-1 hover:bg-gray-800 rounded" type="button" ><AlignRight className="h-4 w-4" /></button>

          <div className="h-4 border-r border-gray-700 mx-1"></div>

          {urlButton("link", "Link", <Link2 className="h-4 w-4" />)}
          {urlButton("image", "Image", <ImageIcon className="h-4 w-4" />)}
          </fieldset>

          <button
            type="button"
            onClick={toggleSource}
            title={source === null ? "Edit HTML" : "Back to formatted text"}
            aria-label={source === null ? "Edit HTML" : "Back to formatted text"}
            aria-pressed={source !== null}
            className={cn("ml-auto p-1 hover:bg-gray-800 rounded flex items-center gap-1 text-xs", source !== null && "bg-gray-800")}
          >
            <Code2 className="h-4 w-4" /> HTML
          </button>
        </div>
      </div>
    </div>
  )
}
