// Selection order. Ratings are display pips, with nine to spend per driver.
export const driverStatBounds = { min: 1, max: 5, total: 9 }

export const drivers = [
  {
    id: 'pippa', name: 'Pippa Skeg', homeMap: 'kiteBay', persona: 'daredevil',
    personality: 'Always takes the splash seat',
    bio: 'Pippa tested diving boards at Foamcrest Pool. She still scores every landing out of ten, even with a trunk full of groceries.',
    cab: { bodyStyle: 'sedan', primary: '#FFCA24', secondary: '#103650', accent: '#54EBDE',
      roofSign: 'SPLASH', decals: ['wave', 'checks'] },
    stats: { speed: 3, acceleration: 3, handling: 3 }
  },
  {
    id: 'bram', name: 'Bram Bellfin', homeMap: 'kiteBay', persona: 'regular',
    personality: 'Patient until the ferry horn blows',
    bio: 'Bram spent years untangling nets at Ribbonfish Wharf. Now he untangles traffic and keeps a folding stool handy for the gull who rides shotgun.',
    cab: { bodyStyle: 'wagon', primary: '#137D87', secondary: '#FFF1CD', accent: '#FF6944',
      roofSign: 'AHOY', decals: ['stripe', 'wave'] },
    stats: { speed: 2, acceleration: 2, handling: 5 }
  },
  {
    id: 'tansy', name: 'Tansy Rattle', homeMap: 'florence', persona: 'hurried',
    personality: 'Three errands ahead of everyone',
    bio: 'Tansy ran the breakfast rush at Route 79 Griddle. She calls out turns like short orders and can park before the toast pops.',
    cab: { bodyStyle: 'pickup', primary: '#D64621', secondary: '#FFE7AD', accent: '#462237',
      roofSign: 'HOT', decals: ['flame', 'checks'] },
    stats: { speed: 3, acceleration: 5, handling: 1 }
  },
  {
    id: 'orris', name: 'Orris Tick', homeMap: 'florence', persona: 'observer',
    personality: 'A stickler for good timing',
    bio: 'Orris winds the Clock Tower in Florence. Every noon he tries to cross town in twelve chimes, with a little bow for the last one.',
    cab: { bodyStyle: 'compact', primary: '#582E73', secondary: '#ED995B', accent: '#FFF4CE',
      roofSign: 'TICK', decals: ['sun', 'stripe'] },
    stats: { speed: 2, acceleration: 4, handling: 3 }
  },
  {
    id: 'velva', name: 'Velva Vanish', homeMap: 'lasVegas', persona: 'performer',
    personality: 'Lives for a good gasp',
    bio: 'Velva built the false floors at Trapdoor Theater. Her favorite trick is making the Strip disappear in a single left turn.',
    cab: { bodyStyle: 'coupe', primary: '#291B54', secondary: '#FF55AA', accent: '#63F6ED',
      roofSign: 'POOF', decals: ['stars', 'stripe'] },
    stats: { speed: 5, acceleration: 1, handling: 3 }
  },
  {
    id: 'kip', name: 'Kip Clatter', homeMap: 'lasVegas', persona: 'daredevil',
    personality: 'Turns every dare into a double',
    bio: 'Kip jumped a stack of wedding cakes outside Vow Wow Chapel. The bakers booked him for Saturday and the newlyweds still send postcards.',
    cab: { bodyStyle: 'van', primary: '#ED4774', secondary: '#291634', accent: '#FFE467',
      roofSign: 'VOW', decals: ['hearts', 'flame'] },
    stats: { speed: 4, acceleration: 3, handling: 2 }
  },
  {
    id: 'nori', name: 'Nori Pip', homeMap: 'tokyo', persona: 'performer',
    personality: 'Narrates even the warmup lap',
    bio: 'Nori calls arcade finals near Akihabara Gate. On rainy nights she gives each wiper its own name and lets the back seat pick a winner.',
    cab: { bodyStyle: 'hatchback', primary: '#A4ED35', secondary: '#243260', accent: '#FF6099',
      roofSign: '1UP', decals: ['bolt', 'checks'] },
    stats: { speed: 1, acceleration: 4, handling: 4 }
  },
  {
    id: 'suzu', name: 'Suzu Fold', homeMap: 'tokyo', persona: 'observer',
    personality: 'Quietly competitive',
    bio: 'Suzu folds old meter slips into cranes on Ginza Promenade. Each one rides on the dash until a passenger spots a faster route.',
    cab: { bodyStyle: 'sedan', primary: '#E1EEFF', secondary: '#234A96', accent: '#E44138',
      roofSign: 'FOLD', decals: ['wings', 'stars'] },
    stats: { speed: 4, acceleration: 2, handling: 3 }
  }
]
