import { t, type TranslationKey } from '@/lib/i18n'

export const floorLabel = (name: string, index: number) => name || t(`floors.level${index}` as TranslationKey)
