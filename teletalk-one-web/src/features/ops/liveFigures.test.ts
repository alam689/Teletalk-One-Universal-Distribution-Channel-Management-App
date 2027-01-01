import { afterEach, expect, it } from 'vitest'
import { mnpRequestsFor, sendMock } from '../activation/activationMock'
import { commissionFiguresFor } from '../counter/commissionFigures'
import { statementLinesFor, stockCountsFor } from '../counter/counterMock'
import { campaignFiguresFor, salesFiguresFor, targetFiguresFor } from '../counter/outletFigures'
import { __resetSales, ledgerFor } from '../counter/outletRecords'
import type { OutboxEntry } from '../../lib/outbox'
import { liveFiguresFor } from './liveFigures'
import { settlementsFor } from './moneyFigures'

const POS = '20060794'
let n = 0
const send = (path: string, body: object) =>
  sendMock({ id: `live-${n++}`, path, body: { posCode: POS, ...body } } as OutboxEntry)
const sumOf = (ns: number[]) => ns.reduce((a, b) => a + b, 0)

afterEach(__resetSales)

it('moves every report by the same sale', async () => {
  const closed = settlementsFor(POS).slice(1)
  const month = salesFiguresFor(POS, 'month')
  const campaign = campaignFiguresFor(POS)
  const all = commissionFiguresFor('30040001').summary.today.total

  await send('/transactions', {
    kind: 'activation',
    simSerial: '8988015123456780025',
    productCode: 'TARUNNO',
  })
  await send('/transactions/recharge', { msisdn: '01512345678', amount: 200, channel: 'sell' })

  // ৳50 and the campaign's ৳20, then 3.5% of ৳200.
  expect(liveFiguresFor(POS)).toEqual({
    balance: 11_531.04,
    commissionToday: 489.5,
    simStock: 147,
  })
  for (const period of ['today', 'week', 'month'] as const) {
    const summary = commissionFiguresFor(POS).summary[period]
    expect(sumOf(summary.lines.map((l) => l.amount))).toBeCloseTo(summary.total, 2)
    expect(salesFiguresFor(POS, period).commission).toBe(summary.total)
  }
  const today = salesFiguresFor(POS, 'today')
  expect(today.points[0]).toEqual({
    activations: today.activations,
    rechargeAmount: today.rechargeAmount,
  })
  expect(salesFiguresFor(POS, 'month')).toMatchObject({
    activations: month.activations + 1,
    rechargeAmount: month.rechargeAmount + 200,
  })
  expect(targetFiguresFor(POS).recharge.achieved).toBe(month.rechargeAmount + 200)
  expect(campaignFiguresFor(POS).tarunno.achieved).toBe(campaign.tarunno.achieved + 1)
  expect(statementLinesFor(POS)[0].earned).toBe(commissionFiguresFor(POS).summary.month.total)
  expect(settlementsFor(POS).slice(1)).toEqual(closed)
  expect(commissionFiguresFor('30040001').summary.today.total).toBeCloseTo(all + 77, 2)
  expect(stockCountsFor(POS, 'sim').get('TARUNNO')).toBe(32)
  expect(
    ledgerFor(POS)
      .slice(0, 2)
      .map((r) => r.kind),
  ).toEqual(['recharge', 'activation'])
})

it('uses a SIM but earns nothing on a replacement or a port-in', async () => {
  const commission = commissionFiguresFor(POS).summary.today.total
  await send('/transactions', {
    kind: 'replacement',
    msisdn: '01512345678',
    simSerial: '8988016123456780025',
  })
  await send('/transactions', {
    kind: 'portIn',
    msisdn: '01711223378',
    donorOperator: 'grameenphone',
    simSerial: '8988015123456780026',
  })
  expect(liveFiguresFor(POS)).toMatchObject({ simStock: 146, commissionToday: commission })
  expect(stockCountsFor(POS, 'sim').get('BORNOMALA')).toBe(40)
  expect(mnpRequestsFor(POS).some((r) => r.msisdn === '01711223378')).toBe(true)
})
