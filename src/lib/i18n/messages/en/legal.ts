import type uz from '../uz/legal'
import type { LegalSection } from '../uz/legal'

const terms: LegalSection[] = [
  {
    title: 'General provisions',
    paragraphs: [
      'These Terms of Use (the "Terms") govern the relationship between the 3D MULK real estate platform (the "Platform") and any individual or legal entity using it (the "User").',
      'Under the Civil Code of the Republic of Uzbekistan these Terms constitute a public offer. Registering or starting to use the Platform means full and unconditional acceptance of the Terms.',
      'The Platform operates in accordance with the laws of the Republic of Uzbekistan "On Electronic Commerce", "On Personal Data", "On Electronic Digital Signature" and other legislation.',
    ],
  },
  {
    title: 'Registration and account',
    paragraphs: [
      'Persons aged 18 or over with full legal capacity and lawfully registered organizations may register. Users must provide accurate, complete and up-to-date information.',
      'Deals, e-auctions and payments require identity verification (KYC) based on a passport or ID card. Some features are restricted for unverified accounts.',
      'Users must keep their login, password and two-factor codes confidential and are responsible for all actions performed from their account. Any unauthorized access must be reported to the Platform immediately.',
    ],
  },
  {
    title: 'Roles and workspaces',
    paragraphs: ['The Platform has the following roles; each role acts only within its own workspace:'],
    list: [
      'Developer — publishes listings after signing a contract with the Platform and having the organization activated;',
      'Buyer — views properties, talks to sellers, concludes deals and pays;',
      'Investor — manages a portfolio, monitors prices, takes part in fractional investments and auctions;',
      'Realtor / agent — manages clients and brokers deals for an agreed commission;',
      'Bank / mortgage partner — publishes mortgage products and reviews applications;',
      'State operator — puts state property up for e-auction and approves the results (appointed by the Platform administrator).',
    ],
  },
  {
    title: 'Listing rules',
    paragraphs: [
      'The seller warrants that they own or are entitled to dispose of the property and will provide supporting documents (cadastral extract, power of attorney, etc.) on request.',
      'Price, area, address, photos, 3D models and other listing data must be truthful. Prices are stated in Uzbek so\'m.',
      'All listings are moderated. The Platform may reject or remove, with a stated reason, listings that break the rules, are misleading, duplicated or infringe third-party rights.',
      'Prohibited: fake listings, using other people\'s photos without permission, pushing for payment outside the Platform, discriminatory or unlawful content.',
    ],
  },
  {
    title: 'E-auctions',
    paragraphs: [
      'Only KYC-verified Users who have paid the security deposit (and the participation fee, if any) set in the lot terms may take part in an e-auction.',
      'A bid cannot be withdrawn and is binding. A bid placed shortly before the end may automatically extend the auction (anti-sniping).',
      'The winner pays in full within the period stated in the lot documents and signs the results protocol with an electronic digital signature. If payment is not made on time, the security deposit is forfeited.',
      'Deposits of participants who did not win are refunded through the payment system after the auction ends.',
    ],
  },
  {
    title: 'Payments and escrow',
    paragraphs: [
      'Payments are processed by connected licensed payment systems (Payme, Click, Uzum and others). The Platform does not store bank card data.',
      'Deal funds are held in secure escrow and released to the seller after both parties sign the contract and the deal conditions are met. If a deal is cancelled, funds are refunded in accordance with the law and the contract.',
      'The Platform is not responsible for payments made outside the Platform.',
    ],
  },
  {
    title: 'Commission and fees',
    paragraphs: [
      'A commission is charged to the seller on deals completed through the Platform. The rate (usually 1–3% of the deal amount) is set in the Platform settings and shown before the deal is concluded.',
      'Prices of developer subscriptions (Standard, Pro), premium placement, auction participation fees and other paid services are published in the relevant sections. Realtor commission is agreed between the parties.',
    ],
  },
  {
    title: 'Rent-to-Own',
    paragraphs: [
      'Under Rent-to-Own the tenant makes monthly payments, an agreed share of which is credited toward the purchase price. The purchase price is locked on the day the contract is signed.',
      'Late payments have the consequences set out in the contract. At the end of the term the tenant may buy the property, extend the contract or exit it.',
    ],
  },
  {
    title: 'Liability',
    paragraphs: [
      'The Platform is an information intermediary and, except for the escrow service, is not a party to deals between Users. The User who published a listing is responsible for its content.',
      'Results of the AI valuation, AI Match and the AI assistant are recommendations only and do not replace an official report by a licensed appraiser.',
      'The Platform is not liable for indirect losses caused by technical failures, outages of third-party services (payment systems, SMS, maps) or force majeure. In any case the Platform\'s liability is limited to the service fees the User has paid to the Platform.',
    ],
  },
  {
    title: 'Intellectual property',
    paragraphs: [
      'The Platform\'s software, design and brand belong to its owner. Content uploaded by a User (photos, 3D models, descriptions) remains theirs; the User grants the Platform a non-exclusive licence to use it for displaying the listing.',
    ],
  },
  {
    title: 'Dispute resolution',
    paragraphs: [
      'These Terms are governed by the laws of the Republic of Uzbekistan. Disputes are first resolved by negotiation; a claim is reviewed within 30 days.',
      'If no agreement is reached, the dispute is heard by the competent court in the manner established by the legislation of the Republic of Uzbekistan.',
    ],
  },
  {
    title: 'Changes to the Terms',
    paragraphs: [
      'The Platform may amend the Terms. Material changes are announced on the Platform and by email at least 10 days before they take effect. Continued use after the changes means acceptance.',
    ],
  },
]

const privacy: LegalSection[] = [
  {
    title: 'General provisions',
    paragraphs: [
      'This Privacy Policy sets out how the 3D MULK Platform collects, processes, stores and protects the personal data of its Users.',
      'The Policy is drawn up in accordance with the Law of the Republic of Uzbekistan "On Personal Data" (ZRU-547) and other legislation. By registering, the User consents to the processing of their data for the purposes stated in this Policy.',
    ],
  },
  {
    title: 'What data we collect',
    paragraphs: ['We collect only the data needed to provide the service:'],
    list: [
      'Account data: full name, email, phone number, chosen role, language and notification settings;',
      'Identity verification (KYC): document type, passport/ID number and a copy of the document;',
      'Organization data: name, taxpayer ID (STIR), contacts (for developers and banks);',
      'Activity data: listings, favorites, searches, messages, viewings, deals, auction bids, mortgage applications;',
      'Payment data: amount, purpose, the payment system\'s transaction ID (we never store card data);',
      'Technical data: IP address, browser type, sign-in times, session, language and theme cookies.',
    ],
  },
  {
    title: 'Purposes of processing',
    paragraphs: [
      'Data is processed to create and protect accounts, publish and moderate listings, carry out deals, e-auctions and payments, comply with anti-fraud and anti-money-laundering requirements (AML/KYC), send notifications, generate AI recommendations and improve the service.',
    ],
  },
  {
    title: 'Where data is stored',
    paragraphs: [
      'As required by law, personal data of citizens of the Republic of Uzbekistan is stored in databases on servers located in the territory of the Republic of Uzbekistan.',
      'Questions sent to the AI assistant may be passed to an artificial intelligence provider to prepare an answer. Do not share passport numbers, card details or other sensitive data in the assistant chat.',
    ],
  },
  {
    title: 'Retention periods',
    paragraphs: ['Data is kept for as long as needed for its purpose:'],
    list: [
      'account data — while the account is active and for 3 years after deletion;',
      'KYC and deal data — at least 5 years after the relationship ends, as required by AML rules;',
      'audit and security logs — 3 years;',
      'technical logs and sessions — up to 12 months.',
    ],
  },
  {
    title: 'How we protect data',
    paragraphs: [
      'All connections are encrypted with TLS. Passport/ID numbers and two-factor keys are stored encrypted (AES-256-GCM); passwords are hashed with argon2id and never stored in plain text.',
      'Access to data is restricted by role (RBAC), all important actions are recorded in an audit log, and database backups are made regularly.',
    ],
  },
  {
    title: 'Sharing with third parties',
    paragraphs: [
      'We do not sell personal data. Data is shared only to the extent needed to provide the service: with payment systems (Payme, Click, Uzum), SMS and email providers, the other party to a deal, the bank you applied to, and competent state authorities where required by law.',
    ],
  },
  {
    title: 'Cookies',
    paragraphs: ['The Platform uses only essential cookies: the sign-in session, chosen language and theme. No advertising or tracking cookies are used.'],
  },
  {
    title: 'Your rights',
    paragraphs: ['You have the right to:'],
    list: [
      'know whether your data is processed and what it contains;',
      'correct inaccurate or outdated data (in profile settings or on request);',
      'request deletion of data the law does not require us to keep, and withdraw consent;',
      'turn off notification channels (SMS, email);',
      'complain to the competent state authority or a court if you believe your rights have been violated.',
    ],
  },
  {
    title: 'Minors',
    paragraphs: ['The Platform is not intended for persons under 18 and does not knowingly collect their data.'],
  },
  {
    title: 'Changes and contact',
    paragraphs: [
      'Changes to this Policy are published on this page; we notify you of material changes by email.',
      'For personal data requests: privacy@3dmulk.uz or the form on the Contact page. Requests are handled within the time limits set by law.',
    ],
  },
]

const messages: typeof uz = {
  notice: 'This document is a template and must be reviewed and approved by a lawyer before official publication.',
  updated: 'Last updated: {date}',
  toc: 'Contents',
  about: {
    metaTitle: 'About us',
    metaDescription: '3D MULK is digitizing the real estate market of Uzbekistan with 3D technology and artificial intelligence.',
    title: 'About us',
    lead: '3D MULK is a single trusted real estate platform for buyers, sellers, investors, banks and state institutions.',
    missionTitle: 'Our mission',
    mission:
      'To fully digitize the real estate market of Uzbekistan: sales and rentals of residential and commercial property, state property sales through e-auctions, investment and Rent-to-Own — in one place, transparently and securely.',
    problemsTitle: 'Problems we solve',
    problems: [
      { title: 'Transparency and fraud', text: 'Verified sellers, KYC, moderation, escrow payments and an audit log make deals safe.' },
      { title: 'Choosing without visiting', text: '3D models, 360° tours and construction cameras let you study a property fully from home.' },
      { title: 'Complex paperwork', text: 'Contracts are generated automatically and signed electronically in minutes.' },
      { title: 'Analytics for investors', text: 'Portfolio tracking, ROI calculations, price monitoring and an AI watch agent keep an eye on the market.' },
      { title: 'Paper-based state auctions', text: 'State property is sold in transparent online auctions with a live timer and open bids.' },
      { title: 'A digital service in Uzbek', text: 'The platform and AI assistant work in Uzbek, Russian and English.' },
    ],
    rolesTitle: 'Who works on the platform',
    rolesLead: 'Each participant has a dedicated workspace tailored to their tasks.',
    roles: {
      company: 'Listings, 3D visualization, construction progress and sales analytics.',
      buyer: 'Search, 3D viewing, chat, viewings, secure payment and contracts.',
      investor: 'Portfolio, price monitoring, ROI and fractional investments.',
      realtor: 'Client base (CRM), deals and commission tracking.',
      bank: 'Mortgage products, applications and pre-approvals.',
      state_operator: 'Announcing state property e-auctions and approving results.',
      super_admin: 'Platform management, moderation, settings and reports.',
    },
    ctaTitle: 'Have questions?',
    ctaText: 'Contact us about partnerships and connecting developers and banks.',
    ctaButton: 'Contact us',
  },
  contact: {
    metaTitle: 'Contact',
    metaDescription: 'Contact the 3D MULK team: call center, email and contact form.',
    title: 'Contact us',
    lead: 'Write to us with a question, suggestion or partnership request — we reply within 24 hours on business days.',
    infoTitle: 'Contact details',
    phone: 'Phone',
    email: 'Email',
    address: 'Address',
    addressValue: 'Tashkent, Republic of Uzbekistan',
    hours: 'Working hours',
    form: {
      title: 'Send a message',
      name: 'Your name',
      contact: 'Phone or email',
      contactHint: 'So we can reply: +998 90 123 45 67 or you@example.uz',
      message: 'Message',
      submit: 'Send',
      success: 'Thank you! Your message has been received and we will get back to you soon.',
      honeypot: 'Leave this field empty',
      privacy: 'By sending this form you agree to the processing of your data under the {link}.',
      privacyLink: 'Privacy Policy',
    },
  },
  terms: {
    metaTitle: 'Terms of Use',
    metaDescription: '3D MULK terms of use: roles, listings, e-auctions, payments, commission and liability.',
    title: 'Terms of Use',
    sections: terms,
  },
  privacy: {
    metaTitle: 'Privacy Policy',
    metaDescription: 'How 3D MULK collects, stores and protects personal data.',
    title: 'Privacy Policy',
    sections: privacy,
  },
}

export default messages
