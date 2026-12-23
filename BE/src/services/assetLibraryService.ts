export interface EducationalAsset {
  id: string
  title: string
  subject: string
  topic: string
  concept: string
  grade: string
  language: string
  type: 'svg' | 'png' | 'lottie' | 'photo'
  urlOrKey: string
  source: string
  license: string
  academicReviewStatus: 'Approved' | 'Pending'
  version: string
}

const ASSET_REGISTRY: EducationalAsset[] = [
  {
    id: 'ast-sci-earth-rot',
    title: "Earth's 23.5° Axial Tilt & Day/Night",
    subject: 'Science',
    topic: "Earth's Axis and Rotation",
    concept: 'rotation',
    grade: 'Grade 5',
    language: 'EN',
    type: 'svg',
    urlOrKey: 'scene:earth-rotation',
    source: 'SIOS Curriculum Studio',
    license: 'CC-BY-4.0',
    academicReviewStatus: 'Approved',
    version: '1.0.0',
  },
  {
    id: 'ast-sci-water-cycle',
    title: 'Hydrological Water Cycle Stages',
    subject: 'Science',
    topic: 'Water Cycle',
    concept: 'evaporation-condensation',
    grade: 'Grade 5',
    language: 'EN',
    type: 'svg',
    urlOrKey: 'scene:water-cycle',
    source: 'SIOS Curriculum Studio',
    license: 'CC-BY-4.0',
    academicReviewStatus: 'Approved',
    version: '1.0.0',
  },
  {
    id: 'ast-math-fractions',
    title: 'Equivalent Fraction Bars',
    subject: 'Mathematics',
    topic: 'Fractions & Decimals',
    concept: 'fractions',
    grade: 'Grade 5',
    language: 'EN',
    type: 'svg',
    urlOrKey: 'scene:fractions',
    source: 'SIOS Curriculum Studio',
    license: 'CC-BY-4.0',
    academicReviewStatus: 'Approved',
    version: '1.0.0',
  },
  {
    id: 'ast-geo-india-rivers',
    title: 'Major River Basins of India',
    subject: 'Geography',
    topic: 'Rivers of India',
    concept: 'rivers',
    grade: 'Grade 6',
    language: 'EN',
    type: 'svg',
    urlOrKey: 'scene:india-rivers',
    source: 'NCERT / SIOS Geo',
    license: 'CC-BY-4.0',
    academicReviewStatus: 'Approved',
    version: '1.0.0',
  },
  {
    id: 'ast-hi-sangya',
    title: 'संज्ञा और सर्वनाम पहचान कार्ड',
    subject: 'Hindi',
    topic: 'संज्ञा और सर्वनाम',
    concept: 'grammar',
    grade: 'Grade 5',
    language: 'HI',
    type: 'svg',
    urlOrKey: 'scene:hindi-grammar',
    source: 'SIOS Bhasha Studio',
    license: 'CC-BY-4.0',
    academicReviewStatus: 'Approved',
    version: '1.0.0',
  },
]

const assetCache = new Map<string, EducationalAsset[]>()

export function findApprovedAssets(subject?: string, keyword?: string): EducationalAsset[] {
  const cacheKey = `${subject ?? 'all'}::${keyword ?? ''}`.toLowerCase()
  const cached = assetCache.get(cacheKey)
  if (cached) return cached

  const results = ASSET_REGISTRY.filter((a) => {
    if (a.academicReviewStatus !== 'Approved') return false
    const subjMatch = !subject || a.subject.toLowerCase() === subject.toLowerCase()
    const kwMatch =
      !keyword ||
      a.topic.toLowerCase().includes(keyword.toLowerCase()) ||
      a.concept.toLowerCase().includes(keyword.toLowerCase())
    return subjMatch && kwMatch
  })

  assetCache.set(cacheKey, results)
  return results
}

export function getAllApprovedAssets(): EducationalAsset[] {
  return ASSET_REGISTRY.filter((a) => a.academicReviewStatus === 'Approved')
}
