import { sql } from 'drizzle-orm'
import {
  bigint,
  bigserial,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

// All money columns are whole Uzbek so'm (UZS) stored as bigint.
const money = (name: string) => bigint(name, { mode: 'number' })
const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date())

// ---------------------------------------------------------------- enums

export const userRole = pgEnum('user_role', [
  'super_admin',
  'company',
  'buyer',
  'investor',
  'realtor',
  'bank',
  'state_operator',
])
export const userStatus = pgEnum('user_status', ['active', 'blocked'])
export const kycStatus = pgEnum('kyc_status', ['none', 'pending', 'verified', 'rejected'])
export const organizationType = pgEnum('organization_type', ['company', 'bank'])
export const organizationStatus = pgEnum('organization_status', ['pending', 'active', 'blocked'])
export const subscriptionPlan = pgEnum('subscription_plan', ['standard', 'pro'])

export const propertyType = pgEnum('property_type', [
  'apartment',
  'house',
  'office',
  'shop',
  'warehouse',
  'under_construction',
  'state',
])
export const dealType = pgEnum('deal_type', ['sale', 'rent'])
export const propertyStatus = pgEnum('property_status', [
  'draft',
  'pending',
  'active',
  'rejected',
  'sold',
  'archived',
])
export const mediaKind = pgEnum('media_kind', ['image', 'video', 'model3d', 'panorama', 'floorplan'])

export const appointmentStatus = pgEnum('appointment_status', [
  'requested',
  'confirmed',
  'cancelled',
  'completed',
])
export const dealStatus = pgEnum('deal_status', [
  'initiated',
  'escrow_funded',
  'signed',
  'completed',
  'cancelled',
])
export const documentKind = pgEnum('document_kind', [
  'sale_contract',
  'rent_contract',
  'r2o_contract',
  'auction_protocol',
  'act',
  'receipt',
  'payment_schedule',
])

export const auctionType = pgEnum('auction_type', ['open', 'sealed', 'timed'])
export const auctionStatus = pgEnum('auction_status', [
  'draft',
  'scheduled',
  'live',
  'ended',
  'finalized',
  'cancelled',
])
export const depositStatus = pgEnum('deposit_status', ['pending', 'paid', 'refunded', 'forfeited'])

export const r2oStatus = pgEnum('r2o_status', [
  'pending',
  'active',
  'extended',
  'purchased',
  'completed',
  'cancelled',
])
export const installmentStatus = pgEnum('installment_status', ['due', 'paid', 'overdue'])

export const crmClientStatus = pgEnum('crm_client_status', ['lead', 'active', 'won', 'lost'])
export const crmInteractionKind = pgEnum('crm_interaction_kind', ['call', 'meeting', 'message', 'showing'])

export const mortgageStatus = pgEnum('mortgage_status', [
  'submitted',
  'reviewing',
  'pre_approved',
  'approved',
  'rejected',
  'withdrawn',
])

export const paymentPurpose = pgEnum('payment_purpose', [
  'auction_deposit',
  'r2o_installment',
  'deal_escrow',
  'subscription',
  'premium_listing',
  'fractional_shares',
])
export const paymentProvider = pgEnum('payment_provider', ['payme', 'click', 'uzum', 'manual'])
export const paymentStatus = pgEnum('payment_status', ['pending', 'paid', 'failed', 'refunded'])

export const fractionalStatus = pgEnum('fractional_status', ['open', 'funded', 'closed'])

// ---------------------------------------------------------------- identity

export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    type: organizationType('type').notNull(),
    name: text('name').notNull(),
    /** STIR / INN — Uzbek taxpayer id, 9 digits */
    tin: text('tin').notNull(),
    status: organizationStatus('status').default('pending').notNull(),
    plan: subscriptionPlan('plan').default('standard').notNull(),
    planUntil: timestamp('plan_until', { withTimezone: true }),
    contractSignedAt: timestamp('contract_signed_at', { withTimezone: true }),
    phone: text('phone'),
    website: text('website'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('organizations_tin_type_uq').on(t.tin, t.type)],
)

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    phone: text('phone'),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRole('role').default('buyer').notNull(),
    status: userStatus('status').default('active').notNull(),
    organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'set null' }),
    kycStatus: kycStatus('kyc_status').default('none').notNull(),
    locale: text('locale').default('uz').notNull(),
    /** AES-256-GCM encrypted TOTP secret (see lib/crypto.ts) */
    totpSecretEnc: text('totp_secret_enc'),
    totpEnabled: boolean('totp_enabled').default(false).notNull(),
    notifyEmail: boolean('notify_email').default(true).notNull(),
    notifySms: boolean('notify_sms').default(true).notNull(),
    referralCode: text('referral_code').notNull(),
    referredById: uuid('referred_by_id'),
    bonusPoints: integer('bonus_points').default(0).notNull(),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('users_email_uq').on(sql`lower(${t.email})`),
    uniqueIndex('users_phone_uq').on(t.phone),
    uniqueIndex('users_referral_code_uq').on(t.referralCode),
    index('users_role_idx').on(t.role),
    index('users_org_idx').on(t.organizationId),
  ],
)

export const sessions = pgTable(
  'sessions',
  {
    /** sha256 hex of the opaque cookie token; the raw token is never stored */
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** set once the TOTP step passed (or user has no 2FA) */
    twoFactorVerified: boolean('two_factor_verified').default(true).notNull(),
    ip: text('ip'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user_idx').on(t.userId), index('sessions_expires_idx').on(t.expiresAt)],
)

export const kycSubmissions = pgTable(
  'kyc_submissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentType: text('document_type').notNull(),
    /** AES-256-GCM encrypted passport / ID number */
    documentNumberEnc: text('document_number_enc').notNull(),
    documentLast4: text('document_last4').notNull(),
    fileKey: text('file_key'),
    status: kycStatus('status').default('pending').notNull(),
    reviewedById: uuid('reviewed_by_id').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    note: text('note'),
    createdAt: createdAt(),
  },
  (t) => [index('kyc_user_idx').on(t.userId), index('kyc_status_idx').on(t.status)],
)

// ---------------------------------------------------------------- properties

export const properties = pgTable(
  'properties',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'set null' }),
    type: propertyType('type').notNull(),
    dealType: dealType('deal_type').default('sale').notNull(),
    status: propertyStatus('status').default('draft').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    region: text('region').notNull(),
    district: text('district').notNull(),
    address: text('address').notNull(),
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    cadastralNumber: text('cadastral_number'),
    areaM2: numeric('area_m2', { precision: 10, scale: 2, mode: 'number' }).notNull(),
    rooms: integer('rooms').notNull(),
    floor: integer('floor'),
    totalFloors: integer('total_floors'),
    yearBuilt: integer('year_built'),
    /** sale price, or monthly rent when dealType = rent */
    price: money('price').notNull(),
    mortgageAvailable: boolean('mortgage_available').default(false).notNull(),
    installmentMonths: integer('installment_months'),
    discountPercent: integer('discount_percent'),
    discountUntil: timestamp('discount_until', { withTimezone: true }),
    constructionStage: text('construction_stage'),
    constructionPercent: integer('construction_percent'),
    constructionCameraUrl: text('construction_camera_url'),
    r2oEnabled: boolean('r2o_enabled').default(false).notNull(),
    r2oMonthlyPayment: money('r2o_monthly_payment'),
    r2oMinMonths: integer('r2o_min_months'),
    r2oPriceLockUntil: date('r2o_price_lock_until'),
    r2oBuybackTerms: text('r2o_buyback_terms'),
    tour360Url: text('tour_360_url'),
    featuredUntil: timestamp('featured_until', { withTimezone: true }),
    viewsCount: integer('views_count').default(0).notNull(),
    moderationNote: text('moderation_note'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('properties_status_idx').on(t.status),
    index('properties_owner_idx').on(t.ownerId),
    index('properties_org_idx').on(t.organizationId),
    index('properties_search_idx').on(t.status, t.dealType, t.type, t.region, t.price),
    index('properties_district_idx').on(t.region, t.district),
  ],
)

export const propertyMedia = pgTable(
  'property_media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    kind: mediaKind('kind').notNull(),
    storageKey: text('storage_key').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    /** 3D annotations: [{ label, x, y, z, note? }] for model3d media */
    annotations: jsonb('annotations').$type<{ label: string; x: number; y: number; z: number; note?: string }[]>(),
    createdAt: createdAt(),
  },
  (t) => [index('media_property_idx').on(t.propertyId, t.sortOrder)],
)

export const priceHistory = pgTable(
  'price_history',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    price: money('price').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('price_history_property_idx').on(t.propertyId, t.recordedAt)],
)

export const favorites = pgTable(
  'favorites',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.propertyId] })],
)

/** implicit feedback for AI Match: views, favorites, inquiries */
export const propertyEvents = pgTable(
  'property_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<'view' | 'favorite' | 'inquiry' | 'appointment'>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('property_events_user_idx').on(t.userId, t.createdAt)],
)

export const savedSearches = pgTable(
  'saved_searches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** catalog filter object, validated by lib/validation/catalog.ts */
    filters: jsonb('filters').$type<Record<string, string | number | boolean>>().notNull(),
    notify: boolean('notify').default(true).notNull(),
    lastNotifiedAt: timestamp('last_notified_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('saved_searches_user_idx').on(t.userId)],
)

// ---------------------------------------------------------------- communication

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('conversations_property_buyer_uq').on(t.propertyId, t.buyerId),
    index('conversations_buyer_idx').on(t.buyerId, t.lastMessageAt),
    index('conversations_seller_idx').on(t.sellerId, t.lastMessageAt),
  ],
)

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    attachmentKey: text('attachment_key'),
    attachmentName: text('attachment_name'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('messages_conversation_idx').on(t.conversationId, t.createdAt)],
)

export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    requesterId: uuid('requester_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    hostId: uuid('host_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    status: appointmentStatus('status').default('requested').notNull(),
    note: text('note'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('appointments_host_idx').on(t.hostId, t.scheduledAt),
    index('appointments_requester_idx').on(t.requesterId, t.scheduledAt),
  ],
)

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    link: text('link'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_user_idx').on(t.userId, t.createdAt)],
)

// ---------------------------------------------------------------- deals, payments, documents

export const deals = pgTable(
  'deals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    buyerId: uuid('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    realtorId: uuid('realtor_id').references(() => users.id, { onDelete: 'set null' }),
    amount: money('amount').notNull(),
    commissionPercent: numeric('commission_percent', { precision: 5, scale: 2, mode: 'number' }).notNull(),
    commissionAmount: money('commission_amount').notNull(),
    realtorCommissionAmount: money('realtor_commission_amount').default(0).notNull(),
    status: dealStatus('status').default('initiated').notNull(),
    buyerSignedAt: timestamp('buyer_signed_at', { withTimezone: true }),
    sellerSignedAt: timestamp('seller_signed_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('deals_buyer_idx').on(t.buyerId),
    index('deals_seller_idx').on(t.sellerId),
    index('deals_realtor_idx').on(t.realtorId),
    index('deals_status_idx').on(t.status, t.createdAt),
  ],
)

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    purpose: paymentPurpose('purpose').notNull(),
    /** id of the auction / r2o installment / deal / organization this pays for */
    referenceId: uuid('reference_id').notNull(),
    amount: money('amount').notNull(),
    provider: paymentProvider('provider').notNull(),
    status: paymentStatus('status').default('pending').notNull(),
    providerTxId: text('provider_tx_id'),
    /** provider-specific transaction state (Payme create/perform/cancel times, Click ids) */
    providerMeta: jsonb('provider_meta').$type<Record<string, string | number | null>>(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('payments_user_idx').on(t.userId, t.createdAt),
    index('payments_reference_idx').on(t.referenceId),
    uniqueIndex('payments_provider_tx_uq').on(t.provider, t.providerTxId),
  ],
)

export const documents = pgTable(
  'documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: documentKind('kind').notNull(),
    /** deal / auction / r2o agreement the document belongs to */
    referenceId: uuid('reference_id').notNull(),
    title: text('title').notNull(),
    /** rendered plain-text/markdown body; sha256 is what parties sign */
    body: text('body').notNull(),
    sha256: text('sha256').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('documents_reference_idx').on(t.referenceId)],
)

export const documentSignatures = pgTable(
  'document_signatures',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    /** 'platform' = password-confirmed signature; 'eimzo' = PKCS#7 from E-IMZO */
    method: text('method').$type<'platform' | 'eimzo'>().notNull(),
    signature: text('signature'),
    ip: text('ip'),
    signedAt: timestamp('signed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('document_signatures_uq').on(t.documentId, t.userId)],
)

// ---------------------------------------------------------------- auctions

export const auctions = pgTable(
  'auctions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    lotNumber: text('lot_number').notNull(),
    type: auctionType('type').default('open').notNull(),
    status: auctionStatus('status').default('draft').notNull(),
    startingPrice: money('starting_price').notNull(),
    minIncrement: money('min_increment').notNull(),
    depositAmount: money('deposit_amount').notNull(),
    participationFee: money('participation_fee').default(0).notNull(),
    currentPrice: money('current_price').notNull(),
    bidCount: integer('bid_count').default(0).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    /** bids in the last N seconds extend endsAt by N seconds (open/timed only) */
    antiSnipingSeconds: integer('anti_sniping_seconds').default(120).notNull(),
    winnerId: uuid('winner_id').references(() => users.id, { onDelete: 'set null' }),
    winningBidId: uuid('winning_bid_id'),
    paymentDueAt: timestamp('payment_due_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('auctions_lot_uq').on(t.lotNumber),
    index('auctions_status_idx').on(t.status, t.endsAt),
  ],
)

export const auctionParticipants = pgTable(
  'auction_participants',
  {
    auctionId: uuid('auction_id')
      .notNull()
      .references(() => auctions.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    depositStatus: depositStatus('deposit_status').default('pending').notNull(),
    /** public pseudonym shown in the bid feed instead of the real name */
    alias: text('alias').notNull(),
    registeredAt: timestamp('registered_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.auctionId, t.userId] })],
)

export const bids = pgTable(
  'bids',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    auctionId: uuid('auction_id')
      .notNull()
      .references(() => auctions.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    amount: money('amount').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('bids_auction_amount_idx').on(t.auctionId, t.amount), index('bids_user_idx').on(t.userId)],
)

// ---------------------------------------------------------------- rent-to-own

export const r2oAgreements = pgTable(
  'r2o_agreements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    lockedPrice: money('locked_price').notNull(),
    monthlyPayment: money('monthly_payment').notNull(),
    /** share of each monthly payment credited towards the purchase price, percent */
    equityPercent: integer('equity_percent').notNull(),
    termMonths: integer('term_months').notNull(),
    startDate: date('start_date').notNull(),
    status: r2oStatus('status').default('pending').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('r2o_tenant_idx').on(t.tenantId), index('r2o_seller_idx').on(t.sellerId)],
)

export const r2oInstallments = pgTable(
  'r2o_installments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    agreementId: uuid('agreement_id')
      .notNull()
      .references(() => r2oAgreements.id, { onDelete: 'cascade' }),
    seq: integer('seq').notNull(),
    dueDate: date('due_date').notNull(),
    amount: money('amount').notNull(),
    status: installmentStatus('status').default('due').notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('r2o_installments_seq_uq').on(t.agreementId, t.seq)],
)

// ---------------------------------------------------------------- investor

export const holdings = pgTable(
  'holdings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    investorId: uuid('investor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    region: text('region').notNull(),
    district: text('district').notNull(),
    areaM2: numeric('area_m2', { precision: 10, scale: 2, mode: 'number' }).notNull(),
    purchasePrice: money('purchase_price').notNull(),
    purchaseDate: date('purchase_date').notNull(),
    expenses: money('expenses').default(0).notNull(),
    /** 100 = whole property; less for fractional ownership */
    sharePercent: numeric('share_percent', { precision: 5, scale: 2, mode: 'number' }).default(100).notNull(),
    resaleListed: boolean('resale_listed').default(false).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('holdings_investor_idx').on(t.investorId)],
)

export const watchlist = pgTable(
  'watchlist',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'cascade' }),
    region: text('region'),
    district: text('district'),
    thresholdPercent: integer('threshold_percent').default(5).notNull(),
    /** price (or district median per m²) at the last notification */
    baselineValue: money('baseline_value').notNull(),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('watchlist_user_idx').on(t.userId)],
)

export const fractionalOfferings = pgTable('fractional_offerings', {
  id: uuid('id').primaryKey().defaultRandom(),
  propertyId: uuid('property_id')
    .notNull()
    .references(() => properties.id, { onDelete: 'restrict' }),
  createdById: uuid('created_by_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  totalShares: integer('total_shares').notNull(),
  sharesSold: integer('shares_sold').default(0).notNull(),
  pricePerShare: money('price_per_share').notNull(),
  expectedYieldPercent: numeric('expected_yield_percent', { precision: 5, scale: 2, mode: 'number' }).notNull(),
  status: fractionalStatus('status').default('open').notNull(),
  createdAt: createdAt(),
})

export const fractionalShares = pgTable(
  'fractional_shares',
  {
    offeringId: uuid('offering_id')
      .notNull()
      .references(() => fractionalOfferings.id, { onDelete: 'cascade' }),
    investorId: uuid('investor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    shares: integer('shares').notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.offeringId, t.investorId] })],
)

// ---------------------------------------------------------------- realtor CRM

export const crmClients = pgTable(
  'crm_clients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    realtorId: uuid('realtor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    fullName: text('full_name').notNull(),
    phone: text('phone'),
    email: text('email'),
    interests: text('interests'),
    budget: money('budget'),
    status: crmClientStatus('status').default('lead').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('crm_clients_realtor_idx').on(t.realtorId)],
)

export const crmInteractions = pgTable(
  'crm_interactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => crmClients.id, { onDelete: 'cascade' }),
    realtorId: uuid('realtor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: crmInteractionKind('kind').notNull(),
    note: text('note').notNull(),
    /** future date = planned calendar event; past = logged history */
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    done: boolean('done').default(false).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('crm_interactions_realtor_idx').on(t.realtorId, t.scheduledAt)],
)

export const realtorAssignments = pgTable(
  'realtor_assignments',
  {
    realtorId: uuid('realtor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    commissionPercent: numeric('commission_percent', { precision: 5, scale: 2, mode: 'number' }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.realtorId, t.propertyId] })],
)

// ---------------------------------------------------------------- bank

export const mortgageProducts = pgTable(
  'mortgage_products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    annualRatePercent: numeric('annual_rate_percent', { precision: 5, scale: 2, mode: 'number' }).notNull(),
    maxTermMonths: integer('max_term_months').notNull(),
    minDownPaymentPercent: integer('min_down_payment_percent').notNull(),
    maxAmount: money('max_amount').notNull(),
    active: boolean('active').default(true).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('mortgage_products_org_idx').on(t.organizationId)],
)

export const mortgageApplications = pgTable(
  'mortgage_applications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicantId: uuid('applicant_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => mortgageProducts.id, { onDelete: 'restrict' }),
    propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
    propertyPrice: money('property_price').notNull(),
    downPayment: money('down_payment').notNull(),
    termMonths: integer('term_months').notNull(),
    monthlyIncome: money('monthly_income').notNull(),
    status: mortgageStatus('status').default('submitted').notNull(),
    approvedRatePercent: numeric('approved_rate_percent', { precision: 5, scale: 2, mode: 'number' }),
    decisionNote: text('decision_note'),
    decidedById: uuid('decided_by_id').references(() => users.id, { onDelete: 'set null' }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('mortgage_applications_applicant_idx').on(t.applicantId),
    index('mortgage_applications_product_idx').on(t.productId, t.status),
  ],
)

// ---------------------------------------------------------------- platform

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    ip: text('ip'),
    userAgent: text('user_agent'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [
    index('audit_logs_created_idx').on(t.createdAt),
    index('audit_logs_actor_idx').on(t.actorId, t.createdAt),
    index('audit_logs_entity_idx').on(t.entityType, t.entityId),
  ],
)

export const platformSettings = pgTable('platform_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedById: uuid('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: updatedAt(),
})

/** fixed-window counters for rate limiting (works across app instances) */
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  resetAt: timestamp('reset_at', { withTimezone: true }).notNull(),
})

export type User = typeof users.$inferSelect
export type Role = (typeof userRole.enumValues)[number]
export type Property = typeof properties.$inferSelect
export type PropertyType = (typeof propertyType.enumValues)[number]
export type Auction = typeof auctions.$inferSelect
