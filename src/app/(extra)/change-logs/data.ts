export const CHANGE_LOGS = [
    {
        date: "January 1, 2027",
        version: "2",
        color: "from-teal-500 via-emerald-600 to-green-600",
        versionNumber: "2.13.1",
        improvements: [
            "Groups — Give a team one address, like team@yourdomain: mail sent to it reaches every member. Admins create groups in the admin panel under Organization → Groups, and add members by hand or let the group include every mailbox of the organization or of one domain, with new mailboxes joining by themselves",
            "Who Can Write to a Group — Let anyone send to a group, only people in your organization, or only its members, and choose whether replies go back to the whole group",
            "Booking Pages — Share a public page where people book a time with you: pick the meeting lengths, your weekly hours, time zone, buffers, notice and how far ahead people can book in Settings → Calendar → Booking page. Guests pick a slot in their own time zone and get add-to-calendar links; you see and cancel bookings in the same place",
            "Share Your Booking Link — Copy it from the calendar toolbar, or use Insert booking link in the composer to add “Book a time with me” to a mail",
            "Message Priority — Mark a mail High, Normal or Low priority when you send it; high and low priority mail shows an arrow before the subject in the list and a note in the open mail, and drafts keep their priority",
            "A Tidier Formatting Bar — Composer tools that don't fit on the bar move into More formatting instead of scrolling sideways; a wide or expanded composer still shows every tool",
            "Organization Settings for Members — Organization members see IMAP & SMTP, calendar, contacts and Privacy Shield settings read-only, with a note that the organization admin manages them",
            "Admin Panel: Organization in One Place — Groups, shared mailboxes and the directory are now tabs of the Organization section; only mailboxes and domains that belong to an organization appear there, and shared mailboxes can be filtered and created per domain",
            "Admin Panel: Security & Mailbox Settings — Require two-factor sign-in for every member of an organization and turn passkeys on or off for all of them; each organization mailbox gets a settings page with its limits (aliases, forwarding, catch-all) and its encryption key, which can be changed and all mail re-encrypted with the new key",
            "Admin Panel: IMAP per Mailbox — Turn IMAP on or off for a mailbox from its menu; turning it off signs out mail apps and asks first",
            "Admin Panel: Tenants — Select several tenants and suspend, reactivate, ban, clean up or delete them in one go, schedule a delete or cleanup for later (and cancel it), and see when each tenant was last active",
        ],
        bugfixes: [
            "A reply popped out of the inline reply box keeps what you wrote, its recipients and its attachments, and is saved as a draft",
            "A minimized compose window keeps what you wrote when you open it again",
            "Signatures in the composer show as the recipient will see them, and stay readable in dark mode",
            "Pasted or typed lists of recipients always split into separate addresses, also on phones, and Cc and Bcc can be typed in right after opening them",
            "A mail sent to many people no longer widens the reading pane: the first three recipients show, and the rest on hover and in the details",
            "A theme change is always saved, even when made right after the page opens",
            "Voice dictation writes words for short clips, and no longer comes back empty after an update",
            "A workspace that is turned off shows a warning in the admin panel instead of settings that can't be changed",
            "Organization pages in the admin panel use the full width, and a failed organization delete says so",
        ],
    },
    {
        date: "January 1, 2027",
        version: "2",
        color: "from-sky-500 via-blue-600 to-violet-600",
        versionNumber: "2.13.0",
        improvements: [
            "Voice Dictation & Commands — Turn on Voice in Settings → Messages and composing to download a small speech model once (it runs on your device, so your audio never leaves it). Then click the microphone in the composer and your words are written into the email as you speak, with a Listening… caption at the bottom; the microphone in the top bar takes commands like “Open inbox”, “Go to sent” or “New email”. English only for now",
            "Inbox Categories — Primary, Promotions, Social and Updates tabs sort your inbox, with unread counts per tab and a way to move a conversation to another one",
            "Swipe to Act — Swipe a mail row left or right on touch screens to archive, delete, star or mark it read, and choose what each swipe does",
            "A Calmer Mail Screen — The mailbox fills the window with pages at the bottom, shorter rows and a clearer hover; the selection toolbar slides in over the list instead of pushing it down",
            "Attachment Viewer — Open image, PDF and text attachments in a viewer without downloading them; PDFs also open in browsers that can't show them on their own",
            "Themes & Accent Colors — Pick a theme and an accent color, and light, dark, system or scheduled mode; your choice is saved with your account and follows you to every device",
            "Fuller Mail Details — The details under the sender now show every To and Cc address, the mailing list a mail came through, reply-to and mailed-by, with names in any language shown as written",
            "Know Who Wrote — A verified tick for senders that pass DMARC, sender logos in the list and the mail view, and your own profile picture on mail you sent",
            "Allow Images From a Sender — Load images once, or always for a sender you trust",
            "Clearer Status Icons — Starred, pinned and important mail show filled icons, and the row's hover buttons show whether a mail is starred, important or unread",
            "Plus Addressing — Mail to you+anything@yourdomain arrives in your mailbox, so you can hand out tagged addresses like you+shopping@ and filter on them",
            "Shared Mailboxes, Further — Sign in to a shared mailbox from mail apps over IMAP and send as it over SMTP; shared mailboxes also show in your own account under Shared/, with all mail next to the unread count, a refresh per folder, a folder menu and new mail arriving live",
            "Signatures — Build a signature with the new builder, or paste a signature or its HTML code, with links and images",
            "Smarter Composing — A warning before sending to unknown recipients outside your organization, replies that stay in their conversation in every mail app, and the writing direction setting now applies",
            "Folders & Sidebar — Color your system mailboxes (or choose No color), right-click any folder for its menu, and see the storage of the mailbox you have open",
            "Contacts & Calendar — Contacts are shown as a table, and calendar events can be duplicated from their right-click menu",
            "Phones & Tablets — Mail, calendar, files, Workspace chat, calls and Tasks were reworked for touch screens, with a split view on tablets and a Profile tab on phones",
            "Sync All — One button in the top bar refreshes every mailbox, and a mailbox reloads only when its counts changed",
            "Admin Panel — Sign in with Google or a one-time code sent by email (new admins set up their name first); aliases are optional when adding a user and are saved with the mailbox; Templates & SMTP providers now point to Notifuse for templates, campaigns and other sending providers",
        ],
        bugfixes: [
            "The conversation count next to the sender is readable",
            "The notification dot in the top bar shows only when there is something new",
            "Folder color settings now apply",
            "Choosing how many conversations a page shows now loads that many",
            "A new mail reloads the list once, and Star and Important are named as in other mail apps",
            "Mark as read or unread updates the row right away, in shared mailboxes too",
            "Shared mailbox mails open instead of loading forever, and their counts show like your own mailboxes'",
            "The storage bar refreshes after deleting from a trash or emptying it",
            "Shared Mailboxes is hidden in the sidebar when nothing is shared with you",
            "The compose button and composer windows show on phones",
            "Spam no longer shows sender logos",
            "The sender's picture in the mail view matches the list",
            "The support chat keeps its form defaults, fits dark mode, and steps aside while you compose",
            "The loading screen's logo is larger and visible in the light theme",
            "Settings now show that Spam and Trash are always kept apart and that labels stay on moved mail",
            "Security improvements to admin sign-in",
        ],
    },
    {
        date: "December 25, 2026",
        version: "2",
        color: "from-amber-500 via-orange-600 to-rose-600",
        versionNumber: "2.12.0",
        improvements: [
            "Android App — Airsend is now an app for Android 8 or later on 64-bit phones: mail, calendar, contacts, files, Workspace chat, and calls and meetings that go on in a small window while you read. Download the APK from the home page and open it; it isn't on Google Play yet, so Android asks you to allow your browser to install apps",
            "Windows Desktop App — Airsend is now an app for 64-bit Windows 10 and 11: mail with offline reading, calendar, contacts, files, Workspace chat, and calls and meetings in one window. Download and run airsend-mail-windows-x64-setup.exe from the home page; if Windows shows a warning, choose More info, then Run anyway, as the app isn't code-signed yet",
            "Files, Redesigned — Files now looks and works like your mailbox: a sidebar with My files, Shared with me, Shared by me, Recent, Starred, Photos & videos and Trash, breadcrumbs, a familiar file list, sort and type filters that are remembered, and a menu button on phones",
            "Viewer, Thumbnails & Details — Open images, videos, PDFs and documents in the built-in viewer, see thumbnails in the list, and check an item's details in a side panel",
            "Sharing & Public Links — Share files and folders with people as viewers, or with anyone who has the link, with an optional expiry date and password; a link opens a public page with previews and ZIP download, and shared items are marked in the list",
            "Search, Starred & Trash — Search by name, type, date and owner, star what you use most, and restore anything you delete from Trash for 30 days",
            "Folders, Selection & ZIP — Create folders from New, the sidebar or a right-click, upload whole folders, select several items to move, delete or download as one ZIP, and upload a ZIP to unpack it into a folder",
            "Uploads That Keep Going — Large uploads are resumable: they continue while you move around Airsend, pick up again after a reload, and show their progress in a floating upload panel; Workspace chat attachments and team files use the same queue",
            "Bring Your Own Storage — Each organization connects its own Amazon S3 or S3-compatible bucket, Google Drive with its own OAuth client, or a Telegram group or channel with its own Telegram app, and can check, edit and reconnect them from Files settings",
            "Files Opens Instantly — Folder lists and storage settings (names and details only, never the contents of your files) are kept on your device, so Files opens at once and still shows your files while the service is unreachable",
            "Faster Folders — Files checks your sign-in once per visit instead of on every click, and opening folders or going back and forward no longer reloads the page, so folders open noticeably faster",
            "Faster Tasks — Tasks now loads only the page you open instead of the whole app at once, checks your sign-in once per visit instead of on every click or tab switch, and opening a task or changing a filter no longer reloads the page",
            "New Mail Composer — A new editor with checks before sending (a mentioned attachment that is missing, an empty subject, recipients outside your organization), undo send, and scheduled send with a Scheduled view to send now, reschedule or cancel",
            "Send From the Right Address — The From list offers your accounts, aliases and the shared mailboxes you can send as, and inline replies go out from the address the mail was sent to",
            "Mail Rules & Vacation Replies — Build rules with conditions and actions, test them, and apply them to mail you already have; set a vacation reply for a range of days, with a banner while it is on",
            "Snooze, Mute & Labels — Snooze mail until later, mute busy threads, label mail from the right-click and message menus, and manage your folders and labels in Settings",
            "Block & Not Spam, Your Way — Block a sender or their whole domain and choose whether their mail goes to Spam or bounces; Not spam can always allow the sender or their domain, listed under Allowed Senders",
            "Tidier Mail Sidebar — Every system mailbox shows once, by one name (Trash and Deleted, Spam and Junk, Sent and Sent Items are one), shared mailboxes show who shared them, and your next meeting sits at the top with a Join button",
            "Import Mail — Bring mail over from another provider with IMAP in Settings → Import, pick the folders and follow the progress of each one",
            "Mail in AI Connectors — Connect Claude, ChatGPT and other assistants to your mail as well as your calendar, choose what they may do (read-only by default) and see what they did",
            "Faster Everywhere — Mail bodies, settings, calendar, phone and Workspace history are kept on your device and refreshed in the background, so every app opens at once; signing out keeps this data for your next sign-in, and you can clear it from the device at any time",
            "Support Chat — Ask the in-app support chat about any part of Airsend, open a ticket with screenshots or a short recording and get an AS- reference, follow your tickets under My tickets, get instant AI answers when AI is on for your account, and rate the help you got",
            "Calendar — Right-click events and empty time slots to open, duplicate, copy or add a meeting link, and manage app passwords for calendar apps in Settings → Calendar",
            "Contacts — Settings → Contacts keeps your address books: add, edit, search and group contacts, and sync them with your phone and other mail apps over CardDAV every 5 minutes or as often as you choose. People who write to you are suggested in To, Cc and Bcc and kept in their own address book, without newsletters and no-reply addresses",
            "Admin Panel — Webhooks with delivery logs and redelivery, wildcard subdomains and a catch-all mailbox per domain, a Support tickets page, DNS checks that explain why a record does not verify (SRV records included), and faster admin pages",
            "Mail Apps — Apps signed in with Airsend can send mail over SMTP with OAuth2, and the IMAP & SMTP guide lists the exact settings to use",
        ],
        bugfixes: [
            "A cancelled scheduled mail now reopens with its attachments and inline images",
            "Folders named like Trash, Junk or Sent Items now act as that mailbox in menus, rules and moves",
            "Mailbox lists and folder counts no longer reload on every navigation, and counts change only for the mailbox they belong to",
            "An organization logo is saved as soon as it is uploaded while editing, and a logo that can't load falls back to the initial",
            "A mail whose body can't load is no longer removed",
            "Signing out from the top bar asks first when uploads are still running",
            "Meet checks who is in a meeting far less often, and never while the tab is hidden",
            "Domain checks accept valid SPF, DMARC, DKIM and MX records however they are written",
            "Link, image and push notification settings now take effect, and you can change your password and see your mailbox PGP key in Settings",
            "Security improvements across sign-in, sessions and stored data",
        ],
    },
    {
        date: "December 19, 2026",
        version: "2",
        color: "from-fuchsia-600 via-purple-600 to-indigo-600",
        versionNumber: "2.11.0",
        improvements: [
            "AI Connectors — Use your Airsend Calendar from Claude, ChatGPT and other AI assistants: they can list your calendars and events, create, change and delete events (attendees get the usual invitations and updates), and check when teammates are busy",
            "One-Click Connect — Add https://calender.airsend.in/mcp as a custom connector in Claude or ChatGPT, sign in to Airsend and click Allow; the assistant stays connected and renews its access by itself",
            "Personal API Keys — Create calendar keys for Claude Code, Cursor and scripts in Settings → AI connectors, with optional expiry; each key is shown once and can be revoked at any time",
            "Connected Apps — See every assistant you allowed, when it was last used, and remove its access in one click",
        ],
        bugfixes: [
            "AI connectors are available to organization members and hidden from guest accounts",
            "The web client version now comes from a single place, so the banner, sidebar and changelog always agree",
        ],
    },
    {
        date: "December 15, 2026",
        version: "2",
        color: "from-emerald-600 via-teal-600 to-cyan-600",
        versionNumber: "2.10.0",
        improvements: [
            "Shared Mailboxes & Folders — Share an entire mailbox or specific folders with Read, Manage, or Send As permissions, and open delegated mailboxes straight from the new Shared Mailboxes section in the sidebar",
            "External Collaborator Invites — Invite guests outside your domain to collaborate on shared mailboxes and folders with a streamlined invitation acceptance flow",
            "App Access & Directory Controls — Admins can enable or customize per-user access across Mail, Calendar, Files, Tasks, Workspace, and Meet from the organization directory",
            "Passkeys & Two-Factor Authentication — Sign in faster with device Passkeys (Touch ID, Face ID, Windows Hello, or security keys) and add authenticator app 2FA with recovery backup codes from Security Settings",
            "Security Policy Controls — Organization admins can require first-login password changes, enforce 2FA, and manage Passkey availability, while independent accounts manage their own security preferences",
            "Live Call Presence — When you join a call or meeting, your Workspace availability automatically updates to reflect that you are in a call",
            "Instant Session & Access Sync — Permission changes, shared mailbox updates, and account suspensions take effect in real time without manual refreshes",
        ],
        bugfixes: [
            "Restricted shared mailboxes from being accessed via direct standalone login",
            "Enforced delegate permission checks across compose, reply, forward, move, archive, and delete actions inside shared mailboxes",
            "Disabled non-applicable settings tabs for organization-managed accounts and guest collaborators",
        ],
    },
    {
        date: "November 20, 2026",
        version: "2",
        color: "from-blue-600 via-indigo-600 to-violet-600",
        versionNumber: "2.9.0",
        improvements: [
            "Tasks & Ticket Management — Full-featured ticket tracking with Kaneo-powered Kanban boards, lists, ticket priorities, statuses, tags, and issue workflows right inside Airsend",
            "Files & Cloud Storage — Integrated file management to upload, organize, preview, tag, and securely share documents, media, and attachments with multi-provider storage",
            "Unified Workspaces — Slack + Microsoft Teams combo: real-time collaborative workspace featuring channels, direct messages, voice rooms, message threads, reactions, and team presence",
            "Airsend Meet — Google Meet-grade video conferencing with high-definition video/audio, screen sharing, green room lobby, dynamic participant grid, whiteboard, and instant room generation",
            "Meeting Bot — Intelligent automated meeting assistant that attends scheduled or instant calls, transcribes discussions, summarizes key points, and records action items",
            "Calendar & Event Scheduling — CalDAV-integrated event manager with day/week/month views, time zone conversion, meeting links, and inbox RSVP integration",
            "Revamped Unified Suite Design — Polished, consistent modern theme across all modules (Mail, Calendar, Files, Tasks, Workspace, Meet) with unified navigation, faster switcher, and full dark/light mode refinement",
            "Products & Suite Linking — All core apps and tools are now linked seamlessly across the landing mega menu, app switcher, and top-level navigation",
        ],
        bugfixes: [
            "Fixed cross-module navigation state persistence and theme synchronization",
            "Improved sidebar responsiveness and secondary panel loading across all screen sizes",
            "Fixed status indicator rendering across voice channels and live call rooms",
        ]
    },
    {
        date: "November 18, 2026",
        version: "2",
        color: "from-sky-500 to-indigo-600",
        versionNumber: "2.8.0",
        improvements: [
            "RSVP from the Inbox — Mails with a calendar invite now show an RSVP button in the mail list; see the event details and answer Yes, Maybe or No without opening the mail",
            "Invite Details at a Glance — The RSVP popup shows the event title, time with time zone, location, meeting link and how many people are going",
            "Faster Invites — An invite is loaded only when you open its RSVP popup, and opening the mail afterwards no longer loads it again",
            "Version in Mail — The Airsend web client version now shows at the bottom of the mail sidebar and links to this changelog",
        ],
        bugfixes: [
            "Fixed the landing page banner showing an old version number",
        ]
    },
    {
        date: "November 17, 2026",
        version: "2",
        color: "from-teal-500 to-rose-600",
        versionNumber: "2.7.0",
        improvements: [
            "Calendar Stays Up to Date — Events added, changed or removed on another device now show up in your calendar automatically, no refresh needed",
            "Repeating Events — Daily, weekly, monthly and yearly events, including changes to a single occurrence, are now fully supported",
            "Guests & Time Zones — Add guests to an event and pick the time zone it happens in",
            "Upcoming Meetings in Mail — The meetings list in your mail sidebar now keeps itself current, even if you never open the calendar",
            "Cleaner Calendar Look — Easier-to-read day and week views, better event cards and smoother date navigation",
            "Faster Folders — Mail folders now load instantly from what's already on your device and only fetch again when something has changed",
            "Whole Conversations — Archiving, deleting or moving a message now applies to the entire conversation at once",
            "Accurate Counts — Unread and total numbers next to your folders update right away after every action",
            "Multi-Account Mail — The same message in two of your accounts is now kept separate, so nothing gets mixed up",
            "Push Notifications — Get notified about new mail even when Airsend is closed",
            "Draft Auto-Save — Drafts are now saved automatically while you write in the new composer",
            "Recipient Names — Recipients now show their name instead of just the address, and clicking one opens a quick contact card",
            "Organization Members — Change roles, remove or ban members straight from the members table",
            "New Navigation — Redesigned landing page menu with a products overview",
        ],
        bugfixes: [
            "Fixed actions done on one device (move, delete, archive, star) not showing on your other devices",
            "Fixed deleted mail not going to Trash and archived mail not going to Archive",
            "Fixed blocking a sender wrongly moving their mail to Spam",
            "Fixed folder counts being counted twice after an action",
            "Fixed sent mail not appearing in the Sent folder right away",
            "Fixed new calendar events not appearing until the page was reloaded",
            "Fixed time labels sitting in the wrong place in the day and week calendar views",
            "Fixed the selected date being hard to see in the small sidebar calendar, especially in dark mode",
            "Fixed the calendar page overflowing the screen",
            "Fixed logging out not working properly in some cases",
            "Fixed being sent to the wrong page when opening a message after your session ended",
        ]
    },
    {
        date: "June 1, 2026",
        version: "2",
        color: "from-rose-500 to-pink-600",
        versionNumber: "2.6.1",
        improvements: [
            "HTML Sanitization — Reply/forward bodies now sanitized with DOMPurify to prevent XSS from malicious email content",
            "Attachment Upload Verification — Upload success is now verified via HTTP status code; failed uploads are removed from UI",
            "Attachment Path Consistency — Attachment IDs use a stable unique directory format, fixing path mismatches on send",
            "Invalid Recipient Blocking — Send is blocked when any recipient chip is invalid (red), preventing bad emails from reaching API",
            "Email Validation — 'Name <email>' format now accepted as valid across all compose and reply flows",
            "Reply/Forward Buttons — Moved outside scroll area so they stay fixed at bottom of email preview",
            "Status Icons Inline — Replied/forwarded/starred indicators now display inline with subject instead of on a separate line",
            "Accessibility — All chip remove buttons now include aria-labels for screen readers",
        ],
        bugfixes: [
            "Fixed ConstraintError when new mail received — duplicate insert from EventBridge and socket handler resolved by using putItem (upsert)",
            "Fixed AI prompt timer leak — nested setTimeout/setInterval now stored in refs and cleaned up on unmount",
            "Fixed swallowed errors in attachment upload/delete — errors now logged to console for debugging",
            "Disabled MESSAGE_RECEIVED handler in EventBridge — custom @@NEW_MAIL_RECEIVED socket handles new mail with upsert semantics",
        ]
    },
    {
        date: "May 28, 2026",
        version: "2",
        color: "from-emerald-500 to-teal-600",
        versionNumber: "2.6.0",
        improvements: [
            "Event Bridge Sync Service — Real-time IMAP ↔ Web client synchronization via socket events with Dexie as single source of truth",
            "Sync Gate — Destructive actions (move, delete, flag) are blocked during sync; read and send always allowed",
            "Optimistic Updates — Local changes write to IndexedDB instantly, rolled back if server rejects",
            "Draft Auto-Save — Compose drafts saved automatically every 3 seconds with debounce, persisted to server and Dexie",
            "Draft Recovery — Unsaved drafts flush on tab close (beforeunload), surviving accidental page refreshes",
            "Sync Cursor Persistence — Last sync position stored in Dexie (sync_meta table), survives sessions for seamless reconnect",
            "Event Deduplication — Prevents duplicate processing during replay/real-time overlap using eventId tracking",
            "Msgpack Decoding — Real-time events decoded from binary msgpack for reduced bandwidth",
            "Sync Overlay UI — Non-blocking progress indicator with transition-safe rendering (no layout shift)",
            "Selective React Hooks — useSyncState, useCanMutate via useSyncExternalStore (no unnecessary re-renders)",
            "IMAP Status Indicator — Isolated Zustand-powered component showing real-time IMAP connection state (no parent re-renders)",
            "Session Status Socket Events — Listens for session.status, session.imap.connected/disconnected via event-bridge",
        ],
        bugfixes: [
            "Fixed compose losing all content on unmount — drafts now persist across open/close cycles",
            "Fixed potential re-render cascade from socket events — Dexie live queries update UI without prop drilling",
            "Fixed move action only syncing source folder count — now syncs both source and destination mailbox counts",
            "Fixed SpotToolbar stub actions — Mark Unread, Archive, Move, Delete All, Report Spam now wired to handlers",
        ]
    },
    {
        date: "May 25, 2026",
        version: "2",
        color: "from-blue-500 to-indigo-600",
        versionNumber: "2.5.0",
        improvements: [
            "Auth Token Expiry Validation — Middleware now validates JWT expiry before granting access to protected routes",
            "Server-Side Cookie Cleanup — Expired tokens are cleared via Set-Cookie header, preventing client-side race conditions",
            "Login Redirect Loop Fix — Users returning after token expiry no longer get stuck in infinite redirect between /v2 and dashboard",
        ],
        bugfixes: [
            "Fixed redirect loop caused by middleware only checking cookie existence instead of token validity",
            "Fixed duplicate 401 handling in fetchCurrentUser thunk (now handled exclusively by axios interceptor)",
            "Removed redundant logout API call and cookie deletion that conflicted with interceptor flow",
        ]
    },
    {
        date: "May 24, 2026",
        version: "2",
        color: "from-indigo-500 to-violet-600",
        versionNumber: "2.4.0",
        improvements: [
            "Messages now only accepted (250 OK) after successfully queuing — no more silent mail loss",
            "25 MB message size limit enforced — oversized messages rejected immediately with 552 error",
            "DKIM signing fails fast if private key unavailable — returns 451 temporary error instead of sending unsigned",
            "Brute-force login protection — IPs rate-limited on authentication attempts before credential validation",
            "Wildcard sender accounts restricted to their own domain — prevents cross-domain spoofing",
            "Maximum 50 recipients per message enforced — exceeding returns 452",
            "iCloud/Apple domain block uses exact domain matching (icloud.com, me.com, mac.com)",
        ],
        bugfixes: [
            "Fixed double-callback protocol corruption if error occurred after response was sent",
            "Fixed post-send background tasks (tracking, encryption) crashing handler on failure",
            "Fixed null date in parsed emails causing crashes — now uses current time as fallback",
        ]
    },
    {
        date: "May 10, 2026",
        version: "2",
        color: "from-violet-600 to-purple-500",
        versionNumber: "2.3.1",
        improvements: [
            "DKIM Signing Fix — mailauth library now receives signing keys in correct signatureData array format",
            "Emails sent via API (SendMailService) now correctly produce valid DKIM-Signature headers",
        ],
        bugfixes: [
            "Fixed DKIM signatures being empty/invalid due to keys passed as top-level options instead of signatureData array",
        ]
    },
    {
        date: "May 2, 2026",
        version: "2",
        color: "from-purple-500 to-violet-600",
        versionNumber: "2.3.0a",
        improvements: [
            "RFC 5322 From Header Compliance — SMTP handler auto-injects From header when client omits it",
            "From header injection occurs before DKIM signing to ensure valid signatures",
        ],
        bugfixes: [
            "Fixed Gmail and strict providers rejecting emails with '550-5.7.1' due to missing From header in raw MIME",
        ]
    },
    {
        date: "Apr 22, 2026",
        version: "2",
        color: "from-fuchsia-600 to-purple-500",
        versionNumber: "2.2.3",
        improvements: [
            "Mailbox Folder Counts — Real-time unread and total count updates on message move, delete, and flag events",
            "Calendar Optimistic Create — New events appear instantly in the calendar UI before server confirmation",
            "Today's Meetings Widget — Mail sidebar now shows upcoming meetings without requiring a calendar page visit",
            "Inbox Zero State — Empty state illustration with quick actions when folder has no messages",
        ],
        bugfixes: [
            "Fixed calendar events not reflecting until manual page refresh",
            "Fixed sidebar meetings widget showing stale data from previous session",
            "Fixed folder count not decrementing when marking message as spam",
        ]
    },
    {
        date: "Apr 10, 2026",
        version: "2",
        color: "from-pink-500 to-fuchsia-600",
        versionNumber: "2.2.2",
        improvements: [
            "Compose Email Performance — Reduced re-renders in editor by isolating toolbar state",
            "Attachment Upload Progress — Real-time progress bar with cancel support using AbortController",
            "Contact Autocomplete — Fuzzy search across recent recipients and address book",
            "Rich Text Paste — Paste from Word/Google Docs preserves formatting cleanly",
        ],
        bugfixes: [
            "Fixed compose dialog losing focus when switching between To/Cc/Bcc fields",
            "Fixed attachment drag-and-drop not working on Firefox",
            "Fixed contact suggestions showing duplicates from different sources",
        ]
    },
    {
        date: "Mar 28, 2026",
        version: "2",
        color: "from-rose-500 to-pink-600",
        versionNumber: "2.2.1",
        improvements: [
            "Thread View Optimization — Lazy-load message bodies in long threads (only expanded messages render HTML)",
            "Keyboard Shortcuts — j/k navigation, e to archive, # to delete, r to reply, a to reply-all",
            "Print Email — Clean print stylesheet with header metadata and no UI chrome",
            "Dark Mode Refinements — Improved contrast in mail body rendering and code blocks",
        ],
        bugfixes: [
            "Fixed thread view scrolling to wrong message after mark-as-read",
            "Fixed keyboard shortcuts triggering while typing in search bar",
            "Fixed dark mode inverting embedded images in HTML emails",
        ]
    },
    {
        date: "Mar 15, 2026",
        version: "2",
        color: "from-violet-500 to-purple-600",
        versionNumber: "2.3.0",
        improvements: [
            "IMAP & SMTP Docs — New documentation page with server configuration and email client setup guides",
            "Docs Gradient Background — Docs section background now flows seamlessly from navbar to footer",
            "Sidebar & Mobile Nav — Updated with translucent backdrop-blur to match gradient theme",
            "SMTP Port Update — Changed recommended SMTP port to 587 (STARTTLS) across all docs",
        ],
        bugfixes: [
            "Removed deprecated port 465 (SSL/TLS) as recommended SMTP option",
        ]
    },
    {
        date: "Mar 14, 2026",
        version: "2",
        color: "from-purple-600 to-fuchsia-500",
        versionNumber: "2.2.0",
        improvements: [
            "Full Documentation Section — Nested routes for all docs pages with sidebar navigation",
            "Account & Workspace Docs — Account creation, workspace management, API keys guide",
            "Domain Setup Docs — Add domain, verify domain, domain settings",
            "DNS Records Docs — MX, SPF, DKIM, DMARC, PTR record configuration guides",
            "Sending Emails Docs — Compose, attachments, templates, requirements",
            "Bulk Sending Docs — IP warmup, best practices, mailing list hygiene",
            "Calendar Docs — Event creation, invitations, reminders",
            "Logs Docs — Activity logs, email logs, bounce logs",
            "Error Messages Reference — Common email server errors with fixes",
            "SMTP Response Codes Reference — Complete 2xx, 4xx, 5xx code reference",
        ],
        bugfixes: [
            "Fixed deprecated images.domains config — migrated to images.remotePatterns in next.config",
        ]
    },
    {
        date: "Mar 13, 2026",
        version: "2",
        color: "from-fuchsia-500 to-pink-600",
        versionNumber: "2.1.0",
        improvements: [
            "Manage Blocked IPs Page — Global and Per-Domain Tabs with Unblock and Purge All",
            "Super Admin Restriction for Global Blocked IPs Management",
            "Dashboard Chart Skeleton Loading State",
            "Sidebar Width Increased and Active Highlight Full-Width Fix",
            "Sidebar Navigation Entry for Manage IP",
        ],
        bugfixes: [
            "Fixed Dashboard Line Chart Y-Axis Scaling — Peaks No Longer Clipped",
            "Fixed Line Chart Data Type — Converted String Values to Numbers for Proper Rendering",
            "Fixed Dynamic Y-Axis Max with Nice Number Rounding",
            "Fixed Rejected Email Status Badge Color from Purple to Red",
            "Fixed SomethingWentWrong Component to Use Theme-Aware Colors",
            "Fixed Sidebar Menu Button Rounded Corners Override",
        ]
    },
    {
        date: "Mar 10, 2026",
        version: "2",
        color: "from-pink-600 to-rose-500",
        versionNumber: "2.0.0",
        improvements: [
            "Introduced CalDAV/JMAP Calendar Integration with Go-based CalDev Server",
            "Auto-Sync Calendar Config to Main Backend on Fetch, Create, and Delete",
            "Connected Calendars Settings Page with JMAP Data",
            "MKCALENDAR Rewritten to JMAP Protocol",
            "Converted Metadata to App Router Pattern (createMetadata + JSON-LD)",
            "Module-Level Auth State for Non-React Code (Email + MID Tracking)",
            "Org Settings Refactored into Modular Sections (Email, Server, Security, Privacy, Notifications)",
            "Add Members Page for Organizations",
            "API Handler Module with Crypto and Signing Routes",
            "Security Module Updated with Revised Encryption Methods",
        ],
        bugfixes: [
            "Fixed Empty calender_config.config on Main Backend",
            "Removed X-Signature Header from CalDev API Instance",
            "Fixed IDB Primary Key Mismatch for Settings Sync",
            "Fixed ConnectedCalendars Not Fetching JMAP Data",
            "Fixed Metadata Using Deprecated Pages Router next/head Pattern",
            "Fixed Org Sidebar and Removed Duplicate App-Sidebar Components",
            "Removed Unused Zustand Slices (folders, labels, mail)",
        ]
    },
    {
        date: "Mar 1, 2026",
        version: "2",
        color: "from-rose-500 to-red-600",
        versionNumber: "1.17",
        improvements: [
            "Inline Reply Box for Message Thread View",
            "Mail Actions Hook (use-mail-actions) for Centralized Email Operations",
            "Email Context Menu Redesigned",
            "Mail Card UI Overhaul with Status Indicators Component",
            "Mobile Mail Sidebar and Mobile Mail Header",
            "Account Switcher Redesigned for Desktop and Mobile",
            "SpotToolbar Redesigned",
            "IDB Sync Hook API Delta Settings Support",
            "Runtime Config Provider for Dynamic Environment Variables",
        ],
        bugfixes: [
            "Fixed Layout Issues in v2 Desktop and Mobile Layouts",
            "Fixed Signature and UI Bugs in Mail Composer",
            "Fixed Build Errors and Build Script for Docker Deployment",
            "Fixed IDB Sync Hook API with Improved Delta Settings",
            "Fixed Mail Card Client-Side Rendering Issues",
            "Fixed Account Switcher Navigation and Display",
            "Fixed Decoding Component in Message Display",
        ]
    },
    {
        date: "Feb 28, 2026",
        version: "2",
        color: "from-red-600 to-orange-500",
        versionNumber: "1.16",
        improvements: [
            "Organization Management — Create, Edit, Settings, Members, Roles",
            "Org Domain Management and Domain History Pages",
            "Org Logs Viewer and Danger Zone Pages",
            "Org Roles Page with CRUD and Permission Management",
            "Settings Shared Components (SettingsSection, SettingToggleRow, SettingSelectRow, SaveSettingsBar)",
            "Signature Creator and Editor Rewrite",
            "Mail Appearance Settings Overhaul",
            "Profile Settings Redesigned",
            "Email Filter and Sieve Filter Dialog Improvements",
            "Footer System Email and Message Toggles in Settings",
            "Email Privacy and Encryption Settings Rework",
            "Calendar Feature Gate — Enable/Disable Calendar per Account in Settings",
            "App Password Setup Flow for CalDev Authentication",
            "IDB Settings Persistence for Calendar and User Configuration",
            "Feature Access Hook (use-feature-access) for Gated Features",
            "User Config Zustand Store with Hydration",
        ],
        bugfixes: [
            "Fixed removeChild Hydration Error in Root Layout",
            "Fixed Hydration Errors Across h-panel Pages",
            "Fixed Socket Connect/Disconnect Stability in SocketContext",
            "Fixed API Instance and ServerAxios Request Handling",
        ]
    },
    {
        date: "Feb 26, 2026",
        version: "2",
        color: "from-orange-500 to-amber-600",
        versionNumber: "1.15",
        improvements: [
            "Full Calendar UI with Day, Week, Month, and Agenda Views",
            "Sidebar Mini Calendar with Event Dot Indicators per Day",
            "Create, Rename, Change Color, and Delete Calendars from Sidebar",
            "Import and Export ICS Files for Calendar Data",
            "Calendar Event CRUD — Create, Edit, Drag-and-Drop, and Delete Events",
            "Calendar Subscriptions Panel (Subscribe to External Calendars)",
            "New Workspace Module with Go-based Backend Server (Postgres, Redis, WebSocket)",
            "Team/Channel Create, Edit, and Management UI",
            "Channel Sidebar with Team Rail Navigation",
            "Real-Time Messaging with WebSocket Hub and Redis Streaming",
            "Message Input with Mentions, Emoji Picker, and GIF Picker",
            "Threaded Conversations and Side Panel",
            "Polls — Create, Vote, and View Results in Channels",
            "Direct Messages (DM) Support",
            "Invite Member Dialog for Team Collaboration",
            "Team Settings with Roles, Permissions, and Danger Zone",
            "Profile Cards and Status Cards for Members",
            "Mobile Workspace Sidebar and Bottom Actions",
            "OpenTelemetry Instrumentation Setup",
        ],
        bugfixes: [
            "Fixed Calendar Events Visibility Not Updating on Toggle",
            "Fixed Calendar Route Accessibility Without Feature Gate",
        ]
    },
    {
        date: "Feb 10, 2026",
        version: "2",
        color: "from-amber-600 to-yellow-600",
        versionNumber: "1.14",
        improvements: [
            "Docker Build with Standalone Output and Build Script",
            "Dockerized Deployment with Optimized Dockerfile",
        ],
        bugfixes: [
            "Fixed Docker Port Configuration",
        ]
    },
    {
        date: "Jan 28, 2026",
        version: "2",
        color: "from-yellow-500 to-amber-500",
        versionNumber: "1.13.4",
        improvements: [
            "V2 Mail Layout — New split-pane layout with resizable sidebar and message preview",
            "Account Switcher V2 — Multi-account switcher with avatar, email, and storage indicator",
            "Search Overhaul — Full-text search across subject, body, from, and to fields with debounce",
            "Pagination Infinite Scroll — Mail list loads more messages on scroll without full page reload",
        ],
        bugfixes: [
            "Fixed mail list flickering on new message received while scrolled",
            "Fixed search results not clearing when switching folders",
            "Fixed account switcher dropdown z-index conflict with compose dialog",
        ]
    },
    {
        date: "Jan 15, 2026",
        version: "2",
        color: "from-amber-500 to-orange-500",
        versionNumber: "1.13.3",
        improvements: [
            "IndexedDB Migration to Dexie.js — Replaced raw IDB calls with Dexie for type-safe, versioned schema",
            "Dexie Live Queries — Mail list and folder counts now auto-update from IndexedDB without manual refresh",
            "Offline Read Support — Previously fetched emails readable without network connection",
            "IDB Garbage Collection — Auto-prune messages older than 30 days from local cache",
        ],
        bugfixes: [
            "Fixed IDB version conflicts when multiple tabs open simultaneously",
            "Fixed stale mail list after bulk delete until manual refresh",
            "Fixed offline mode showing empty inbox instead of cached messages",
        ]
    },
    {
        date: "Dec 20, 2025",
        version: "1",
        color: "from-orange-500 to-red-500",
        versionNumber: "1.13.2",
        improvements: [
            "Socket.IO Reconnection Strategy — Exponential backoff with max 10 retries and transport fallback",
            "Socket Event Queueing — Events queued during disconnect, flushed on reconnect",
            "Connection Status Banner — Non-intrusive UI showing real-time socket connection state",
            "Heartbeat Monitoring — Client-side ping/pong with auto-reconnect on missed heartbeats",
        ],
        bugfixes: [
            "Fixed socket not reconnecting after laptop sleep/wake cycle",
            "Fixed duplicate event processing after reconnect",
            "Fixed connection banner overlapping compose dialog on mobile",
        ]
    },
    {
        date: "Dec 5, 2025",
        version: "1",
        color: "from-red-500 to-rose-600",
        versionNumber: "1.13.1",
        improvements: [
            "Next.js App Router Migration — Migrated remaining pages from Pages Router to App Router",
            "Route Groups — Introduced (extra), v2, and h-panel route groups for layout isolation",
            "Server Components — Landing page and static pages converted to RSC for faster initial load",
            "Streaming SSR — Mail layout uses Suspense boundaries for progressive rendering",
        ],
        bugfixes: [
            "Fixed hydration mismatch errors in theme provider during SSR",
            "Fixed dynamic imports breaking in App Router due to wrong import paths",
            "Fixed middleware redirect loop for unauthenticated API routes",
        ]
    },
    {
        date: "Nov 18, 2025",
        version: "1",
        color: "from-rose-600 to-pink-500",
        versionNumber: "1.13.0",
        improvements: [
            "V2 Design System — New design tokens, spacing scale, and component variants",
            "Tailwind Config Overhaul — Custom color palette, dark mode variables, and animation utilities",
            "UI Component Library — Rebuilt Button, Input, Dialog, Sheet, Popover with Radix primitives",
            "Typography Scale — Consistent text sizing with clamp() for responsive font sizes",
        ],
        bugfixes: [
            "Fixed inconsistent button sizing across different pages",
            "Fixed dialog backdrop not covering full viewport on iOS Safari",
            "Fixed popover positioning offset when page is scrolled",
        ]
    },
    {
        date: "Oct 31, 2025",
        version: "1",
        color: "from-yellow-600 to-lime-600",
        versionNumber: "1.13",
        improvements: [
            "SMTP Relay Configuration with Enhanced Relay Form and Table",
            "SMTP/Email Provider Config Form Rewrite",
            "Updated Changelog Page UI",
        ],
        bugfixes: [
            "Fixed Build Errors",
            "Fixed IDB Sync Hook Ordering",
        ]
    },
    {
        date: "Oct 30, 2025",
        version: "1",
        color: "from-lime-600 to-green-500",
        versionNumber: "1.12",
        improvements: [
            "WIP- Sync Engine Under Integration",
            "Show IMAP/SMTP Details in Accounts",
            "User can Reset/Change Password",
            "Allow Wildcard for email"

        ],
        bugfixes: [
            "Fix User Logout Issue in Webmail",
            "Fix the Domain Logs Displayed",
            "Update the Mail usage while sending and receiving mails",
            "Fix RFC5322 Headers",
            "Fix Private Key Error on Encryption of Mail"
        ]
    },
    {
        date: "Oct 25, 2025",
        version: "1",
        color: "from-green-500 to-emerald-600",
        versionNumber: "1.11",
        improvements: [

            "Update the Path for the Webmail",
            "Show IMAP/SMTP Details in Accounts",
            "User can Reset/Change Password",
            "Sieive Filter Engine Added",
        ],
        bugfixes: [
            "Fix Docs and API page",
            "Fix the Domain Logs Displayed",
            "Update the Mail usage while sending and receiving mails",
            "Fix Request Thresold for SpamFilteration"

        ]
    },
    {
        date: "Oct 20, 2025",
        version: "1",
        color: "from-emerald-600 to-teal-500",
        versionNumber: "1.10",
        improvements: [
            "Implemented send mail2 with improved dispatch logic and fallback handling",
            "Added initial send mail workflow for outbound email service",
            "Introduced new email notification system for inbound/outbound mail activity",
            "Updated encryption method to refine AES key handling and cipher padding",
            "Updated encryption method v2 to ensure 16-bit key compatibility",
            "Fixed decryption key mismatch with proper key length enforcement",
            "Uploaded Redis payload (v1, v2, v3) for queued mail event persistence",
        ],
        bugfixes: [
            "Added Mbox ID mapping for consistent mailbox identification",
            "Implemented threshold and IP check for rate limiting and anomaly detection",
            "Updated keys for secure mail encryption handling",
            "Fixed headers to improve MIME/SMTP compatibility",
            "Enhanced mail delivery reliability and status tracking",

        ]
    },
    {
        date: "Oct 12, 2025",
        version: "1",
        color: "from-teal-500 to-cyan-600",
        versionNumber: "1.9",
        improvements: [
            "IP Block and Rate Limiting Added",
            "IMAP Supports Added"
        ],
        bugfixes: [
            "Fixed Undefined on Domains",
            "Fix Splash Screen issue",

        ]
    },
    {
        date: "Sep 27, 2025",
        version: "1",
        color: "from-cyan-600 to-sky-500",
        versionNumber: "1.7",
        improvements: [
            "Added Attachment Support",
            "Introduced Threading Support like Gmail/Outlook",
            "Added New Apis Endpoint",
            "Added OFS Browser Support",
        ],
        bugfixes: [
            "Fix Cache Key names according to new naming convention",
            "Update Types",
            "Fix Socket Connect/Disconnect Issue",
            "Upaded the Ui of Display Mails"]
    },


    {
        date: "Aug 30, 2025",
        version: "1",
        color: "from-sky-500 to-blue-600",
        versionNumber: "1.6",
        improvements: [
            "Update the Version",
            "Added Charts and Analytics",
            "Updated the OpenPGP E2E  Encryption(3 Layer protection)",
            "Message Decoding on the Client Side",
            "Added Splash Screen",
        ],
        bugfixes: [
            "Fix the 500 Error on some pages",
            "Update the IDB Version",
            "Update the IDB Tables ",

        ]
    },
    {
        date: "Aug 27, 2025",
        version: "1",
        color: "from-blue-600 to-indigo-500",
        versionNumber: "1.5",
        improvements: [
            "User Can Now Send Mails",
            "Can See Mail, Decrypted and Read it",
            "Adding User Events (Delete, Move, Star, Unstar etc)",
        ],
        bugfixes: [
            "Used Custom Plain Text Editor",
            "Shadcn UI Lexical Editor Version",
            "Update the Mail usage while sending and receiving mails",
        ]
    },
    {
        date: "Aug 20, 2025",
        version: "1",
        color: "from-indigo-500 to-[#7E22CE]",
        versionNumber: "1.4",
        improvements: [
            "Fixing the on going Bugs",
            "Enabled sending mails to  Outlook/Microsoft",
            "Added E2E encryption -  OpenPGP",
        ],
        bugfixes: [
            "Replace Lexical with PlateJS in the editor",
            "Fixed some issues related to the editor",
            "Fixed API Last Usage and count"
        ]
    },
    {
        date: "Jul 10, 2025",
        version: "1",
        color: "from-[#7E22CE] to-[#6D28D9]",
        versionNumber: "1.3.1",
        improvements: [
            "Email Template System — Pre-built templates for onboarding, notifications, and marketing",
            "Bulk Email Preview — Preview bulk emails before dispatch with variable substitution",
            "Scheduled Send — Queue emails for future delivery with timezone-aware scheduling",
        ],
        bugfixes: [
            "Fixed template variables not rendering in preview mode",
            "Fixed scheduled emails sending at wrong time for non-UTC timezones",
        ]
    },
    {
        date: "Jun 15, 2025",
        version: "1",
        color: "from-[#6D28D9] to-[#7E22CE]",
        versionNumber: "1.3.0",
        improvements: [
            "API Key Management — Generate, revoke, and rotate API keys from dashboard",
            "Webhook System — Configure webhooks for email events (delivered, bounced, opened)",
            "Rate Limit Dashboard — Visual rate limit usage and burst allowance monitoring",
        ],
        bugfixes: [
            "Fixed API key creation not showing the key on first generation",
            "Fixed webhook retry logic sending duplicate payloads",
            "Fixed rate limit counter not resetting at window boundary",
        ]
    },
    {
        date: "May 20, 2025",
        version: "1",
        color: "from-[#7E22CE] to-[#BE185D]",
        versionNumber: "1.3",
        improvements: [
            "Fixing the on going Bugs",
            "Enabled sending mails to  Outlook/Microsoft",
            "Added E2E encryption -  OpenPGP",
        ],
        bugfixes: [
            "Replace Lexical with PlateJS in the editor",
            "Fixed some issues related to the editor",
            "Fixed API Last Usage and count"
        ]
    },
    {
        date: "May 1, 2025",
        version: "1",
        color: "from-[#BE185D] to-[#0E7490]",
        versionNumber: "1.2",
        improvements: [
            "Update the UI, Added Logo, and Changelog",
            "Calender in Upcoming Releases",
            "User Can Send Mails",
            "Updated the Mailbox UI"

        ],
        bugfixes: [
            "Replace Lexical with PlateJS in the editor",
            "Fixed some issues related to the editor",
            "Fixed API Last Usage and count"
        ]
    },
    {
        date: "Mar 20, 2025",
        version: "1",
        color: "from-[#0E7490] to-[#1E40AF]",
        versionNumber: "1.1",
        improvements: [
            "Added some new pages Pricing,Features and Changelog",
            "Upated the AboutUs, Terms, and Privacy page",
            "Added Developer APIs",
            "Updated the Dashboard UI"

        ],
        bugfixes: [
            "Replace Lexical with PlateJS in the editor",
            "Fixed some issues related to the editor",
            "Fixed API Last Usage and count"
        ]
    },
    {
        date: "Feb 15, 2025",
        version: "1",
        color: "from-[#1E40AF] to-[#3730A3]",
        versionNumber: "1.0.1",
        improvements: [
            "Email Deliverability Improvements — SPF/DKIM/DMARC alignment checks on outbound",
            "Bounce Handling — Automatic soft/hard bounce classification and suppression list",
            "Admin Dashboard — Domain health overview with DNS record status indicators",
        ],
        bugfixes: [
            "Fixed SPF record lookup timeout on domains with many includes",
            "Fixed bounce webhook not firing for 4xx temporary failures",
            "Fixed admin dashboard not loading for newly added domains",
        ]
    },
    {
        date: "Jan 20, 2025",
        version: "1",
        color: "from-[#3730A3] to-[#5B21B6]",
        versionNumber: "1.0",
        improvements: [
            "Initial release",
            "Introduced Domain,Account,Logs Management",
            "Landing Page",
            "Disposable Emails",
            "Email Analytics",
            "Domain Verification",
            "Domain Management",
        ],
        bugfixes: []
    }
];