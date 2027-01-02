// Selection order. Ratings are display pips, with nine to spend per driver.
export const driverStatBounds = { min: 1, max: 5, total: 9 }

/** The six-stripe pride flag, top to bottom, a touch brighter than cloth so it stays clean in shade. */
const PRIDE = ['#F01818', '#FF8A0F', '#FFE600', '#0AA13C', '#1560FF', '#8A1FB0']

export const drivers = [
  {
    id: 'pippa', name: 'Pippa Skeg', model: 'Pippa', homeMap: 'kiteBay', persona: 'daredevil',
    personality: 'Always takes the splash seat',
    bio: 'Pippa tested diving boards under the Foamcrest Wheel. She still scores every landing out of ten, even with a trunk full of groceries.',
    direction: 'Bright young alto with a springy bounce. Call the yell like a dive score and grin through the finish.',
    voice: {
      pickup: ['You’re in the splash seat!', 'Feet first, here we go!'],
      nearMiss: ['Half a point off!', 'Mind the spray!'],
      shiftEnd: ['Pool’s closed. Towels on the left.', 'Last dive of the day. How’d I do?']
    },
    cab: { model: 'Yellow', livery: 'Curl the door wave under the handles and wrap checks around the tail.',
      bodyStyle: 'sedan', primary: '#FFCA24', secondary: '#103650', accent: '#54EBDE',
      roofSign: 'SPLASH', decals: ['wave', 'checks'] },
    stats: { speed: 3, acceleration: 3, handling: 3 }
  },
  {
    id: 'bram', name: 'Bram Bellfin', model: 'Bram', homeMap: 'kiteBay', persona: 'regular',
    personality: 'Patient until the ferry horn blows',
    bio: 'Bram spent years untangling nets at Ribbonfish Wharf. Now he untangles traffic and keeps a folding stool handy for the gull who rides shotgun.',
    direction: 'Weathered bass with long vowels. Give the yell one foghorn blast, then settle into a dockside murmur.',
    voice: {
      pickup: ['Hop aboard. Gull’s got the front.', 'Cast off when you’re ready.'],
      nearMiss: ['Reel it in!', 'Whoa, mind the stern!'],
      shiftEnd: ['Tied up snug for the night.', 'That’s my horn. Ferry home.']
    },
    cab: { model: 'Cruiser', livery: 'Run a waterline stripe low on both doors and crest the wave over the rear arch.',
      bodyStyle: 'wagon', primary: '#137D87', secondary: '#FFF1CD', accent: '#FF6944',
      roofSign: 'AHOY', decals: ['stripe', 'wave'] },
    stats: { speed: 2, acceleration: 2, handling: 5 }
  },
  {
    id: 'tansy', name: 'Tansy Rattle', model: 'Tansy', homeMap: 'florence', persona: 'hurried',
    personality: 'Three errands ahead of everyone',
    bio: 'Tansy ran the breakfast rush at Route 79 Griddle. She calls out turns like short orders and can park before the toast pops.',
    direction: 'Husky mezzo with a brisk diner cadence. Bark warnings across the counter and soften on closing time.',
    voice: {
      pickup: ['One express ride, coming up!', 'Slide in, sugar. I’ve got your order.'],
      nearMiss: ['Hot behind!', 'Save the eggs!'],
      shiftEnd: ['Griddle’s off. Who wants pie?', 'Last order out. My turn to eat.']
    },
    cab: { model: '4x4', livery: 'Sweep flames back from the door hinges and tile the tailgate with diner checks.',
      bodyStyle: 'pickup', primary: '#D64621', secondary: '#FFE7AD', accent: '#462237',
      roofSign: 'HOT', decals: ['flame', 'checks'] },
    stats: { speed: 3, acceleration: 5, handling: 1 }
  },
  {
    id: 'orris', name: 'Orris Tick', model: 'Orris', homeMap: 'florence', persona: 'observer',
    personality: 'A stickler for good timing',
    bio: 'Orris winds the Clock Tower in Florence. Every noon he tries to cross town in twelve chimes, with a little bow for the last one.',
    direction: 'Light tenor with measured beats and precise consonants. Jump up a register in alarm and end with a formal little bow.',
    voice: {
      pickup: ['Right on the tick. Shall we?', 'Time me from the click of your belt.'],
      nearMiss: ['Half a tick!', 'That close to noon!'],
      shiftEnd: ['Tools away. The clock can take it from here.', 'And on the final chime, I bow.']
    },
    cab: { model: 'Kei', livery: 'Center a sun on each door and run a fine stripe across the rear like a clock hand.',
      bodyStyle: 'compact', primary: '#582E73', secondary: '#ED995B', accent: '#FFF4CE',
      roofSign: 'TICK', decals: ['sun', 'stripe'] },
    stats: { speed: 2, acceleration: 4, handling: 3 }
  },
  {
    id: 'velva', name: 'Velva Vanish', model: 'Velva', homeMap: 'lasVegas', persona: 'performer',
    personality: 'Lives for a good gasp',
    bio: 'Velva built the false floors at Trapdoor Theater. Her favorite trick is making the Strip disappear in a single left turn.',
    direction: 'Velvety contralto. Draw the rider in close, pop the yell like a stage reveal and let the last word linger.',
    voice: {
      pickup: ['Pick a street. Any street.', 'Keep your eyes on the meter.'],
      nearMiss: ['Presto!', 'Missed by a sequin!'],
      shiftEnd: ['For my final trick, I vanish.', 'House lights up. Goodnight, darlings.']
    },
    cab: { model: 'Convertible', livery: 'Scatter stars up the doors and taper the rear stripe to a wand tip below the open roof.',
      bodyStyle: 'coupe', primary: '#291B54', secondary: '#FF55AA', accent: '#63F6ED',
      roofSign: 'POOF', decals: ['stars', 'stripe'] },
    stats: { speed: 5, acceleration: 1, handling: 3 }
  },
  {
    id: 'kip', name: 'Kip Clatter', model: 'Kip', homeMap: 'lasVegas', persona: 'daredevil',
    personality: 'Turns every dare into a double',
    bio: 'Kip jumped a stack of wedding cakes outside Vow Wow Chapel. The bakers booked him for Saturday and the newlyweds still send postcards.',
    direction: 'Raspy young baritone with a laugh in the throat. Whoop on the miss and sound happily winded at wrap.',
    voice: {
      pickup: ['You’re just in time for the stunt!', 'Buckle up. Cake’s in the back.'],
      nearMiss: ['Nearly kissed it!', 'Woo, still frosted!'],
      shiftEnd: ['Show’s over. Let’s split that cake.', 'That’s a wrap. Same dare tomorrow?']
    },
    cab: { model: 'Van', livery: 'Link two hearts across each sliding door and lick flames up the rear corners.',
      bodyStyle: 'van', primary: '#ED4774', secondary: '#291634', accent: '#FFE467',
      roofSign: 'VOW', decals: ['hearts', 'flame'] },
    stats: { speed: 4, acceleration: 3, handling: 2 }
  },
  {
    id: 'nori', name: 'Nori Pip', model: 'Nori', homeMap: 'tokyo', persona: 'performer',
    personality: 'Narrates even the warmup lap',
    bio: 'Nori calls arcade finals near Akihabara Gate. On rainy nights she gives each wiper its own name and lets the back seat pick a winner.',
    direction: 'Clear high alto. Build speed like a finals commentator, punch the yell hard and drop to a friendly booth voice at close.',
    voice: {
      pickup: ['Back seat joins the bracket!', 'And we have a challenger!'],
      nearMiss: ['One pixel clear!', 'Hitbox says safe!'],
      shiftEnd: ['That’s the buzzer. Nori signing off.', 'Final lap logged. Thanks for playing!']
    },
    cab: { model: 'Hatch', livery: 'Slash a bolt diagonally across the doors and finish with a check band below the hatch glass.',
      bodyStyle: 'hatchback', primary: '#A4ED35', secondary: '#243260', accent: '#FF6099',
      roofSign: '1UP', decals: ['bolt', 'checks'] },
    stats: { speed: 1, acceleration: 4, handling: 4 }
  },
  {
    id: 'suzu', name: 'Suzu Fold', model: 'Suzu', homeMap: 'tokyo', persona: 'observer',
    personality: 'Quietly competitive',
    bio: 'Suzu folds old meter slips into cranes outside the Ginza Clockhouse. Each one rides on the dash until a passenger spots a faster route.',
    direction: 'Soft low mezzo with even breath. Snap out a short sharp warning and let a private smile color the sign-off.',
    voice: {
      pickup: ['Know a shortcut? Impress me.', 'One receipt, one crane. Let’s go.'],
      nearMiss: ['Paper thin!', 'Watch the wings!'],
      shiftEnd: ['Meter’s off. One last fold.', 'Another crane for the dash. Goodnight.']
    },
    cab: { model: 'EV', livery: 'Fold angular wings along the door creases and trail three stars across the trunk.',
      bodyStyle: 'sedan', primary: '#E1EEFF', secondary: '#234A96', accent: '#E44138',
      roofSign: 'FOLD', decals: ['wings', 'stars'] },
    stats: { speed: 4, acceleration: 2, handling: 3 }
  },
  {
    id: 'taylor', name: 'Taylor', model: 'Taylor', homeMap: 'florence', persona: 'performer',
    personality: 'Planned the scenic route weeks ago',
    bio: 'Taylor left Florence for Japan and came home with a Godzilla selfie and a fiancé who still laughs at his detours. Marshall gets shotgun for life.',
    direction: 'Warm, bright baritone with a grin in every word. Gush over the passenger, gasp like a game-show contestant and sign off like the end of a great date.',
    voice: {
      pickup: ['Welcome to the Pride Ride! Glitter’s free.', 'Hop in! My fiancé says I talk too much.'],
      nearMiss: ['Not the disco ball!', 'We have a wedding to get to!'],
      shiftEnd: ['That’s a wrap. Marshall, start the ramen!', 'Home to Florence. Home to him.']
    },
    cab: { name: 'Pride Ride', model: 'Convertible', livery: 'Run the six-stripe pride flag along both flanks and over the bonnet and boot on pearl white. Scatter confetti round it, hang hearts on the doors and a disco ball over the sign.',
      bodyStyle: 'coupe', primary: '#FFF6FB', secondary: '#FF4FA3', accent: '#FFFFFF',
      roofSign: 'PRIDE', decals: ['hearts', 'stars'], stripes: PRIDE },
    stats: { speed: 3, acceleration: 2, handling: 4 }
  },
  {
    id: 'marshall', name: 'Marshall', model: 'Marshall', homeMap: 'florence', persona: 'observer',
    personality: 'Says little, parks perfectly',
    bio: 'Marshall packed one good haori for Osaka and wore it all over Japan. Back in Florence he works the late shift unseen. Only his fiancé Taylor ever spots the box.',
    direction: 'Low, dry and unhurried, with one eyebrow raised. Deadpan the pickup, allow one startled yelp and let real fondness slip out at the end.',
    voice: {
      pickup: ['Get in. Nobody saw you.', 'You get the quiet fiancé tonight.'],
      nearMiss: ['Mind the box!', 'Taylor can’t hear about that!'],
      shiftEnd: ['Lights down. Back in the box.', 'Done. My favorite passenger’s waiting up.']
    },
    cab: { name: 'Tactical Taxi', tagline: 'TACTICAL TAXI ACTION', model: '4x4', livery: 'Break up the olive paint with large black, dark green and drab patches. Strap a cardboard box to the roof rack with a red alert mark over it, and letter the tail in radio-screen green.',
      bodyStyle: 'wagon', primary: '#59633A', secondary: '#15181A', accent: '#4DF5A3',
      roofSign: '!', decals: ['stars', 'stripe'], camo: ['#2A3823', '#857D55', '#121517'] },
    stats: { speed: 4, acceleration: 2, handling: 3 }
  }
]
