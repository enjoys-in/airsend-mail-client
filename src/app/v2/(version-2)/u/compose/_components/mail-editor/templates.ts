/** Starting points offered by the composer's "/" menu. */
export interface MailTemplate {
  id: string;
  title: string;
  description: string;
  html: string;
}

export const MAIL_TEMPLATES: MailTemplate[] = [
  {
    id: "follow-up",
    title: "Follow-up",
    description: "Check in on an earlier message",
    html: "<p>Hi,</p><p>I wanted to follow up on my previous message. Do you have an update when you get a chance?</p><p>Thanks,</p>",
  },
  {
    id: "meeting",
    title: "Meeting request",
    description: "Propose a time to meet",
    html: "<p>Hi,</p><p>Would you have time for a short call this week? A few times that work for me:</p><ul><li><p>…</p></li><li><p>…</p></li></ul><p>Let me know what suits you.</p>",
  },
  {
    id: "thanks",
    title: "Thank you",
    description: "Short thank-you note",
    html: "<p>Hi,</p><p>Thank you for your help with this. I really appreciate it.</p><p>Best regards,</p>",
  },
  {
    id: "action-items",
    title: "Action items",
    description: "Checklist of next steps",
    html: "<p>Here are the next steps:</p><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><p>…</p></li><li data-type=\"taskItem\" data-checked=\"false\"><p>…</p></li></ul>",
  },
];
