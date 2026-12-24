import type uz from '../uz/home'

const messages: typeof uz = {
  meta: {
    title: "3D MULK — Uzbekistan's 3D real estate platform",
    description:
      'Explore apartments, houses, offices and state property in 3D. Sales, rentals, e-auctions, Rent-to-Own, mortgages and AI valuation — all in one place.',
  },
  hero: {
    eyebrow: "Uzbekistan's first 3D real estate platform",
    title: 'See your future home in 3D and choose with confidence',
    subtitle:
      'Verified listings, 360° virtual tours, transparent e-auctions and AI price valuation. Explore every property without leaving home.',
    imageAlt: 'Modern residential complexes in Tashkent',
  },
  search: {
    title: 'Property search',
    dealType: 'Deal type',
    type: 'Property type',
    anyType: 'All types',
    region: 'Region',
    anyRegion: 'All regions',
    maxPrice: 'Max price, UZS',
    maxPricePlaceholder: 'e.g. 900 000 000',
    rooms: 'Rooms',
    anyRooms: 'Any',
    roomsOption: '{n} rooms',
    roomsOptionPlus: '{n}+ rooms',
    submit: 'Search',
  },
  stats: {
    title: 'The platform in numbers',
    activeListings: 'Active listings',
    users: 'Users',
    deals: 'Completed deals',
    auctions: 'E-auction lots',
  },
  categories: {
    title: 'Property types',
    subtitle: 'Pick the category you need',
    count: '{n} listings',
  },
  featured: {
    title: 'Featured properties',
    subtitle: 'The latest offers from verified sellers',
    viewAll: 'All listings',
    empty: 'No active listings yet',
    emptyText: 'New listings appear here as soon as they pass moderation.',
  },
  auctions: {
    title: 'State property e-auctions',
    subtitle: 'Transparent, online and equal for everyone',
    live: 'Live',
    scheduled: 'Upcoming',
    lot: 'Lot #{n}',
    startingPrice: 'Starting price',
    currentPrice: 'Current price',
    endsAt: 'Ends: {date}',
    startsAt: 'Starts: {date}',
    bids: '{n} bids',
    viewAll: 'All auctions',
    empty: 'No active auctions right now',
    emptyText: 'New lots appear here as soon as they are announced.',
  },
  how: {
    title: 'How the platform works',
    subtitle: 'A dedicated workspace and a clear process for every participant',
    roles: {
      buyer: {
        title: 'Buyer',
        steps: [
          'Find the right property with filters, the map and AI Match',
          'Tour it in 3D and 360° from home and chat with the seller',
          'Close the deal with a secure escrow payment and e-signature',
        ],
      },
      company: {
        title: 'Developer',
        steps: [
          'Register your company and activate the workspace under a contract',
          'Upload listings, 3D models, panoramas and a construction camera',
          'Manage inquiries, viewings and sales analytics in one place',
        ],
      },
      investor: {
        title: 'Investor',
        steps: [
          'Add your portfolio and track ROI, rental income and appreciation',
          'The AI watch agent alerts you to price changes instantly',
          'Grow the portfolio through fractional investments and auction lots',
        ],
      },
      bank: {
        title: 'Bank / mortgage partner',
        steps: [
          'List mortgage products with rate, term and down payment',
          'Receive applications from buyers with full property details',
          'Send pre-approvals and decisions online',
        ],
      },
    },
  },
  features: {
    title: 'Why 3D MULK',
    tour3d: {
      title: '3D and 360° virtual tours',
      text: 'View every room from any angle, check dimensions and read annotations — get the full picture without visiting the property.',
      cta: 'Browse 3D listings',
    },
    ai: {
      title: 'AI valuation and assistant',
      text: 'AI estimates a fair price from location, size and market data. The assistant answers your questions in Uzbek, Russian and English.',
      cta: 'Estimate a price',
    },
    r2o: {
      title: 'Rent-to-Own',
      text: 'Rent first and have part of every payment credited toward the purchase. The price is locked when the contract starts.',
      cta: 'About Rent-to-Own',
    },
  },
  cta: {
    title: 'Join today',
    text: 'Sign up as a buyer, investor, realtor, developer or bank — registration is free.',
    register: 'Sign up',
    browse: 'Browse listings',
  },
  offline: {
    title: 'You are offline',
    text: 'The page could not be loaded. Properties you viewed or saved earlier are still available offline.',
    retry: 'Try again',
    saved: 'Properties available offline',
    savedEmpty: 'No properties are available offline yet. Open property pages while online and they are saved automatically.',
  },
}

export default messages
