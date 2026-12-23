import { useAppStore } from '../store/useAppStore'
import { translatedCopy, t } from './translations'

export function useUiCopy() {
  const language = useAppStore((state) => state.language)

  return {
    ui: (key: string, values?: Record<string, string | number | null | undefined>) => t(language, key, values),
    displayCopy: <T>(value: T) => translatedCopy(language, value),
  }
}
