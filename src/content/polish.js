function music(style) {
  return { loop: true, prompt: `Original instrumental arcade driving loop, ${style}. 64 bars, immediate downbeat, leave room for dialogue, seamless turnaround, no vocals or fade.` }
}

function sound(seconds, prompt, loop = false) {
  return { seconds, loop, prompt: `${seconds}s ${loop ? 'seamless loop' : 'isolated one-shot'}, ${prompt}. No speech or music.` }
}

export const titleTheme = music('124 BPM bright brass calls, rubbery bass and handclaps')
export const stingers = {
  pickup: sound(0.5, 'taxi door latch followed by a crisp meter click'),
  delivery: sound(0.9, 'two bright brass bell taps with a soft coin tumble'),
  tip: sound(0.3, 'single silver coin spinning to a stop'),
  timeout: sound(0.7, 'muted descending squeeze horn sigh')
}
export const drivingSounds = {
  engine: sound(6, 'warm compact cab four-cylinder at steady 2200 rpm, dry close mic, no wind', true),
  drift: sound(3, 'sustained rubber scrub on asphalt with airy tire squeal, no engine', true)
}

function district(style, bed, carsPerRoadKm, palette, bodyStyles, greetings) {
  return {
    audio: { titleTheme, music: music(style), ambience: sound(20, bed, true), stingers, drivingSounds },
    traffic: { carsPerRoadKm, palette, bodyStyles },
    greetings
  }
}

export const districts = {
  kiteBay: district('112 BPM coastal funk, muted guitar chops and popping bass',
    'gentle surf, distant gulls and rigging tapping masts', 3,
    ['#148c91','#ef795e','#fff2ce','#345a92'], ['hatchback','wagon'],
    ['Beat the tide!', 'Catch that breeze!', 'Window down, please.', 'Race the waves!', 'Long way up the coast!']),
  florence: district('108 BPM desert western, twang guitar, galloping brushes and upright bass',
    'dry breeze in scrub, faint cicadas and distant gravel crunch', 2,
    ['#bc663e','#e4c792','#70876a','#faf3df'], ['pickup','wagon'],
    ['Shade, quick!', 'Dust off those wheels!', 'Air on, please.', 'Chase that sunset!', 'Open road ahead!']),
  lasVegas: district('118 BPM neon lounge, smoky vibraphone, syncopated keys and synth bass',
    'distant boulevard wash, glass clinks and soft fountain spray', 3.5,
    ['#8f386e','#262039','#c8c9dc','#18558d'], ['sedan','coupe'],
    ['Lights up!', 'Showtime, driver!', 'Follow the glow!', 'Make it sparkle!', 'All the way down the strip!']),
  tokyo: district('120 BPM city pop, electric piano, clean octave guitar and silky sax fills',
    'light rain on awnings, distant elevated train and wet tire hiss', 4,
    ['#dce6f4','#294261','#933853','#528486'], ['compact','van'],
    ['Dodge the rain!', 'Beat the train!', 'Through the lights, please.', 'Splash through town!', 'Across town before dawn!']),
  sanFrancisco: district('122 BPM surf rock and hill-town soul, tremolo guitar, tambourine and brass stabs',
    'distant foghorn, cable humming in its slot, gulls and a far-off streetcar bell', 2.5,
    ['#c9533a','#2f6f73','#f0dfb8','#4d5f8a'], ['compact','hatchback'],
    ['Over the hill!', 'Ring that bell!', 'Mind the gradient.', 'Get some air!', 'Right across the bay side!'])
}

const archetypes = {
  red: ['hurried', 'beckon', 'Quick and bright', 'Keep the change!'],
  orange: ['performer', 'overhead', 'Warm and theatrical', 'Take a bow and a tip!'],
  yellow: ['observer', 'small', 'Dry and precise', 'That earned a little extra.'],
  'light-green': ['daredevil', 'double', 'Breathless and playful', 'Bonus for style!'],
  green: ['regular', 'slow', 'Low and relaxed', 'Something extra for the miles.']
}

export function performance(mapId, tier, lines) {
  const district = districts[mapId]
  if (!district || !Object.hasOwn(archetypes, tier)) return {}
  const [persona, wave, direction, tipThanks] = archetypes[tier]
  const pickup = district.greetings[Object.keys(archetypes).indexOf(tier)]
  return {
    persona, wave, direction,
    voice: { pickup, delivery: lines.delivery, scared: lines.collision, thrilled: lines.stunt, tipThanks }
  }
}
