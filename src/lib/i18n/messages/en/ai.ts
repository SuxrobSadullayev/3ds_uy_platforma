import type uz from '../uz/ai'

const messages: typeof uz = {
  widget: {
    open: 'Open AI assistant',
    close: 'Close assistant',
    title: 'AI assistant',
    subtitle: 'Write in Uzbek (Latin or Cyrillic), Russian or English',
    placeholder: 'Type your question…',
    send: 'Send',
    you: 'You',
    assistant: 'Assistant',
    thinking: 'Preparing an answer…',
    greeting:
      "Hi! I'm the 3D MULK assistant. Ask me about mortgages, rentals, auctions, Rent-to-Own, payments or a property. On a property page I can tell you its area and price.",
    error: 'Could not get an answer. Please try again later.',
    rateLimited: 'Too many messages. Please try again in 5 minutes.',
    tooLong: 'Messages are limited to 1000 characters.',
    disclaimer: 'AI answers are for information only. For legal matters, consult a realtor or a lawyer.',
    charCount: '{n}/1000',
  },
  faq: {
    greeting: 'Hello! How can I help? Ask about mortgages, rentals, e-auctions, Rent-to-Own, registration, payments or price valuation.',
    mortgage:
      'Mortgage: press "Mortgage" on a property page or compare partner banks (rate, term, down payment) at /ipoteka. You apply online; the bank reviews it and sends a preliminary decision to your cabinet. A 20–30% down payment is typical, and your income should be at least twice the monthly payment.',
    r2o:
      'Rent-to-Own: you move in now and pay monthly. An agreed part of each payment is credited towards the price, which is locked in the contract. At the end you pay the remainder and the property is registered to you. Offers: /rent-to-own.',
    auction:
      'E-auction: pick a lot at /auktsion, register and pay the deposit via Payme or Click. Then you can bid; bids in the final minutes extend the auction. The winner pays within the deadline and other participants get their deposits back.',
    rent: 'Rentals: use the "Rent" filter in the /mulklar catalog. Message the owner on the platform or book a viewing. The lease is concluded on the platform and signed electronically.',
    registration:
      'Registration: on /royxatdan-otish choose your role (buyer, investor, realtor, company or bank) and enter your email and phone. For security, enable two-factor authentication (2FA) in your profile settings.',
    payments:
      'Payments go through Payme and Click. The deal amount is held in escrow and released to the seller once both parties sign the contract. All payments and receipts are in your cabinet.',
    view3d:
      'On a property page you can rotate and zoom the 3D model and the 360° panorama; the model has room annotations. Low-end devices get a simplified model.',
    valuation:
      'Estimate a price for free at /narx-baholash: enter the type, area, size and rooms — the AI shows a price range based on similar properties. Without enough data, no price is made up.',
    investor:
      'Investors get a portfolio (current value and growth), market analytics, an ROI calculator, an AI watcher (alerts on price changes) and fractional ownership. Sign up as an investor: /royxatdan-otish.',
    contact:
      'Contact us at /boglanish or the call center (Mon–Sat, 9:00–18:00). For complex or legal questions, consult a realtor — you can message the agent from any property page in /mulklar.',
    propertyArea: '{title}: {area} m², {rooms} rooms{floor}.',
    propertyFloor: ', floor {floor}',
    propertyPrice: '{title} price: {price}.{mortgage}{r2o}',
    propertyMortgage: ' Mortgage is available.',
    propertyR2o: ' It can also be bought via Rent-to-Own.',
    unknown:
      'Sorry, I cannot answer that precisely. Ask about mortgages, rentals, auctions, Rent-to-Own, payments or valuation. Ask about a property on its page. For complex questions, contact a realtor: /boglanish.',
  },
}

export default messages
