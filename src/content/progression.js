export const licenseRanks = [
  { id: 'rookie', name: 'Meter Rookie', shifts: 0, earningsCents: 0, deliveries: 0,
    flavor: 'Fresh keys. Zero crumbs in the back seat.', rankUp: 'Your meter is live!' },
  { id: 'curb', name: 'Curb Scout', shifts: 1, earningsCents: 5000, deliveries: 1,
    flavor: 'You can spot a waving hand two blocks out.', rankUp: 'First fare in the bank!' },
  { id: 'block', name: 'Block Hopper', shifts: 2, earningsCents: 40000, deliveries: 4,
    flavor: 'You know which lights take forever.', rankUp: 'The regulars know your horn!' },
  { id: 'shortcut', name: 'Shortcut Ace', shifts: 4, earningsCents: 120000, deliveries: 9,
    flavor: 'Even the alleys have shortcuts.', rankUp: 'Dispatch wants your map!' },
  { id: 'rush', name: 'Rush Hour Hero', shifts: 7, earningsCents: 250000, deliveries: 17,
    flavor: 'Late riders ask for you by name.', rankUp: 'You just made rush hour blink!' },
  { id: 'legend', name: 'Dispatch Legend', shifts: 12, earningsCents: 500000, deliveries: 30,
    flavor: 'New drivers trade stories about your routes.', rankUp: 'Your keys get the gold hook!' }
]

export const cabColors = [
  { id: 'yellow', name: 'Meter Yellow', color: '#ffcc19', rankId: 'rookie' },
  { id: 'aqua', name: 'Pier Splash', color: '#25e5ff', rankId: 'curb' },
  { id: 'coral', name: 'Canyon Pop', color: '#ff7558', rankId: 'block' },
  { id: 'lime', name: 'Cactus Fizz', color: '#93f53a', rankId: 'shortcut' },
  { id: 'pink', name: 'Sunset Punch', color: '#ff79cf', rankId: 'rush' },
  { id: 'violet', name: 'After Hours', color: '#ab83ff', rankId: 'legend' }
]

export const resultsCopy = {
  nearMiss: 'Almost there! {rank} is just around the corner.',
  nextRank: 'Next stop: {rank}!',
  maxRank: 'Top license! Can you beat your best shift?'
}
