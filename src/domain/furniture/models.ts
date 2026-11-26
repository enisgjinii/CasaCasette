/** CC0 models from Poly Haven (see public/furniture/README.txt). Kinds not listed are drawn procedurally or as blocks. */
const MODELS: Record<string, string> = {
  sofa: 'sofa_02',
  'coffee-table': 'modern_coffee_table_01',
  'tv-unit': 'modern_wooden_cabinet',
  shelves: 'wooden_display_shelves_01',
  'bed-single': 'vintage_day_bed',
  'bed-double': 'GothicBed_01',
  wardrobe: 'painted_wooden_cabinet_02',
  nightstand: 'ClassicNightstand_01',
  'kitchen-cabinet': 'painted_wooden_cabinet',
  'dining-table': 'wooden_table_02',
  chair: 'dining_chair_02',
  basket: 'wicker_basket_02',
  plant: 'potted_plant_04',
}

export const furnitureModelUrl = (kind: string): string | undefined =>
  MODELS[kind] ? `/furniture/${MODELS[kind]}/${MODELS[kind]}.gltf` : undefined
