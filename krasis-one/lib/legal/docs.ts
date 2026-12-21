import { LEGAL_VERSION } from "@/lib/plans";

/**
 * Krasis One terms and privacy policy. DRAFTS for a lawyer to review before launch: written
 * from what the app actually does, for Indian law (including the Digital Personal Data
 * Protection Act, 2023) and Google's and Meta's rules for apps that use their data.
 * Changing a document means raising LEGAL_VERSION (lib/plans.ts) and the legal_versions
 * table together, so everyone accepts the new version before they see data again.
 * Items in [square brackets] are for Krasis to fill in.
 */

export type LegalSection = { h: string; p: string[] };
export type LegalDoc = { slug: "terms" | "privacy"; title: string; version: string; summary: string; sections: LegalSection[] };

const DRAFT = "Draft for legal review. Not yet final.";

export const privacy: LegalDoc = {
  slug: "privacy",
  title: "Privacy Policy",
  version: LEGAL_VERSION,
  summary:
    "Krasis One keeps your account secure, only uses data to run the service you asked for, never sells it, never uses it for ads, and deletes it when you leave. Linked mailbox logins are encrypted and erased when you unlink.",
  sections: [
    {
      h: "Who we are",
      p: [
        `${DRAFT} Krasis One is provided by Krasis ([registered business name], [address], India) ("Krasis", "we"). Questions and requests: [grievance officer name], [grievance email], or through krasis.in.`,
        "Krasis One is invite-only. Krasis creates each brand's account; a brand owner can invite staff. There is no public sign-up.",
      ],
    },
    {
      h: "Our role under Indian law",
      p: [
        "For your own account (username, name, sign-in records) Krasis is the Data Fiduciary under the Digital Personal Data Protection Act, 2023 (DPDP Act).",
        "For the brand's customers (names, email addresses, phone numbers, messages, preferences) the brand is the Data Fiduciary and Krasis processes that data only on the brand's instructions, to provide Krasis One. The brand is responsible for having a lawful basis and any consent it needs to contact its customers.",
      ],
    },
    {
      h: "What we collect",
      p: [
        "Account: username, display name, the brand you belong to, your role and access, a securely hashed password (we never see or store it in readable form, and nobody at Krasis can view it), two-step sign-in settings, the terms versions you accepted and when.",
        "Security records: when you sign in, the type of device and browser, and a one-way hash of your IP address; the devices you're signed in on; changes made by admins, owners and staff.",
        "Brand data you or your customers create: customers' names, email addresses and phone numbers, conversations and messages (email and WhatsApp), WhatsApp and email permissions (opt-in / stop), automations and their history.",
        "Linked mailboxes (only if the brand links one): the mailbox address and the access needed to send and receive from it (an access token from Google or Microsoft, or a mailbox app password), and the emails needed to show the brand's conversations in Krasis One.",
        "We don't use advertising or tracking cookies. The app keeps your sign-in session in your browser's storage so you stay signed in.",
      ],
    },
    {
      h: "How we use it",
      p: [
        "Only to provide and secure Krasis One: signing you in, showing your brand's inbox and customers, sending the messages and automations you set up, keeping an activity record, preventing abuse, and supporting you when you ask.",
        "We do not sell personal data, use it for advertising, or use it to train AI models.",
      ],
    },
    {
      h: "Google and Microsoft data (linked mailboxes)",
      p: [
        "If a brand links a Gmail or Google Workspace mailbox, Krasis One's use and transfer of information received from Google APIs to any other app will adhere to the Google API Services User Data Policy, including the Limited Use requirements. We use that access only to send the emails the brand sends from Krasis One and to show the brand's incoming emails in its Krasis One inbox. People at Krasis do not read that mail, except with the brand's permission for a specific support request, for security, or where the law requires it.",
        "Microsoft (Outlook / Microsoft 365) mailboxes are handled in the same way, under Microsoft's terms.",
        "Mailbox logins are encrypted (AES-256-GCM) with a key held only on our server, are never shown again after they're entered, and are permanently deleted as soon as the brand unlinks the mailbox or its account ends. You can also remove Krasis One's access from your Google or Microsoft account settings at any time.",
      ],
    },
    {
      h: "WhatsApp",
      p: [
        "WhatsApp messages go through Meta's WhatsApp Business Platform (Cloud API). Meta processes them under its own terms and privacy policy. Brands must follow WhatsApp's Business and Commerce policies, including getting customers' opt-in before messaging them outside a conversation they started.",
      ],
    },
    {
      h: "Who processes data for us",
      p: [
        "Supabase (database and sign-in; region [confirm, e.g. Mumbai, India]), Vercel (hosts the app and server), Resend (built-in email), Meta (WhatsApp), Google and Microsoft (only for mailboxes linked to them), the brand's own mail provider such as Titan (only for mailboxes linked to it), and Have I Been Pwned (we check new passwords against known breaches by sending only the first 5 characters of a one-way hash, never the password).",
        "Some of these providers may process data outside India. We use providers with strong security commitments and only send what each needs. Data is not transferred to any country the Government of India restricts.",
      ],
    },
    {
      h: "Security",
      p: [
        "Encrypted connections everywhere; passwords hashed by our sign-in provider; strong-password and breached-password checks; optional two-step sign-in for brands and required two-step for Krasis admins; lock-outs after repeated wrong passwords; automatic sign-out after inactivity; a limit on how many devices an owner can be signed in on; database rules that let each person read only their own brand's data, and only the parts their access allows; and an activity log of sensitive actions.",
        "If a personal data breach happens, we will inform affected brands and people and the Data Protection Board of India as the DPDP Act requires.",
      ],
    },
    {
      h: "How long we keep it",
      p: [
        "While the brand's account is active. When a brand's account ends, we delete its data within 30 days, except where the law requires us to keep something longer. Security and activity records are kept for up to 1 year. Backups are overwritten on a rolling basis within [backup period].",
        "A brand can ask us to delete a customer's data at any time; a staff member removed by their owner loses access at once and their login is deleted.",
      ],
    },
    {
      h: "Your rights",
      p: [
        "You can ask to access, correct, update or erase your personal data, withdraw consent, and nominate someone to exercise your rights. Customers of a brand should contact that brand first; we will help the brand respond.",
        "Grievances: [grievance officer name], [grievance email]. We will respond within [30] days. If you are not satisfied, you may complain to the Data Protection Board of India.",
      ],
    },
    {
      h: "Children",
      p: ["Krasis One is for businesses and is not meant for anyone under 18."],
    },
    {
      h: "Changes",
      p: [`When this policy changes, everyone is asked to read and accept the new version before continuing. Version ${LEGAL_VERSION}.`],
    },
  ],
};

export const terms: LegalDoc = {
  slug: "terms",
  title: "Terms and Conditions",
  version: LEGAL_VERSION,
  summary:
    "Use Krasis One for your own brand, keep your login safe, only message customers who are happy to hear from you, and follow WhatsApp's and email providers' rules. Krasis runs the service with care, but some parts depend on other companies.",
  sections: [
    {
      h: "About these terms",
      p: [
        `${DRAFT} These terms are an agreement between the brand (and each person using Krasis One for it) and Krasis ([registered business name], India). By accepting them you confirm you can agree to them for yourself, and owners confirm they can agree for their brand. The Privacy Policy is part of these terms.`,
      ],
    },
    {
      h: "Accounts",
      p: [
        "Accounts are created by Krasis, or by a brand owner through a staff invite. The first password Krasis gives you works once and must be changed straight away.",
        "Keep your password and any two-step codes private. Don't share a login: owners can invite staff, each with their own login. Tell Krasis straight away if you think someone else has used your account.",
        "An owner account can be signed in on a limited number of devices at once. Owners decide what each staff member can see and change, and are responsible for their staff's use of Krasis One.",
        "Krasis can reset passwords, sign accounts out, pause or close them to keep the service and its users safe, to follow the law, or if these terms are broken. Krasis can never see your password.",
      ],
    },
    {
      h: "Your plan",
      p: [
        "The features available to a brand depend on its plan, agreed with Krasis. Prices, billing and any minimum term are as agreed separately with Krasis. Krasis may change or add features; we will give reasonable notice before removing a feature a brand pays for.",
      ],
    },
    {
      h: "Messaging customers",
      p: [
        "You are responsible for the messages you and your automations send, and for having your customers' permission where it is needed. Don't send spam, misleading, unlawful, hateful or harmful content, and honour every request to stop.",
        "WhatsApp: follow the WhatsApp Business Messaging and Commerce policies. Messages outside the 24-hour window need the customer's opt-in and a template approved by Meta. Meta may limit or block numbers that break its rules.",
        "Email: follow anti-spam rules and your mail provider's terms. Krasis One adds an unsubscribe line to automated emails; keep it.",
      ],
    },
    {
      h: "Linked mailboxes",
      p: [
        "A brand can link its own mailbox so Krasis One sends and receives from it. Gmail linking depends on Google's app review, which can be slow and may be refused; while it is not approved, Gmail linking may be unavailable or limited. Outlook, Titan Mail and other providers using IMAP and SMTP are recommended because they work more reliably.",
        "Only link mailboxes you are allowed to use for the brand. You can unlink at any time; the stored login is then deleted.",
      ],
    },
    {
      h: "Other companies' services",
      p: [
        "Krasis One relies on other providers (such as Supabase, Vercel, Resend, Meta, Google and Microsoft). Their outages, policy decisions or changes can affect Krasis One, and their own terms apply to their services.",
      ],
    },
    {
      h: "Your content and ours",
      p: [
        "Your brand's data stays yours. You give Krasis permission to store and process it only to provide Krasis One. Krasis One's software, design and brand belong to Krasis; don't copy, resell or reverse-engineer them.",
      ],
    },
    {
      h: "Availability and liability",
      p: [
        "We work to keep Krasis One available, secure and accurate, but it is provided \"as is\" and we can't promise it will never be interrupted or free of errors.",
        "To the extent the law allows, Krasis is not liable for indirect or consequential losses (such as lost profits or data you could have backed up), and Krasis's total liability for any claim is limited to the fees the brand paid Krasis for Krasis One in the [3] months before the claim. Nothing here limits liability that can't be limited by law.",
        "The brand agrees to cover Krasis for claims caused by messages it sends without the needed permission, or by breaking these terms or the law.",
      ],
    },
    {
      h: "Ending",
      p: [
        "A brand can stop using Krasis One as agreed with Krasis. Krasis can end or pause access for serious or repeated breaches of these terms. When an account ends, data is deleted as described in the Privacy Policy; ask us before then if you need an export.",
      ],
    },
    {
      h: "Law and disputes",
      p: ["These terms are governed by the laws of India. The courts at [Pune, Maharashtra] have jurisdiction, after both sides first try in good faith to settle the dispute."],
    },
    {
      h: "Changes",
      p: [`When these terms change, everyone is asked to read and accept the new version before continuing. Version ${LEGAL_VERSION}.`],
    },
  ],
};

export const legalDocs = { terms, privacy } as const;
