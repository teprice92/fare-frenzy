import { passengers } from './passengers.js'

export const rules = {
  startSeconds: 60, flagCents: 5000, centsPerMeter: 20,
  // The riders' patience. Speedy takes real pace on any distance: see docs/CRAZY-TAXI-RESEARCH.md §9 before changing these.
  boardingAllowance: 6, metersPerSecond: 19, centsPerSecond: 200,
  // The shift clock's side of a pickup: the time the trip needs, at the pace of a good driver. Each fare already taken this shift trims it
  // by `tighten`, down to `least` of the whole, so that every shift ends. See §10, and run tools/sim-economy.mjs before and after a change.
  travel: { allowance: 1, metersPerSecond: 34, tighten: 0.04, least: 0.5 },
  speedMps: 30, speedSeconds: 2,
  tips: { speed: 25, jump: 100, drift: 50, 'near-miss': 25 }, comboStep: 0.5,
  // Seconds for the shift clock at the drop-off, the same on every fare, as in Crazy Taxi: distance was paid for at the pickup.
  ratings: [
    { rating: 'Speedy', fraction: 0.45, addSeconds: 5 },
    { rating: 'Normal', fraction: 0.2, addSeconds: 2 },
    { rating: 'Slow', fraction: 0, addSeconds: 0 }
  ],
  licenses: [
    [0, 'No License'], [1, 'E'], [100000, 'D'], [200000, 'C'],
    [300000, 'B'], [400000, 'A'], [500000, 'S'], [1000000, 'Awesome'], [2000000, 'Crazy']
  ]
}

// ID, minimum meters, ring color, ring radius.
export const tiers = [
  ['red', 0, '#ff4040', 15],
  ['orange', 400, '#ff9226', 13],
  ['yellow', 800, '#ffe340', 11],
  ['light-green', 1200, '#a6ed42', 9],
  ['green', 1600, '#19cb68', 7]
].map(([id, minMeters, color, radius]) => ({
  id, minMeters, color, radius,
  minBaseCents: rules.flagCents + minMeters * rules.centsPerMeter,
  spawnWeight: passengers.filter(p => p.tier === id).length
}))

function nonnegative(n, integer = false) {
  if (!Number.isFinite(n) || n < 0 || (integer && !Number.isSafeInteger(n))) {
    throw new RangeError('Invalid fare quantity')
  }
  return n
}

export function quote(meters) {
  nonnegative(meters)
  return {
    meters, tier: tiers.findLast(t => meters >= t.minMeters).id,
    baseCents: rules.flagCents + Math.round(meters * rules.centsPerMeter),
    seconds: rules.boardingAllowance + Math.ceil(meters / rules.metersPerSecond)
  }
}

/** Whole seconds a pickup puts on the shift clock: what the trip needs. @param taken fares picked up earlier in this shift */
export function grant({ meters }, taken = 0) {
  nonnegative(meters)
  nonnegative(taken, true)
  const { allowance, metersPerSecond, tighten, least } = rules.travel
  return Math.max(1, Math.round((allowance + meters / metersPerSecond) * Math.max(least, 1 - tighten * taken)))
}

export function stunt(state, event, aboard = 1) {
  const { combo = 0, tipsCents = 0 } = state
  nonnegative(combo, true)
  nonnegative(tipsCents, true)
  if (event === 'collision') return { combo: 0, tipsCents }
  if (!Object.hasOwn(rules.tips, event) || !Number.isInteger(aboard) || aboard < 1 || aboard > 4)
    throw new RangeError('Invalid stunt or headcount')
  const tip = Math.round(rules.tips[event] * (1 + combo * rules.comboStep) * aboard)
  return { combo: combo + 1, tipsCents: tipsCents + tip }
}

export function settle({ baseCents, seconds }, remaining, tipsCents = 0, fixed = false) {
  nonnegative(baseCents, true)
  nonnegative(tipsCents, true)
  if (!Number.isFinite(remaining) || remaining > nonnegative(seconds) || !seconds)
    throw new RangeError('Invalid timer')
  if (remaining <= 0) return { rating: 'Bad', payoutCents: 0, bonusCents: 0, addSeconds: 0 }
  const { rating, addSeconds } = rules.ratings.find(r => remaining / seconds >= r.fraction)
  const bonusCents = Math.round(remaining * rules.centsPerSecond)
  return { rating, payoutCents: baseCents + tipsCents + bonusCents, bonusCents,
    addSeconds: fixed ? 0 : addSeconds }
}

export function license(totalCents) {
  nonnegative(totalCents, true)
  return rules.licenses.findLast(([min]) => totalCents >= min)[1]
}

// One pickup per party. Consecutive stops follow the streets in listed order.
export const groups = [
  { name: 'Tin Finch Press', pickupId: 'stop-32',
    stops: [['sol','42'], ['dex','31'], ['wren','11']] },
  { name: 'Pier Double Act', pickupId: 'stop-67',
    stops: [['mina','77'], ['zane','75']] },
  { name: 'Foamcrest Relay', pickupId: 'stop-78',
    stops: [['kit','68'], ['rio','48'], ['cruz','28'], ['luz','08']] }
].map(({ name, pickupId, stops }) => ({
  name, pickupId, stops: stops.map(([passengerId, address]) => ({
    passengerId, destinationId: 'poi-' + address
  }))
}))
