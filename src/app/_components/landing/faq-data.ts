// Landing-page FAQ. Plain module (no "use client") so the server page can also feed it to the FAQPage JSON-LD.
export interface FAQItem {
  question: string
  answer: string
}

export const faqs: FAQItem[] = [
  {
    question: "How do disposable mailboxes work?",
    answer: "Disposable mailboxes provide temporary email addresses that automatically expire after a set period. They're perfect for testing, development, and protecting your primary email from potential spam. Our system ensures secure delivery while maintaining complete privacy.",
  },
  {
    question: "Can I use my own domain for email?",
    answer: "Yes! You can easily configure your own domain for sending emails. Our platform provides step-by-step guidance for DNS setup, DKIM configuration, and SPF records. This helps maintain your brand consistency and improves deliverability rates.",
  },
  {
    question: "What is email verification and why is it important?",
    answer: "Email verification is a crucial process that validates email addresses before sending. It helps prevent bounces, protects your sender reputation, and ensures high deliverability rates. Our system automatically verifies addresses and provides detailed analytics.",
  },
  {
    question: "How secure is your email service?",
    answer: "We implement enterprise-grade security measures including TLS encryption, two-factor authentication, and regular security audits. Your data is protected by multiple layers of security, and we comply with major privacy regulations worldwide.",
  },
]
