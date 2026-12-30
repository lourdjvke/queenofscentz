import catalogJson from './perfumes.json';

export type ScentCategory =
  | 'All'
  | 'Luxury'
  | 'Unisex'
  | 'Floral'
  | 'Oriental'
  | 'Citrus'
  | 'Gothic';

export type BottleShapeId =
  | 'faceted-glb'
  | 'morticia'
  | 'monolith'
  | 'amphora'
  | 'minimal-cylinder'
  | 'teardrop'
  | 'octagon';

export type PerfumeEnvironmentType =
  | 'obsidian-monolith-rock'
  | 'blood-pool-rock'
  | 'rose-petals'
  | 'windy-grass-butterflies'
  | 'windy-grass'
  | 'desert-slate'
  | 'forest-grass';

export interface PerfumeEnvironmentConfig {
  type: PerfumeEnvironmentType;
  bgColor: string;
  uiTheme: 'light' | 'dark';
  accentColor: string;
  rimIntensity: number;
  pedestalTone: string;
  description: string;
}

export interface SizeOption {
  label: string;
  volume: string;
  price: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

export interface BottleFinish {
  /** Pure velvety matte mode: disables clearcoat and metallic mirror reflection */
  matte?: boolean;
  glassColor: number;
  glassOpacity: number;
  glassRoughness?: number;
  glassMetalness?: number;
  liquidColor: number;
  liquidEmissive: number;
  liquidOpacity: number;
  capColor: number;
  capOpacity: number;
  collarColor: number;
  collarMetalness: number;
  collarRoughness: number;
  labelBg: string;
  labelText: string;
  labelAccent: string;
  labelBorder: string;
  backdropAccent: string;
}

export interface PerfumeProduct {
  slug: string;
  name: string;
  brand: string;
  subtitle: string;
  category: Exclude<ScentCategory, 'All'>;
  bottleShape: BottleShapeId;
  basePrice: number;
  concentration: string;
  tagline: string;
  description: string;
  notes: {
    top: string[];
    heart: string[];
    base: string[];
  };
  sizes: SizeOption[];
  finish: BottleFinish;
  environment: PerfumeEnvironmentConfig;
  featured?: boolean;
}

function hexToInt(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

export const PERFUME_CATEGORIES = catalogJson.categories as Exclude<
  ScentCategory,
  'All'
>[];

export const POPULAR_SEARCHES: string[] = catalogJson.popularSearches;

export const PERFUME_CATALOG: PerfumeProduct[] = catalogJson.products.map(
  (item) => ({
    slug: item.slug,
    name: item.name,
    brand: item.brand,
    subtitle: item.subtitle,
    category: item.category as Exclude<ScentCategory, 'All'>,
    bottleShape: item.bottleShape as BottleShapeId,
    basePrice: item.basePrice,
    concentration: item.concentration,
    tagline: item.tagline,
    description: item.description,
    featured: item.featured,
    notes: item.notes,
    sizes: item.sizes,
    finish: {
      matte: item.finish.matte,
      glassColor: hexToInt(item.finish.glassColor),
      glassOpacity: item.finish.glassOpacity,
      glassRoughness: item.finish.glassRoughness,
      glassMetalness: item.finish.glassMetalness,
      liquidColor: hexToInt(item.finish.liquidColor),
      liquidEmissive: hexToInt(item.finish.liquidEmissive),
      liquidOpacity: item.finish.liquidOpacity,
      capColor: hexToInt(item.finish.capColor),
      capOpacity: item.finish.capOpacity,
      collarColor: hexToInt(item.finish.collarColor),
      collarMetalness: item.finish.collarMetalness,
      collarRoughness: item.finish.collarRoughness,
      labelBg: item.finish.labelBg,
      labelText: item.finish.labelText,
      labelAccent: item.finish.labelAccent,
      labelBorder: item.finish.labelBorder,
      backdropAccent: item.finish.backdropAccent,
    },
    environment: item.environment as PerfumeEnvironmentConfig,
  }),
);

export function getPerfumeBySlug(slug?: string): PerfumeProduct {
  return PERFUME_CATALOG.find((p) => p.slug === slug) ?? PERFUME_CATALOG[0];
}

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}
