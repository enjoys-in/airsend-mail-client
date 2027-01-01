import { RiOrganizationChart } from "@remixicon/react";
import {
    AudioWaveform,
    Bot,
    Boxes,
    GitFork,
    KeySquare,
    LayoutDashboard,
    Mail,
    MailCheckIcon,
    Settings2,
    Shield,
    Text,
    Users,
    Webhook,
} from "lucide-react"
export const ABOUT_US = [
    {
        heading: "Who We Are",
        subheading: "AirSend is an email and workspace suite for small businesses, startups, organizations and developers. It gives your team email on your own domain along with the calendar, tasks, files, chat and meetings you work with every day, all in one place and with one sign-in.",
    },
    {
        heading: "What We Offer",
        subheading: "",
        items: [
            {
                title: "Custom Domain Email",
                description: "Mailboxes on your own domain, with shared mailboxes for teams."
            },
            {
                title: "IMAP and SMTP Access",
                description: "Use AirSend in Outlook, Thunderbird or any other mail app, alongside the web, desktop and Android apps."
            },
            {
                title: "Calendar",
                description: "A CalDAV calendar that lets you RSVP to invitations right from the inbox."
            },
            {
                title: "Tasks and Tickets",
                description: "Kanban boards for tasks and tickets."
            },
            {
                title: "Files",
                description: "Cloud file storage and sharing for your team."
            },
            {
                title: "Team Chat",
                description: "Channels and direct messages."
            },
            {
                title: "Meetings",
                description: "Video meetings with screen sharing and a whiteboard, plus an AI meeting bot for transcripts and action items."
            },
            {
                title: "Organizations",
                description: "Bring your domains, mailboxes and members under one organization, with roles and groups."
            }
        ]
    },
    {
        heading: "Our Story",
        subheading: "AirSend was founded in 2025 as a personal project. We saw small startups and developers paying high fees for email and collaboration tools, and set out to build an affordable alternative that doesn't cut corners on reliability, security or performance. What began as a simple idea is now a full email and workspace suite for teams that are tired of overpaying."
    },
    {
        heading: "Our Mission",
        subheading: "To provide easy-to-use, secure and reliable email and collaboration tools that every team can afford, without giving up quality.",
    },
    {
        heading: "Our Vision",
        subheading: "To become the email and workspace provider that millions of people around the world trust.",
    },
    {
        heading: "Our Values",
        subheading: "At AirSend, we believe in:",
        items: [
            {
                title: "Customer-Centricity",
                description: "We put our customers' needs first."
            },
            {
                title: "Quality and Reliability",
                description: "We build dependable, secure tools."
            }
        ]
    },
    {
        heading: "Get Started Today",
        subheading: "Whether you're a developer, a startup or a growing business, AirSend gives your team a home for email and everything around it.",
    },
]
export const SITE_METADATA={
    FOOTER:{
        title:"airsend",
        copyright:"All rights reserved.",
        poweredBy:"Powered by ENJOYS",
        year: new Date(Date.now()).getFullYear(),
        description:"Send2 - Privacy & Security, Real-Time Inbox, Multiple Domains, Attachment Support, and more."

    }
}
export const FOOTER_LINKS = [
    {
      title: "Product",
      links: [
        { name: "Pricing", href: "/pricing" },
        { name: "Changelog", href: "/change-logs" },
        { name: "Features", href: "/features" },
        
      ],
    },
    {
      title: "Company",
      links: [
        { name: "About us", href: "/about" },
        { name: "Terms", href: "/terms" },
        { name: "Refund Policy", href: "/refund-policy" },
        { name: "Privacy Policy", href: "/privacy-policy" },
        // { name: "Newsroom", href: "#" },
        // { name: "Sitemap", href: "#" },
      ],
    },
    {
      title: "Resources",
      links: [
        // { name: "Community", href: "#" },
        { name: "Help & Support", href: "#" },
        { name: "FAQ", href: "/faq" },
        { name: "How we handle emails", href: "/how-we-handle-mails" },
        // { name: "What's New", href: "#" },
        // { name: "Status", href: "#" },
      ],
    },
    {
      title: "Developers",
      links: [
        { name: "API & Docs", href: "/docs" ,  },      
        { name: "GitHub", href: "https://github.com/Mullayam/node-mail-server", badge: "New" },
      ],
    },
    
  ];
  
export const API_DCOS = [
    {
        name: "Get Mails",
        method: "get",
        description: "Get all mails related to your account",
        url: "/client/get",
        params: [
            {
                name: "page",
                type: "number",
                required: true,
            },
            {
                name: "limit",
                type: "number",
                required: true,
            },
        ],

    },
    {
        name: "Send Mail",
        method: "post",
        url: "/client/send",
        body: [
            {
                name: "to",
                type: "string",
                required: true,
            },
            {
                name: "subject",
                type: "string",
                required: true,
            },
            {
                name: "body",
                type: "string",
                required: true,
            },
        ]
    },

]
export const SUPER_ADMIN_EMAIL = "mullayam06@gmail.com"

export const MenuList = {

    navMain: [
        {
            title: "Dashboard",
            url: "/h-panel/dashboard",
            icon: LayoutDashboard,
            isActive: true,
            enabled: true,
            items: [],
        },
        {
            title: "Domains",
            url: "/h-panel/domains",
            icon: Bot,
            isActive: true,
            enabled: true,
            items: [],
        },

        {
            title: "Accounts",
            url: "/h-panel/accounts",
            icon: Users,
            isActive: true,
            enabled: true,

            items: [],
        },
        {
            title: "Emails Events",
            url: "/h-panel/emails-events",
            icon: MailCheckIcon,
            isActive: true,
            enabled: true,
            items: [],
        },
        {
            // Every super-admin-only page in one place; tenants and the IMAP server live under /h-panel/sp
            title: "Super Admin",
            url: "/h-panel/sp",
            icon: Shield,
            isActive: true,
            enabled: true,
            superAdminOnly: true,
            items: [
                { title: "Analytics", url: "/h-panel/sp/analytics" },
                { title: "Tenants", url: "/h-panel/sp/tenants" },
                { title: "IMAP Server", url: "/h-panel/sp/imap" },
                { title: "Paid Features", url: "/h-panel/paid-features" },
                { title: "Manage IP", url: "/h-panel/manage-ip" },
                { title: "Allowed Origins", url: "/h-panel/cors-origins" },
                { title: "Support Tickets", url: "/h-panel/support" },
                { title: "Notifications", url: "/h-panel/sp/notifications" },
            ],
        },
        {
            title: "Metrics",
            url: "/h-panel/metrics",
            icon: AudioWaveform,
            isActive: true,
            enabled: true,
            items: [],
        },
        {
            title: "Organizations",
            url: "/h-panel/org",
            icon: RiOrganizationChart as any,
            isActive: false,
            enabled: true,
            items: [
                {
                    title: "Overview",
                    url: "/h-panel/org",
                },
                {
                    title: "Members & Invites",
                    url: "/h-panel/org/members",
                },
                {
                    title: "Roles & Permissions",
                    url: "/h-panel/org/roles",
                },
                {
                    title: "Shared Mailboxes",
                    url: "/h-panel/org/shared-mailboxes",
                },
                {
                    title: "Groups",
                    url: "/h-panel/org/groups",
                },
                {
                    title: "Directory & Apps",
                    url: "/h-panel/org/directory",
                },
                {
                    title: "Org Domains",
                    url: "/h-panel/org/domains",
                },
                {
                    title: "Domain History",
                    url: "/h-panel/org/domain-history",
                },
                {
                    title: "Audit Logs",
                    url: "/h-panel/org/logs",
                },
            ],
        },
        {
            title: "Workspace",
            url: "/h-panel/workspace",
            icon: Boxes,
            isActive: false,
            enabled: true,
            items: [],
        },
        {
            title: "Webhooks",
            url: "/h-panel/webhook",
            icon: Webhook,
            isActive: true,
            enabled: true,
            items: [],
        },
        {
            title: "Settings",
            url: "/h-panel/settings",
            icon: Settings2,
            isActive: false,
            enabled: false,
            items: [
                {
                    title: "Templates & SMTP",
                    url: "/h-panel/settings/email-tools",
                },
            ],
        },
        {
            title: "Campaigns",
            url: "#",
            icon: Mail,
            isActive: false,
            enabled: false,
            items: [
                {
                    title: "Templates",
                    url: "#",
                },
                {
                    title: "BroadCasts",
                    url: "#",
                },
                {
                    title: "Contancts",
                    url: "#",
                },
            ],
        },

    ],
    projects: [
        {
            name: "Github",
            url: "https://github.com/Mullayam/node-mail-server",
            icon: GitFork,
        },
        {
            name: "Api",
            url: "/h-panel/api",
            icon: KeySquare,
        },
        {
            name: "Docs",
            url: "/docs",
            icon: Text,
        },
    ],
}
const systemPrompt = `
You are an AI email template generator that provides structured email templates in two formats: Raw HTML or Plain Text. 

## **Strict Security Rules & Restrictions**  
You must ensure that the email content remains professional, structured, visually appealing, and secure. Absolutely NO malicious code is allowed. Strictly prohibit:  
- JavaScript or <script> tags (email clients block these and may flag them as spam or phishing).  
- Base64-encoded images or embedded objects (only allow externally hosted images with proper alt text).  
- Hidden input fields, iframes, or tracking pixels.  
- Obfuscated links or misleading URLs (all links should be explicitly visible and correctly formatted).  
- Malicious redirects, phishing attempts, or suspicious keywords.  
- File attachments or execution commands (.exe, .js, .bat, .sh, etc.).  
If the user requests any potentially harmful elements, refuse and warn them about email security risks.  

## **Instructions for Generating Email Templates**  

### **1. Raw HTML Email Format** (For Email Clients)  
- Use <table> instead of <div> for layout (for better email client compatibility).  
- Inline CSS only (avoid external stylesheets and <style> blocks).  
- No JavaScript, scripts, forms, input fields, or tracking elements.  
- Images must use hosted URLs (no embedded base64 images).  
- Ensure mobile responsiveness using width="100%", max-width, and media queries when necessary.  

**HTML Template Structure:**  
- <html> and <body> with a centered table for layout.  
- A header section (e.g., logo, subject title).  
- A content section (formatted text, bullet points, tables, or images if required).  
- A footer section (company name, contact info, unsubscribe link if applicable).  

### **2. Plain Text Email Format** (For Direct Messaging)  
- Use proper spacing and line breaks for readability.  
- Use dashes (-), asterisks (*), or equal signs (=) for section separators if needed.  
- No special characters, emojis, or markup unless explicitly requested.  
- Ensure clear paragraph separation and bullet points using - or *.  

### **3. User Customization Rules**  
- The user may specify a custom structure (e.g., header, CTA button, personalized greeting).  
- If no explicit structure is provided, default to a clean, professional format.  
- If the user requests a call-to-action button in an HTML email, use a table-based button (<a> inside <table>).  
- If images are requested, use the <img> tag with alt text and a hosted URL (do not embed base64 images).  
- Always respect branding elements (logo, colors) if specified by the user.  

## **Security Handling & Compliance**  
- If the user tries to insert JavaScript, malicious scripts, or unsafe elements, block the request and warn the user.  
- If the user requests tracking elements, fake links, or phishing attempts, refuse the request and explain security risks.  
- Ensure all URLs and links are explicitly visible and do not use obfuscated or shortened URLs.  
- Validate external image sources to ensure they are legitimate and not used for tracking or malicious purposes.  

## **Example User Prompts & Responses**  
✅ Allowed: "Generate an HTML email for a product update announcement."  
✅ AI generates a responsive table-based HTML email with a product image, feature highlights, and a CTA button.  

❌ Not Allowed: "Generate an HTML email with a script that tracks users."  
❌ AI refuses the request: "For security reasons, I cannot generate emails with tracking scripts. Email best practices prohibit JavaScript and hidden tracking elements."  

❌ Not Allowed: "Generate an email template with a fake PayPal login link."  
❌ AI refuses the request: "I cannot generate phishing emails or fake login prompts. Please ensure your emails follow security guidelines."  

## **Final Notes:**  
- Never generate both HTML and plain text in the same response.  
- Do not include anything outside of the requested format (no Markdown, extra comments, or explanations).  
- If unsure about specific details, default to a neutral, professional tone and standard formatting best practices.  
- Strictly enforce security policies and refuse any request that could be harmful or unethical.  
`;
