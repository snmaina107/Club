import coffeeImg from '../assets/images/coffee_pourover_1798827082093.jpg';
import chomaImg from '../assets/images/choma_bowl_1798827081463.jpg';
import halloumiImg from '../assets/images/halloumi_skewer_1798827081735.jpg';
import samosasImg from '../assets/images/samosas_wings_1798827083213.jpg';
import mochaImg from '../assets/images/mocha_tart_1798827082989.jpg';

export type ProductImageKey =
  | 'mocktail'
  | 'platter'
  | 'coffee'
  | 'choma'
  | 'halloumi'
  | 'samosas'
  | 'mocha'
  | 'vip';

const IMAGE_MAP: Record<ProductImageKey, string> = {
  mocktail: '/images/img_mocktail_craft.jpg',
  platter: '/images/img_grill_platter.jpg',
  vip: '/images/img_table_vip.jpg',
  coffee: coffeeImg,
  choma: chomaImg,
  halloumi: halloumiImg,
  samosas: samosasImg,
  mocha: mochaImg,
};

export function getProductImageSrc(key?: string | null): string | null {
  if (!key) return null;
  return IMAGE_MAP[key as ProductImageKey] ?? null;
}
