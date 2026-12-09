// Datový model podle návrhu. Všechny záznamy mají id (UUID) a updatedAt,
// aby šla doplnit synchronizace přes Supabase.

export type PlantType = 'trvalka' | 'strom' | 'ker' | 'popinava' | 'jina'

export const PLANT_TYPE_LABELS: Record<PlantType, string> = {
  trvalka: 'trvalka',
  strom: 'strom',
  ker: 'keř',
  popinava: 'popínavka',
  jina: 'jiná',
}

/** Podkategorie ve formě štítků, rostlina jich může mít víc. */
export const CATEGORIES = [
  'Okrasné trávy',
  'Kapradiny',
  'Cibuloviny',
  'Letničky a dvouletky',
  'Hajničky',
  'Půdopokryvné rostliny',
  'Skalničky',
  'Mokřadní rostliny',
  'Suchomilné rostliny',
  'Ruderální rostliny',
  'Dešťové záhony',
  'Pro opylovače',
  'Stálezelené',
  'Bylinky',
  'Remontující',
  'Dlouhodobě kvetoucí',
  'Stínomilné',
  'Suchý stín',
  'Do spár a místo trávníku',
  'Přírodě blízké výsadby',
  'Zelené střechy',
  'Tolerantní k zasolení',
  'Snáší zaplavení',
  'Proti erozi',
  'Kyselé půdy',
  'Vápenité půdy',
  'Těžké jílovité půdy',
] as const

/** Kategorie pro stromy a keře, inspirované členěním treesforthee.com. */
export const WOODY_CATEGORY_GROUPS = [
  {
    name: 'Skupina',
    items: [
      'Okrasné', 'Ovocné', 'Jehličnaté',
      'Domácí druh', 'Český kultivar', 'Pro včely', 'Nealergenní',
      'Dekorativní plody', 'Jedlé plody', 'Dekorativní borka', 'Podzimní zbarvení',
      'Bambusy', 'Trnité', 'Jedovaté',
    ],
  },
  {
    name: 'Použití',
    items: [
      'Úzké ulice a malé prostory', 'Stromořadí a aleje', 'Parky a velké zahrady', 'Krajina', 'Živé ploty', 'Solitéry',
      'Půdopokryvné rostliny', 'Do nádob a na střechy', 'Skalky a vřesoviště', 'Podrost',
      'Pergoly a treláže', 'Ploty', 'Fasády a zdi',
    ],
  },
  {
    name: 'Odolnost',
    items: [
      'Snáší sucho', 'Zpevněné plochy', 'Městské prostředí', 'Tolerantní k zasolení', 'Odolné vůči větru', 'Klimastrom',
      'Zamokřené půdy', 'Těžké jílovité půdy', 'Snáší zaplavení', 'Vápenité půdy', 'Kyselé půdy',
    ],
  },
  {
    name: 'Koruna',
    items: ['Sloupovitá', 'Kulovitá', 'Převislá', 'Oválná', 'Kuželovitá', 'Rozložitá', 'Deštníkovitá', 'Nepravidelná', 'Pyramidální'],
  },
] as const
export const WOODY_CATEGORIES = WOODY_CATEGORY_GROUPS.flatMap((g) => g.items)

/** Kategorie dřevin, které dávají smysl jen u některých typů (ostatní platí pro všechny dřeviny). */
const CROWN = ['strom', 'ker'] as const
const WOODY_CATEGORY_TYPES: Record<string, readonly PlantType[]> = {
  Klimastrom: ['strom'],
  'Stromořadí a aleje': ['strom'],
  'Úzké ulice a malé prostory': CROWN,
  'Živé ploty': CROWN,
  'Solitéry': CROWN,
  'Dekorativní borka': CROWN,
  Bambusy: ['ker'],
  'Skalky a vřesoviště': ['ker'],
  Podrost: ['ker'],
  'Půdopokryvné rostliny': ['ker', 'popinava'],
  'Do nádob a na střechy': ['ker', 'popinava'],
  'Pergoly a treláže': ['popinava'],
  Ploty: ['popinava'],
  'Fasády a zdi': ['popinava'],
  Sloupovitá: CROWN, Kulovitá: CROWN, Převislá: CROWN, Oválná: CROWN, Kuželovitá: CROWN,
  Rozložitá: CROWN, Deštníkovitá: CROWN, Nepravidelná: CROWN, Pyramidální: CROWN,
}
/** Skupiny kategorií dřevin pro daný typ; bez typu (filtr přes všechny dřeviny) všechny. */
export function woodyGroupsFor(t?: PlantType) {
  return WOODY_CATEGORY_GROUPS.map((g) => ({
    name: g.name === 'Koruna' && t === 'ker' ? 'Tvar' : g.name,
    items: (g.items as readonly Category[]).filter((c) => !t || !WOODY_CATEGORY_TYPES[c] || WOODY_CATEGORY_TYPES[c].includes(t)),
  })).filter((g) => g.items.length)
}

export type Category = (typeof CATEGORIES)[number] | (typeof WOODY_CATEGORY_GROUPS)[number]['items'][number]

/** Hodnoty a štítky se zobrazují malými písmeny (velké jen u popisků polí). */
export const lc = (s: string) => s.toLocaleLowerCase('cs')

/** Barva štítku kategorie (1–4), stálá pro každou kategorii. */
export function categoryTone(c: string): string {
  if (c === 'Klimastrom') return 'toneKlima'
  const all: readonly string[] = [...CATEGORIES, ...WOODY_CATEGORIES]
  const i = all.indexOf(c)
  return `tone${((i < 0 ? c.length : i) % 4) + 1}`
}

/** Kategorie, které se při hledání a ve výběrech berou jako jedna (názvy zůstávají oddělené). */
export const CATEGORY_ALIASES: Record<string, string[]> = {
  'Pro opylovače': ['Pro včely'],
  'Pro včely': ['Pro opylovače'],
  'Suchomilné rostliny': ['Snáší sucho'],
  'Snáší sucho': ['Suchomilné rostliny'],
}
export const hasCategory = (p: { categories?: readonly string[] }, c: string) =>
  !!p.categories?.some((x) => x === c || CATEGORY_ALIASES[c]?.includes(x))

export const isWoodyType = (t: PlantType) => t === 'strom' || t === 'ker' || t === 'popinava'
export const categoriesFor = (t: PlantType): readonly Category[] =>
  isWoodyType(t) ? woodyGroupsFor(t).flatMap((g) => g.items) : CATEGORIES

/** Převod starších typů (tráva, kapradina, cibulovina) na typ + kategorii. */
export function normalizePlant(p: Plant): Plant {
  const legacy: Record<string, Category> = {
    trava: 'Okrasné trávy',
    kapradina: 'Kapradiny',
    cibulovina: 'Cibuloviny',
  }
  const cat = legacy[p.type as string]
  const categories = p.categories ?? []
  if (!cat) return p.categories ? p : { ...p, categories }
  return {
    ...p,
    type: 'trvalka',
    categories: categories.includes(cat) ? categories : [...categories, cat],
  }
}

export type Light = 'slunce' | 'polostin' | 'stin' | 'snasi_slunce'
export const LIGHT_LABELS: Record<Light, string> = {
  slunce: 'slunce',
  polostin: 'polostín',
  stin: 'stín',
  snasi_slunce: 'snáší i slunce',
}
/** Světlo záhonu (bez „snáší i slunce“, to je jen vlastnost rostliny). */
export const BED_LIGHTS: Light[] = ['slunce', 'polostin', 'stin']

export type Moisture = 'sucha' | 'cerstva' | 'vlhka' | 'mokra'
export const MOISTURE_LABELS: Record<Moisture, string> = {
  sucha: 'suchá',
  cerstva: 'svěží',
  vlhka: 'vlhká',
  mokra: 'mokrá',
}

export type BedRole = 'strukturni' | 'doprovodna' | 'vyplnova' | 'pudokryvna'
export const ROLE_LABELS: Record<BedRole, string> = {
  strukturni: 'strukturní',
  doprovodna: 'doprovodná',
  vyplnova: 'výplňová',
  pudokryvna: 'půdokryvná',
}

export const FLOWER_COLORS = [
  'bílá',
  'krémová',
  'žlutá',
  'oranžová',
  'červená',
  'růžová',
  'fialová',
  'modrá',
  'zelená',
  'hnědá',
  'vícebarevná',
] as const
export type FlowerColor = (typeof FLOWER_COLORS)[number]

export const COLOR_SWATCH: Record<FlowerColor, string> = {
  bílá: '#ffffff',
  krémová: '#f6ecc9',
  žlutá: '#f2c94c',
  oranžová: '#f2994a',
  červená: '#d64545',
  růžová: '#ee8fb6',
  fialová: '#8e5cc4',
  modrá: '#4a7fd6',
  zelená: '#7fae5b',
  hnědá: '#8a5a3b',
  vícebarevná: 'conic-gradient(#d64545,#f2c94c,#4a7fd6,#d64545)',
}

export const MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

/** Hodnocení vhodnosti (stromy, keře). */
export type Suitability = 'ano' | 'podminene' | 'ne'
export const SUITABILITY_LABELS: Record<Suitability, string> = {
  ano: 'vhodný',
  podminene: 'podmíněně',
  ne: 'nevhodný',
}

export interface Photo {
  id: string
  url: string
  /** Stránka originálu (Commons, iNaturalist…) */
  sourceUrl?: string
  author?: string
  license?: string
  source?: string
  season?: string
  kind?: 'kvet' | 'rostlina' | 'list' | 'zima' | 'jine'
  /** Vlastní fotka uložená v zařízení */
  blob?: Blob
  /** Cesta k vlastní fotce v úložišti Supabase */
  storagePath?: string
  /** Automaticky doplněná fotka: shoda na úrovni kultivaru, druhu nebo jen rodu */
  match?: 'kultivar' | 'druh' | 'rod'
  auto?: boolean
  /** Co je na fotce (název taxonu / souboru) */
  taxon?: string
  /** Uživatel fotku zkontroloval a ponechal */
  checked?: boolean
}

export interface SourceRef {
  title: string
  url?: string
  date?: string
}

/** Zálivka / nárok na vodu u dřevin (jako „Wasser“ u Lorbergu). */
export type Water = 'malo' | 'stredne' | 'hodne'
export const WATER_LABELS: Record<Water, string> = { malo: 'málo', stredne: 'středně', hodne: 'hodně' }

/** Typy půdy u dřevin, členění podle katalogu Lorberg. */
export const SOIL_TYPES = [
  'normální',
  'písčitá',
  'hlinitá',
  'jílovitá',
  'štěrkovitá',
  'humózní',
  'vápnitá',
  'kyselá',
  'propustná',
  'zhutněná',
] as const
export type SoilType = (typeof SOIL_TYPES)[number]

/** Orientační délka života dřeviny. */
export type Lifespan = 'velmi_kratke' | 'kratke' | 'stredni' | 'dlouhe' | 'velmi_dlouhe'
export const LIFESPAN_LABELS: Record<Lifespan, string> = {
  velmi_kratke: 'velmi krátkověké (do 50 let)',
  kratke: 'krátkověké (50–100 let)',
  stredni: 'středněvěké (100–200 let)',
  dlouhe: 'dlouhověké (200–500 let)',
  velmi_dlouhe: 'velmi dlouhověké (nad 500 let)',
}

/** Řádky „vhodnost použití“, které dávají smysl pro daný typ dřeviny. */
export function suitabilityFor(t: PlantType): ('stromoradi' | 'ulice' | 'parky' | 'krajina' | 'zahrada')[] {
  if (t === 'strom') return ['stromoradi', 'ulice', 'parky', 'krajina', 'zahrada']
  if (t === 'ker') return ['parky', 'krajina', 'zahrada']
  return ['zahrada']
}

export type Climbing = 'ovijiva' | 'uponkova' | 'samopnouci' | 'opirava'
export const CLIMBING_LABELS: Record<Climbing, string> = {
  ovijiva: 'ovíjivá',
  uponkova: 'úponková',
  samopnouci: 'samopnoucí (příchytné kořeny, terčíky)',
  opirava: 'opíravá',
}

export interface TreeTraits {
  lifespan?: Lifespan
  heightM?: { min?: number; max?: number }
  /** Šířka koruny */
  widthM?: { min?: number; max?: number }
  /** Roční přírůstek */
  growthCm?: { min?: number; max?: number }
  water?: Water
  soils?: SoilType[]
  crownShape?: string
  growthRate?: 'pomaly' | 'stredni' | 'rychly'
  suitability?: {
    stromoradi?: Suitability
    ulice?: Suitability
    parky?: Suitability
    krajina?: Suitability
    zahrada?: Suitability
  }
  climate?: {
    sucho?: Suitability
    horko?: Suitability
    mestskeKlima?: Suitability
    klimastrom?: boolean
    zdrojHodnoceni?: string
  }
  roots?: string
  /** Keře: spon na živý plot (ks na běžný metr) */
  hedgePerM?: number
  /** Popínavky: způsob pnutí */
  climbing?: Climbing
  /** Popínavky: potřebuje oporu */
  needsSupport?: boolean
  fruitsMess?: boolean
  pollenAllergen?: boolean
  native?: boolean
}

export interface Plant {
  id: string
  updatedAt: number
  deleted?: boolean

  type: PlantType
  categories?: Category[]
  genus: string
  species?: string
  cultivar?: string
  czechName?: string
  synonyms?: string[]
  family?: string

  heightCm?: { min?: number; max?: number }
  widthCm?: number
  perM2?: number

  flowerColors: FlowerColor[]
  bloomMonths: number[] // 1–12
  reblooms?: boolean
  scent?: boolean
  leafColor?: string

  light: Light[]
  moisture: Moisture[]
  soil?: string
  ph?: string
  usdaZone?: number

  habit?: string
  evergreen?: boolean
  /** Označeno hvězdičkou jako oblíbené */
  favorite?: boolean
  winterInterest?: boolean

  roles: BedRole[]
  habitatCodes?: string // starší volný text, např. "Fr1–2, B1"
  /** Stanovištní okruhy (Lebensbereiche), kódy z HABITAT_GROUPS */
  habitats?: string[]

  uses?: string
  pests?: string
  beeFriendly?: boolean
  toxic?: boolean
  invasive?: boolean
  /** Dvoudomá: pro plody je potřeba samčí i samičí rostlina */
  dioecious?: boolean
  notes?: string
  tags?: string[]

  tree?: TreeTraits

  photos: Photo[]
  /** Kdy se naposledy zkoušelo automatické dohledání fotky */
  photoAutoAt?: number
  sources: SourceRef[]
}

export interface Bed {
  id: string
  updatedAt: number
  deleted?: boolean
  name: string
  /** Body mnohoúhelníku v metrech */
  shape: { x: number; y: number }[]
  light: Light
  moisture: Moisture
  /** Projekt, ze kterého se nabízí sortiment v plánovači */
  projectId?: string
  soil?: string
  orientation?: string
  notes?: string
}

export interface Planting {
  id: string
  updatedAt: number
  deleted?: boolean
  bedId: string
  plantId: string
  x: number
  y: number
  /** Poloměr skupiny v metrech */
  radius: number
  count: number
  /** Směs (divoká výsadba): obdélník w × h se středem x, y, druhy náhodně rozmístěné podle podílů */
  mix?: PlantMix
}

export interface PlantMix {
  w: number
  h: number
  /** Celková hustota ks/m² */
  density: number
  /** Semínko náhodného rozmístění (Zamíchat = nové číslo) */
  seed: number
  /** Podíl druhu = váha (např. 1–10), přepočítá se na procenta */
  members: { plantId: string; share: number }[]
}

/** Projekt: pojmenovaný sortiment rostlin, ze kterého vzniká záhon nebo moodboard. */
export interface Project {
  id: string
  updatedAt: number
  deleted?: boolean
  name: string
  plantIds: string[]
}

/** Výběr rostlin pro moodboard (export na A3). */
export interface Moodboard {
  id: string
  updatedAt: number
  deleted?: boolean
  name: string
  /** Podtitulek do hlavičky, např. zahrada nebo klient */
  subtitle?: string
  plantIds: string[]
}

/** Klimastrom má přednost, aby byl na dlaždici vždy vidět. */
export const sortCategories = (cs: readonly string[]) =>
  [...cs].sort((a, b) => Number(b === 'Klimastrom') - Number(a === 'Klimastrom'))

/** Velikostní kategorie stromu podle výšky a šířky koruny (bere se vyšší z obou). */
export function treeSize(p: Plant): string | undefined {
  if (p.type !== 'strom') return undefined
  const h = p.tree?.heightM?.max ?? p.tree?.heightM?.min
  const w = p.tree?.widthM?.max ?? p.tree?.widthM?.min
  const ranks: number[] = []
  if (h) ranks.push(h <= 8 ? 0 : h <= 16 ? 1 : 2)
  if (w) ranks.push(w <= 6 ? 0 : w <= 10 ? 1 : 2)
  if (!ranks.length) return undefined
  return ['malý strom', 'střední strom', 'velký strom'][Math.max(...ranks)]
}

export function plantName(p: Plant): string {
  const sci = [p.genus, p.species].filter(Boolean).join(' ')
  return p.cultivar ? `${sci} '${p.cultivar}'` : sci
}

/** Stanovištní okruhy (Lebensbereiche) podle Hansena a Stahla. */
export const HABITAT_GROUPS: { num: string; name: string; code: string; desc?: string; subs: { code: string; label: string; desc?: string }[] }[] = [
  {
    num: 'I.', name: 'dřeviny – les', code: 'G', desc: 'Gehölz',
    subs: [
      { code: 'G1', label: 'suchá půda' },
      { code: 'G2', label: 'svěží půda' },
      { code: 'G3', label: 'vlhká půda' },
    ],
  },
  {
    num: 'II.', name: 'porostový okraj dřevin – okraj lesa', code: 'GR', desc: 'Gehölzrand',
    subs: [
      { code: 'GR1', label: 'suchá půda', desc: 'okraj s orientací na jih a jihozápad' },
      { code: 'GR2', label: 'svěží půda', desc: 'okraj s orientací na východ a západ' },
      { code: 'GR3', label: 'vlhká půda', desc: 'okraj s orientací na sever a severovýchod' },
    ],
  },
  {
    num: 'III.', name: 'volné plochy', code: 'FR', desc: 'Freiflächen',
    subs: [
      { code: 'FR1', label: 'suchá půda', desc: 'nejčastěji na svazích s rychlým odtokem vody; teplé, plně osluněné stanoviště s propustnou, suchou půdou' },
      { code: 'FR2', label: 'svěží půda', desc: 'svahy s menším sklonem či roviny s propustnou půdou' },
      { code: 'FR3', label: 'vlhká půda', desc: 'roviny s vysokou hladinou spodní vody nebo na těžkých, jílovitých, špatně propustných půdách' },
      { code: 'SH', label: 'stepně vřesovištního charakteru' },
      { code: 'H', label: 'vřesovištního charakteru' },
    ],
  },
  {
    num: 'IV.', name: 'stanoviště se základy kamenů', code: 'ST',
    subs: [
      { code: 'FS', label: 'skalní step', desc: 'pro rostliny citlivé na vysokou a zejména dlouhotrvající vlhkost půdy' },
      { code: 'M', label: 'skalní kamenité rohože' },
      { code: 'M1', label: 'suchá půda' },
      { code: 'M2', label: 'svěží půda' },
      { code: 'M3', label: 'vlhká půda' },
      { code: 'SF', label: 'skalní štěrbiny' },
      { code: 'SF1', label: 'suchá půda', desc: 'jižně orientované stěny, velmi slunné a teplé' },
      { code: 'SF2', label: 'svěží půda', desc: 'kde po stěně stéká voda nebo lehce převládá stín; expozice východní, západní i severní podle okolních světelných a mikroklimatických podmínek' },
      { code: 'SF3', label: 'vlhká půda', desc: 'severní vlhké stěny, často bez přímého slunce, o několik stupňů chladnější než okolí' },
    ],
  },
  { num: 'V.', name: 'alpinum', code: 'A', desc: 'Alpinum', subs: [] },
  {
    num: 'VI.', name: 'záhon', code: 'B', desc: 'Beet',
    subs: [
      { code: 'B1', label: 'suchá půda' },
      { code: 'B2', label: 'svěží půda' },
      { code: 'B3', label: 'vlhká půda' },
    ],
  },
  {
    num: 'VII.', name: 'okraj vody', code: 'WR', desc: 'Wasserrand',
    subs: [
      { code: 'WR1', label: 'bažinná zóna', desc: 'vnější okraj vodních ploch, půda velmi vlhká, ale občas může vysychat' },
      { code: 'WR2', label: 'zóna rákosí', desc: 'trvale zamokřená půda nebo mělká voda' },
    ],
  },
  {
    num: 'VIII.', name: 'voda', code: 'W', desc: 'Wasser',
    subs: [
      { code: 'W1', label: 'kořenící v půdě, nad hladinu', desc: 'rostliny kořenící v půdě, vyrůstající nad hladinu' },
      { code: 'W2', label: 'volně plovoucí', desc: 'rostliny volně plovoucí na hladině, nekořenící v půdě' },
      { code: 'W3', label: 'submerzní, pod hladinou', desc: 'rostliny submerzní, rostoucí pod hladinou' },
    ],
  },
]

export const HABITAT_CODES: string[] = HABITAT_GROUPS.flatMap((g) => [g.code, ...g.subs.map((s) => s.code)])

/** Převede starý volný text (např. "Fr1–2, B1, G2") na kódy stanovištních okruhů. */
export function parseHabitatCodes(text?: string): string[] {
  if (!text) return []
  const out = new Set<string>()
  for (const raw of text.toUpperCase().split(/[,;/\s]+/)) {
    const m = raw.match(/^([A-Z]+)(\d)?(?:[–-](\d))?$/)
    if (!m) continue
    const [, base, a, b] = m
    const nums = a ? (b ? Array.from({ length: Number(b) - Number(a) + 1 }, (_, i) => String(Number(a) + i)) : [a]) : ['']
    for (const n of nums) {
      const code = base + n
      if (HABITAT_CODES.includes(code)) out.add(code)
      else if (HABITAT_CODES.includes(base)) out.add(base)
    }
  }
  return HABITAT_CODES.filter((c) => out.has(c))
}

export const habitatsOf = (p: { habitats?: string[]; habitatCodes?: string }) => p.habitats ?? parseHabitatCodes(p.habitatCodes)

/** Kódy stanovištních okruhů pro zobrazení, např. "FR1, B1". */
export const habitatText = (p: { habitats?: string[]; habitatCodes?: string }) => {
  const c = habitatsOf(p)
  return c.length ? c.join(', ') : p.habitatCodes
}
