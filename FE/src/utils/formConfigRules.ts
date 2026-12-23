import type { RegistrationFieldConfig } from '../services/authClient'

/** Converts an array of form field configs into a key-indexed lookup map. */
export function toFieldConfigMap(fields: RegistrationFieldConfig[]): Record<string, RegistrationFieldConfig> {
  const map: Record<string, RegistrationFieldConfig> = {}
  for (const f of fields) {
    map[f.key] = f
  }
  return map
}

/** Validates a text/digits field against Registration Management rules, returning the configured error or null. */
export function validateConfiguredText(value: string, cfg?: RegistrationFieldConfig): string | null {
  if (!cfg || cfg.visible === false) return null
  const trimmed = value.trim()
  if (cfg.required && !trimmed) {
    return cfg.errorMessage || `${cfg.label} is required.`
  }
  if (!trimmed) return null
  if (typeof cfg.minLength === 'number' && cfg.minLength > 0 && trimmed.length < cfg.minLength) {
    return cfg.errorMessage || `${cfg.label} must be at least ${cfg.minLength} characters.`
  }
  if (typeof cfg.maxLength === 'number' && cfg.maxLength > 0 && trimmed.length > cfg.maxLength) {
    return cfg.errorMessage || `${cfg.label} cannot exceed ${cfg.maxLength} characters.`
  }
  if (cfg.lettersOnly && !/^[A-Za-z\s.'-]+$/.test(trimmed)) {
    return cfg.errorMessage || `${cfg.label} must contain letters only.`
  }
  if (cfg.digitsOnly && !/^\d+$/.test(trimmed)) {
    return cfg.errorMessage || `${cfg.label} must contain digits only.`
  }
  return null
}

/** Validates a select/multi-select field against Registration Management rules. */
export function validateConfiguredSelect(value: string | string[], cfg?: RegistrationFieldConfig): string | null {
  if (!cfg || cfg.visible === false || !cfg.required) return null
  const empty = Array.isArray(value) ? value.length === 0 : !value.trim()
  if (empty) {
    return cfg.errorMessage || `${cfg.label} is required.`
  }
  return null
}
