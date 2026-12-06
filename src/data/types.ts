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
] as const

/** Kategorie pro stromy a keře, inspirované členěním treesforthee.com. */
export const WOODY_CATEGORY_GROUPS = [
  {
    name: 'Skupina',
    items: [
      'Okrasné', 'Ovocné', 'Jehličnaté',
      'Domácí druh', 'Český kultivar', 'Pro včely', 'Nealergenní',
      'Dekorativní plody', 'Jedlé plody', 'Dekorativní borka', 'Podzimní zbarvení',
    ],
  },
  {
    name: 'Použití',
    items: ['Úzké ulice a malé prostory', 'Stromořadí a aleje', 'Parky a velké zahrady', 'Krajina', 'Živé ploty', 'Solitéry'],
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

export const isWoodyType = (t: PlantType) => t === 'strom' || t === 'ker' || t === 'popinava'
export const categoriesFor = (t: PlantType): readonly Category[] => (isWoodyType(t) ? WOODY_CATEGORIES : CATEGORIES)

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
  cerstva: 'čerstvá',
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
  habitatCodes?: string // Lebensbereiche, např. "Fr1–2, B1"

  uses?: string
  pests?: string
  beeFriendly?: boolean
  toxic?: boolean
  invasive?: boolean
  notes?: string
  tags?: string[]

  tree?: TreeTraits

  photos: Photo[]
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
