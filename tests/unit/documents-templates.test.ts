import { describe, expect, it } from 'vitest'
import { DOCUMENT_KINDS, documentTitle, moneyWithWords, renderDocument, type DocParty, type DocProperty, type DocumentDataMap } from '@/lib/documents/templates'

const seller: DocParty = { fullName: 'Aliyev Vali', passportLast4: '4567', phone: '+998901234567', email: 'vali@example.uz', organization: { name: 'Mega Qurilish MChJ', tin: '123456789' } }
const buyer: DocParty = { fullName: 'Karimova Nodira', passportLast4: null, phone: null, email: 'nodira@example.uz' }
const property: DocProperty = {
  title: '3 xonali kvartira',
  typeLabel: 'Kvartira',
  region: 'Toshkent shahri',
  district: 'Yunusobod',
  address: '19-mavze, 5-uy, 12-xonadon',
  cadastralNumber: '10:07:05:01:01:0123',
  areaM2: 84.5,
  rooms: 3,
  floor: 4,
  totalFloors: 9,
}
const date = new Date('2026-12-24T09:00:00Z')

const sale: DocumentDataMap['sale_contract'] = {
  number: 'B-ABCDEF12',
  date,
  seller,
  buyer,
  property,
  amount: 1_250_000_000,
  commissionPercent: 2,
  commissionAmount: 25_000_000,
  realtorCommissionAmount: 12_500_000,
}

describe('renderDocument', () => {
  it('fills the sale contract with parties, property, cadastre and amounts in digits and words', () => {
    const { title, body } = renderDocument('sale_contract', sale)
    expect(title).toBe("Ko'chmas mulk oldi-sotdi shartnomasi № B-ABCDEF12")
    expect(body).toContain("KO'CHMAS MULK OLDI-SOTDI SHARTNOMASI № B-ABCDEF12")
    expect(body).toContain('24.12.2026')
    expect(body).toContain('SOTUVCHI: Aliyev Vali')
    expect(body).toContain('Mega Qurilish MChJ, STIR 123456789')
    expect(body).toContain('****4567 (KYC tasdiqlangan)')
    expect(body).toContain('XARIDOR: Karimova Nodira')
    expect(body).toContain('Kadastr raqami: 10:07:05:01:01:0123')
    expect(body).toContain('Toshkent shahri, Yunusobod, 19-mavze, 5-uy, 12-xonadon')
    expect(body).toContain("1 250 000 000 so'm (bir milliard ikki yuz ellik million so'm)")
    expect(body).toContain("25 000 000 so'm (yigirma besh million so'm)")
    expect(body).toContain("Rieltor xizmati haqi: 12 500 000 so'm")
    expect(body).toContain("Sotuvchiga o'tkaziladigan summa: 1 212 500 000 so'm")
    expect(body).toContain('4/9-qavat')
  })

  it('omits passport data when the party is not KYC verified', () => {
    const { body } = renderDocument('sale_contract', sale)
    const buyerBlock = body.slice(body.indexOf('XARIDOR:'), body.indexOf('XARIDOR:') + 120)
    expect(buyerBlock).not.toContain('****')
  })

  it('omits the realtor line when there is no realtor commission', () => {
    const { body } = renderDocument('sale_contract', { ...sale, realtorCommissionAmount: 0 })
    expect(body).not.toContain('Rieltor')
    expect(body).toContain("2.4. Sotuvchiga o'tkaziladigan summa: 1 225 000 000 so'm")
  })

  it('marks a missing cadastral number', () => {
    const { body } = renderDocument('act', { number: 'A-1', date, transferor: seller, receiver: buyer, property: { ...property, cadastralNumber: null }, contractNumber: 'B-1', amount: 5_000 })
    expect(body).toContain("Kadastr raqami: ko'rsatilmagan")
    expect(body).toContain("Ko'chmas mulk oldi-sotdi shartnomasi № B-1")
    expect(body).toContain("5 000 so'm (besh ming so'm)")
  })

  it('is deterministic', () => {
    expect(renderDocument('sale_contract', sale)).toEqual(renderDocument('sale_contract', sale))
  })

  it('renders every kind', () => {
    const data: DocumentDataMap = {
      sale_contract: sale,
      rent_contract: { number: 'I-1', date, landlord: seller, tenant: buyer, property, monthlyRent: 6_000_000, termMonths: 12, startDate: date, deposit: 6_000_000 },
      r2o_contract: { number: 'R-1', date, seller, tenant: buyer, property, lockedPrice: 900_000_000, monthlyPayment: 10_000_000, equityPercent: 40, termMonths: 24, startDate: date },
      auction_protocol: {
        number: 'L-1',
        date,
        lotNumber: 'LOT-2026-001',
        auctionTitle: 'Davlat binosi',
        organizer: seller,
        winner: buyer,
        property: null,
        startingPrice: 100_000_000,
        finalPrice: 135_000_000,
        bidCount: 7,
        endedAt: date,
        paymentDueAt: date,
      },
      act: { number: 'A-1', date, transferor: seller, receiver: buyer, property, contractNumber: 'B-1', amount: 1_000 },
      receipt: { number: 'K-1', date, payer: buyer, purpose: 'Escrow', amount: 1_000_000, paymentId: 'p-1', provider: 'Payme', providerTxId: 'tx-1', paidAt: date },
      payment_schedule: {
        number: 'J-1',
        date,
        payer: buyer,
        payee: seller,
        property,
        rows: [
          { seq: 1, dueDate: new Date('2027-01-24T00:00:00Z'), amount: 10_000_000 },
          { seq: 2, dueDate: new Date('2027-02-24T00:00:00Z'), amount: 10_000_000 },
        ],
      },
    }
    for (const kind of DOCUMENT_KINDS) {
      const { title, body } = renderDocument(kind, data[kind] as never)
      expect(title).toBe(documentTitle(kind, data[kind].number))
      expect(body.length).toBeGreaterThan(100)
      expect(body).not.toMatch(/undefined|NaN|\[object Object\]/)
    }
    expect(renderDocument('r2o_contract', data.r2o_contract).body).toContain("jami 96 000 000 so'm (to'qson olti million so'm)")
    expect(renderDocument('auction_protocol', data.auction_protocol).body).toContain("135 000 000 so'm (bir yuz o'ttiz besh million so'm)")
    const schedule = renderDocument('payment_schedule', data.payment_schedule).body
    expect(schedule).toContain("Jami: 20 000 000 so'm (yigirma million so'm)")
    expect(schedule).toContain('24.01.2027')
  })

  it('rejects an empty payment schedule', () => {
    expect(() => renderDocument('payment_schedule', { number: 'J', date, payer: buyer, payee: seller, property, rows: [] })).toThrow()
  })

  it('moneyWithWords', () => {
    expect(moneyWithWords(1_001)).toBe("1 001 so'm (bir ming bir so'm)")
  })
})
