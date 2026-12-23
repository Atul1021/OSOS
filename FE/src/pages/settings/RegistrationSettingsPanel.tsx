import { Fragment, useEffect, useState } from 'react'
import { Building2, ChevronDown, ChevronRight, GraduationCap, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { UiCard } from '../../components/ui/primitives'
import { t } from '../../i18n/translations'
import {
  fetchRegistrationConfig,
  saveRegistrationConfig,
  type RegistrationFieldConfig,
  type RegistrationOptionConfig,
  type RegistrationSubFieldConfig,
} from '../../services/authClient'
import { useAppStore } from '../../store/useAppStore'

const STUDENT_STEP_LABELS: Record<number, string> = {
  1: 'Step 1 · Personal & Family',
  2: 'Step 2 · Address',
  3: 'Step 3 · Academics, Govt IDs & Eligibility',
  4: 'Step 4 · Contact Details',
  5: 'Step 5 · Review & DPDP Consent',
}

const CENTRE_STEP_LABELS: Record<number, string> = {
  1: 'Step 1 · Centre & Institution Identity',
  2: 'Step 2 · Centre Location & Address',
  3: 'Step 3 · Head & Coordinator Details',
  4: 'Step 4 · Infrastructure & Readiness',
  5: 'Step 5 · Review & DPDP Consent',
}

export function RegistrationSettingsPanel() {
  const notify = useAppStore((s) => s.notify)
  const language = useAppStore((s) => s.language)
  const [subTab, setSubTab] = useState<'STUDENT' | 'CENTRE'>('STUDENT')
  const [fields, setFields] = useState<RegistrationFieldConfig[]>([])
  const [openSteps, setOpenSteps] = useState<Record<number, boolean>>({ 1: true })
  const [expandedOptions, setExpandedOptions] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [addOpen, setAddOpen] = useState(false)
  const [newStep, setNewStep] = useState<1 | 2 | 3 | 4>(1)
  const [newLabel, setNewLabel] = useState('')
  const [newKind, setNewKind] = useState<'text' | 'digits' | 'date' | 'select' | 'upload'>('text')
  const [newRequired, setNewRequired] = useState(false)
  const [newMin, setNewMin] = useState(1)
  const [newMax, setNewMax] = useState(100)
  const [newLettersOnly, setNewLettersOnly] = useState(false)
  const [newOptionsText, setNewOptionsText] = useState('')
  const [newUploadMode, setNewUploadMode] = useState<'document' | 'image'>('document')
  const [newMaxMb, setNewMaxMb] = useState(5)
  const [newErrorMsg, setNewErrorMsg] = useState('')
  const [addFieldErrs, setAddFieldErrs] = useState<{ label?: string; options?: string }>({})

  useEffect(() => {
    let active = true
    setLoading(true)
    fetchRegistrationConfig(subTab)
      .then((res) => {
        if (active) setFields(res.fields)
      })
      .catch(() => {
        if (active) notify('Could not load registration config from SIOS.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [subTab, notify])

  const updateFieldCfg = (key: string, patch: Partial<RegistrationFieldConfig>) => {
    setFields((prev) => prev.map((f) => (f.key === key ? { ...f, ...patch } : f)))
  }

  const updateSubFieldCfg = (parentKey: string, subKey: string, patch: Partial<RegistrationSubFieldConfig>) => {
    setFields((prev) =>
      prev.map((f) => {
        if (f.key !== parentKey || !f.subFields) return f
        return {
          ...f,
          subFields: f.subFields.map((sf) => (sf.key === subKey ? { ...sf, ...patch } : sf)),
        }
      }),
    )
  }

  const updateOptionCfg = (fieldKey: string, idx: number, patch: Partial<RegistrationOptionConfig>) => {
    setFields((prev) =>
      prev.map((f) => {
        if (f.key !== fieldKey || !f.options) return f
        return {
          ...f,
          options: f.options.map((opt, i) => (i === idx ? { ...opt, ...patch } : opt)),
        }
      }),
    )
  }

  const addOptionCfg = (fieldKey: string) => {
    setFields((prev) =>
      prev.map((f) => {
        if (f.key !== fieldKey) return f
        const existing = f.options ?? []
        const nextNum = existing.length + 1
        return {
          ...f,
          options: [
            ...existing,
            {
              value: `OPTION_${nextNum}`,
              label: `New Option ${nextNum}`,
              ...(fieldKey === 'socialCategory' ? { requiresCertificate: false } : {}),
            },
          ],
        }
      }),
    )
  }

  const removeOptionCfg = (fieldKey: string, idx: number) => {
    setFields((prev) =>
      prev.map((f) => {
        if (f.key !== fieldKey || !f.options || f.options.length <= 1) return f
        return {
          ...f,
          options: f.options.filter((_, i) => i !== idx),
        }
      }),
    )
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await saveRegistrationConfig({ formType: subTab, fields })
      setFields(res.fields)
      notify(`${subTab === 'CENTRE' ? 'Centre' : 'Student'} registration rules saved to SIOS.`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save registration rules.')
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    setSaving(true)
    try {
      const res = await saveRegistrationConfig({ formType: subTab, reset: true })
      setFields(res.fields)
      notify(`${subTab === 'CENTRE' ? 'Centre' : 'Student'} registration rules reset to defaults.`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to reset registration rules.')
    } finally {
      setSaving(false)
    }
  }

  const STEP_LABELS = subTab === 'CENTRE' ? CENTRE_STEP_LABELS : STUDENT_STEP_LABELS

  const handleAddCustomField = (e: React.FormEvent) => {
    e.preventDefault()
    const title = newLabel.trim()
    const nextErrs: { label?: string; options?: string } = {}
    if (title.length < 2) {
      nextErrs.label = 'Please enter a field title (min 2 characters).'
    }
    const parsedOptions =
      newKind === 'select'
        ? newOptionsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((label) => ({ value: label, label }))
        : undefined
    if (newKind === 'select' && (!parsedOptions || parsedOptions.length === 0)) {
      nextErrs.options = 'Enter at least one comma-separated option.'
    }
    if (nextErrs.label || nextErrs.options) {
      setAddFieldErrs(nextErrs)
      return
    }
    setAddFieldErrs({})
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
    const key = `custom_${slug}_${Date.now().toString(36).slice(-4)}`

    const newField: RegistrationFieldConfig = {
      key,
      step: newStep,
      label: title,
      kind: newKind,
      isCustom: true,
      visible: true,
      required: newRequired,
      ...(newKind === 'text' || newKind === 'digits'
        ? {
            minLength: newMin,
            maxLength: Math.max(1, newMax),
            digitsOnly: newKind === 'digits',
            lettersOnly: newKind === 'text' ? newLettersOnly : false,
          }
        : {}),
      ...(newKind === 'date' ? { noFutureDate: true, minAge: null } : {}),
      ...(newKind === 'select' ? { options: parsedOptions } : {}),
      ...(newKind === 'upload' ? { uploadMode: newUploadMode, maxSizeMb: newMaxMb, blockDoubleExt: true } : {}),
      errorMessage: newErrorMsg.trim() || `Please enter a valid ${title}.`,
    }

    setFields((prev) => [...prev, newField])
    setOpenSteps((prev) => ({ ...prev, [newStep]: true }))
    setAddOpen(false)
    setNewLabel('')
    setNewOptionsText('')
    setNewErrorMsg('')
    setAddFieldErrs({})
    notify(`Added "${title}" to Step ${newStep}. Click "Save Rules" to publish.`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#dce8e4] bg-white p-1.5">
        <button
          type="button"
          onClick={() => setSubTab('STUDENT')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition ${
            subTab === 'STUDENT'
              ? 'bg-[#0c7a72] font-semibold text-white shadow-sm'
              : 'font-medium text-[#5c7376] hover:text-[#173f4a]'
          }`}
        >
          <GraduationCap size={14} /> {t(language, 'reg.studentTab')}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('CENTRE')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition ${
            subTab === 'CENTRE'
              ? 'bg-[#0c7a72] font-semibold text-white shadow-sm'
              : 'font-medium text-[#5c7376] hover:text-[#173f4a]'
          }`}
        >
          <Building2 size={14} /> {t(language, 'reg.centreTab')}
        </button>
      </div>

      <UiCard>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7eeec] pb-4">
          <div>
            <h2 className="text-sm font-bold text-[#173f4a]">
              {subTab === 'CENTRE' ? 'Centre Registration Form & Validation Rules' : t(language, 'reg.rulesTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-[#5c7376]">
                {t(language, 'reg.rulesSubtitle')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving || loading}
                onClick={() => {
                  setAddFieldErrs({})
                  setAddOpen(true)
                }}
                className="button-outline inline-flex items-center gap-1.5 text-xs border-[#0c7a72] text-[#0c7a72]"
              >
                <Plus size={13} /> {t(language, 'reg.addField')}
              </button>
              <button
                type="button"
                disabled={saving || loading}
                onClick={handleReset}
                className="button-outline inline-flex items-center gap-1.5 text-xs"
              >
                <RotateCcw size={13} /> {t(language, 'reg.resetDefaults')}
              </button>
              <button
                type="button"
                disabled={saving || loading}
                onClick={handleSave}
                className="button-primary inline-flex items-center gap-1.5 text-xs"
              >
                <Save size={13} /> {saving ? t(language, 'reg.saving') : t(language, 'reg.saveRules')}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-[#5c7376]">Loading registration configuration…</div>
          ) : (
            <div className="mt-4 space-y-3">
              {[1, 2, 3, 4, 5].map((stepNum) => {
                const stepFields = fields.filter((f) => f.step === stepNum)
                const isOpen = Boolean(openSteps[stepNum])
                return (
                  <div key={stepNum} className="overflow-hidden rounded-xl border border-[#dce8e4]">
                    <button
                      type="button"
                      onClick={() => setOpenSteps((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }))}
                      className="flex w-full items-center justify-between bg-[#f6fbf9] px-4 py-2.5 text-left text-xs font-bold text-[#173f4a] hover:bg-[#edf7f4]"
                    >
                      <span className="flex items-center gap-2">
                        {isOpen ? <ChevronDown size={15} className="text-[#0c7a72]" /> : <ChevronRight size={15} className="text-[#5c7376]" />}
                        {STEP_LABELS[stepNum]}
                      </span>
                      <span className="rounded-full border border-[#dce8e4] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#0c7a72]">
                        {stepFields.length} fields
                      </span>
                    </button>

                    {isOpen && (
                      <div className="overflow-x-auto bg-white">
                        <table className="w-full min-w-[820px] text-left text-xs">
                          <thead className="border-b border-[#e7eeec] bg-[#fafdfc] text-[11px] font-bold text-[#547376]">
                            <tr>
                              <th className="px-3 py-2.5">Field / Sub-Branch</th>
                              <th className="w-16 px-3 py-2.5 text-center">Show</th>
                              <th className="w-20 px-3 py-2.5 text-center">Required</th>
                              <th className="px-3 py-2.5">Validation &amp; Options</th>
                              <th className="w-60 px-3 py-2.5">Error Message</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#eef4f2]">
                            {stepFields.map((f) => {
                              const hasOptions = Array.isArray(f.options) && f.options.length > 0
                              const optsOpen = Boolean(expandedOptions[f.key])
                              return (
                                <Fragment key={f.key}>
                                  <tr className="hover:bg-[#fafdfc]">
                                    <td className="px-3 py-2.5 align-top">
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-semibold text-[#173f4a]">{f.label}</span>
                                        {f.isCustom && (
                                          <button
                                            type="button"
                                            onClick={() => setFields((prev) => prev.filter((item) => item.key !== f.key))}
                                            className="rounded p-0.5 text-[#7b9497] hover:bg-red-50 hover:text-red-600"
                                            title="Remove custom field"
                                          >
                                            <Trash2 size={12} />
                                          </button>
                                        )}
                                      </div>
                                      {f.conditionalNote && (
                                        <div className="mt-0.5 text-[10px] text-[#6e8a8d]">{f.conditionalNote}</div>
                                      )}
                                    </td>

                                    <td className="px-3 py-2.5 text-center align-top">
                                      <input
                                        type="checkbox"
                                        checked={f.visible}
                                        disabled={f.lockedVisible}
                                        title={f.lockedVisible ? 'Core field cannot be hidden' : 'Show or hide field'}
                                        onChange={(e) => updateFieldCfg(f.key, { visible: e.target.checked })}
                                        className="h-4 w-4 accent-[#0c7a72]"
                                      />
                                    </td>

                                    <td className="px-3 py-2.5 text-center align-top">
                                      <input
                                        type="checkbox"
                                        checked={f.required}
                                        disabled={f.lockedRequired || !f.visible}
                                        title={f.lockedRequired ? 'Core field is always required' : 'Toggle required'}
                                        onChange={(e) => updateFieldCfg(f.key, { required: e.target.checked })}
                                        className="h-4 w-4 accent-[#0c7a72]"
                                      />
                                    </td>

                                    <td className="px-3 py-2.5 align-top">
                                      {(f.kind === 'text' || f.kind === 'digits' || f.key === 'subjects') && (
                                        <div className="flex flex-wrap items-center gap-2">
                                          <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                            {f.key === 'subjects' ? 'Min Subjects' : 'Min'}
                                            <input
                                              type="number"
                                              min={0}
                                              max={f.key === 'subjects' ? 10 : 500}
                                              value={f.minLength ?? 0}
                                              onChange={(e) => updateFieldCfg(f.key, { minLength: Number(e.target.value) || 0 })}
                                              className="h-7 w-14 rounded border border-[#d3e2de] px-1.5 text-xs"
                                            />
                                          </label>
                                          <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                            {f.key === 'subjects' ? 'Max Subjects' : 'Max'}
                                            <input
                                              type="number"
                                              min={1}
                                              max={f.key === 'subjects' ? 10 : 500}
                                              value={f.maxLength ?? (f.key === 'subjects' ? 2 : 50)}
                                              onChange={(e) => updateFieldCfg(f.key, { maxLength: Math.max(1, Number(e.target.value) || 1) })}
                                              className="h-7 w-14 rounded border border-[#d3e2de] px-1.5 text-xs"
                                            />
                                          </label>
                                          {f.kind === 'text' && (
                                            <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                              <input
                                                type="checkbox"
                                                checked={Boolean(f.lettersOnly)}
                                                onChange={(e) => updateFieldCfg(f.key, { lettersOnly: e.target.checked })}
                                                className="accent-[#0c7a72]"
                                              />
                                              Letters only
                                            </label>
                                          )}
                                          {f.kind === 'digits' && (
                                            <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                              <input
                                                type="checkbox"
                                                checked={Boolean(f.digitsOnly)}
                                                onChange={(e) => updateFieldCfg(f.key, { digitsOnly: e.target.checked })}
                                                className="accent-[#0c7a72]"
                                              />
                                              Digits only
                                            </label>
                                          )}
                                          {(f.key === 'phone' || f.key === 'email') && (
                                            <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0c7a72]">
                                              <input
                                                type="checkbox"
                                                checked={f.uniqueCheck ?? true}
                                                disabled={f.key === 'email'}
                                                title={f.key === 'email' ? 'Email is the primary login identifier' : 'Block duplicate mobile numbers'}
                                                onChange={(e) => updateFieldCfg(f.key, { uniqueCheck: e.target.checked })}
                                                className="accent-[#0c7a72]"
                                              />
                                              Check Duplicate
                                            </label>
                                          )}
                                        </div>
                                      )}

                                      {f.kind === 'date' && (
                                        <div className="flex flex-wrap items-center gap-3">
                                          <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                            Min Age
                                            <input
                                              type="number"
                                              min={0}
                                              max={100}
                                              placeholder="None"
                                              value={f.minAge ?? ''}
                                              onChange={(e) =>
                                                updateFieldCfg(f.key, {
                                                  minAge: e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
                                                })
                                              }
                                              className="h-7 w-16 rounded border border-[#d3e2de] px-1.5 text-xs"
                                            />
                                          </label>
                                          <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                            <input
                                              type="checkbox"
                                              checked={Boolean(f.noFutureDate)}
                                              onChange={(e) => updateFieldCfg(f.key, { noFutureDate: e.target.checked })}
                                              className="accent-[#0c7a72]"
                                            />
                                            No future date
                                          </label>
                                        </div>
                                      )}

                                      {f.kind === 'upload' && (
                                        <div className="flex flex-wrap items-center gap-2">
                                          <select
                                            value={f.uploadMode ?? 'document'}
                                            onChange={(e) =>
                                              updateFieldCfg(f.key, { uploadMode: e.target.value as 'image' | 'document' })
                                            }
                                            className="h-7 rounded border border-[#d3e2de] bg-white px-2 text-[11px] text-[#173f4a]"
                                          >
                                            <option value="image">JPG / JPEG / PNG / WebP</option>
                                            <option value="document">PDF + Images</option>
                                          </select>
                                          <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                            Max MB
                                            <input
                                              type="number"
                                              min={1}
                                              max={20}
                                              value={f.maxSizeMb ?? 5}
                                              onChange={(e) =>
                                                updateFieldCfg(f.key, { maxSizeMb: Math.max(1, Number(e.target.value) || 5) })
                                              }
                                              className="h-7 w-12 rounded border border-[#d3e2de] px-1.5 text-xs"
                                            />
                                          </label>
                                          <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                            <input
                                              type="checkbox"
                                              checked={Boolean(f.blockDoubleExt)}
                                              onChange={(e) => updateFieldCfg(f.key, { blockDoubleExt: e.target.checked })}
                                              className="accent-[#0c7a72]"
                                            />
                                            Block double ext
                                          </label>
                                        </div>
                                      )}

                                      {f.kind === 'select' && (
                                        <div className="space-y-2">
                                          {hasOptions ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setExpandedOptions((prev) => ({ ...prev, [f.key]: !prev[f.key] }))
                                              }
                                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#cfe0dc] bg-[#f6fbf9] px-2.5 py-1 text-[11px] font-semibold text-[#0c7a72] hover:bg-[#e7f6f1]"
                                            >
                                              {optsOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                                              Manage Options ({f.options?.length ?? 0})
                                            </button>
                                          ) : (
                                            <span className="text-[11px] text-[#6e8a8d]">Loaded live from SIOS</span>
                                          )}

                                          {hasOptions && optsOpen && (
                                            <div className="space-y-1.5 rounded-lg border border-[#e3efec] bg-[#fafdfc] p-2.5">
                                              {f.options!.map((opt, idx) => (
                                                <div key={idx} className="flex flex-wrap items-center gap-2">
                                                  <input
                                                    type="text"
                                                    value={opt.label}
                                                    onChange={(e) => {
                                                      const label = e.target.value
                                                      updateOptionCfg(f.key, idx, {
                                                        label,
                                                        ...(f.key === 'gender' ? { value: label } : {}),
                                                      })
                                                    }}
                                                    className="h-7 flex-1 min-w-[140px] rounded border border-[#d3e2de] bg-white px-2 text-[11px]"
                                                  />
                                                  {f.key === 'socialCategory' && (
                                                    <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                                      <input
                                                        type="checkbox"
                                                        checked={Boolean(opt.requiresCertificate)}
                                                        onChange={(e) =>
                                                          updateOptionCfg(f.key, idx, { requiresCertificate: e.target.checked })
                                                        }
                                                        className="accent-[#0c7a72]"
                                                      />
                                                      Requires Cert
                                                    </label>
                                                  )}
                                                  {f.options!.length > 1 && (
                                                    <button
                                                      type="button"
                                                      onClick={() => removeOptionCfg(f.key, idx)}
                                                      className="rounded p-1 text-[#7b9497] hover:bg-red-50 hover:text-red-600"
                                                      title="Remove option"
                                                    >
                                                      <Trash2 size={12} />
                                                    </button>
                                                  )}
                                                </div>
                                              ))}
                                              <button
                                                type="button"
                                                onClick={() => addOptionCfg(f.key)}
                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0c7a72] hover:underline"
                                              >
                                                <Plus size={12} /> Add Option
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      )}

                                      {f.kind === 'consent' && (
                                        <span className="text-[11px] text-[#6e8a8d]">DPDP Act, 2023 mandatory declaration</span>
                                      )}
                                    </td>

                                    <td className="px-3 py-2.5 align-top">
                                      <input
                                        type="text"
                                        value={f.errorMessage}
                                        onChange={(e) => updateFieldCfg(f.key, { errorMessage: e.target.value })}
                                        className="h-7 w-full rounded border border-[#d3e2de] px-2 text-[11px] text-[#173f4a]"
                                      />
                                    </td>
                                  </tr>

                                  {/* Sub-branches (e.g. Aadhaar, PAN, APAAR, etc. under Government / Education IDs) */}
                                  {f.subFields?.map((sf) => (
                                    <tr key={`${f.key}-${sf.key}`} className="bg-[#f9fcfb] hover:bg-[#f2f9f7]">
                                      <td className="py-2 pl-8 pr-3 align-top">
                                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#2d5257]">
                                          <span className="text-[#88a4a6]">↳</span>
                                          {sf.label}
                                        </div>
                                      </td>
                                      <td className="px-3 py-2 text-center align-top">
                                        <input
                                          type="checkbox"
                                          checked={sf.visible}
                                          disabled={!f.visible}
                                          onChange={(e) => updateSubFieldCfg(f.key, sf.key, { visible: e.target.checked })}
                                          className="h-3.5 w-3.5 accent-[#0c7a72]"
                                        />
                                      </td>
                                      <td className="px-3 py-2 text-center align-top">
                                        <input
                                          type="checkbox"
                                          checked={Boolean(sf.required)}
                                          disabled={!f.visible || !sf.visible}
                                          title="Toggle whether this ID is required"
                                          onChange={(e) => updateSubFieldCfg(f.key, sf.key, { required: e.target.checked })}
                                          className="h-3.5 w-3.5 accent-[#0c7a72]"
                                        />
                                      </td>
                                      <td className="px-3 py-2 align-top">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                            Min
                                            <input
                                              type="number"
                                              min={1}
                                              max={50}
                                              value={sf.minLength}
                                              onChange={(e) =>
                                                updateSubFieldCfg(f.key, sf.key, { minLength: Math.max(1, Number(e.target.value) || 1) })
                                              }
                                              className="h-6 w-12 rounded border border-[#d3e2de] bg-white px-1 text-[11px]"
                                            />
                                          </label>
                                          <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                            Max
                                            <input
                                              type="number"
                                              min={1}
                                              max={50}
                                              value={sf.maxLength}
                                              onChange={(e) =>
                                                updateSubFieldCfg(f.key, sf.key, { maxLength: Math.max(1, Number(e.target.value) || 1) })
                                              }
                                              className="h-6 w-12 rounded border border-[#d3e2de] bg-white px-1 text-[11px]"
                                            />
                                          </label>
                                          <label className="inline-flex items-center gap-1 text-[11px] text-[#3f5f63]">
                                            <input
                                              type="checkbox"
                                              checked={sf.digitsOnly}
                                              onChange={(e) => updateSubFieldCfg(f.key, sf.key, { digitsOnly: e.target.checked })}
                                              className="accent-[#0c7a72]"
                                            />
                                            Digits only
                                          </label>
                                          <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0c7a72]">
                                            <input
                                              type="checkbox"
                                              checked={sf.uniqueCheck}
                                              onChange={(e) => updateSubFieldCfg(f.key, sf.key, { uniqueCheck: e.target.checked })}
                                              className="accent-[#0c7a72]"
                                            />
                                            Check Duplicate
                                          </label>
                                        </div>
                                      </td>
                                      <td className="px-3 py-2 align-top">
                                        <input
                                          type="text"
                                          value={sf.errorMessage}
                                          onChange={(e) => updateSubFieldCfg(f.key, sf.key, { errorMessage: e.target.value })}
                                          className="h-6 w-full rounded border border-[#d3e2de] bg-white px-2 text-[11px] text-[#173f4a]"
                                        />
                                      </td>
                                    </tr>
                                  ))}
                                </Fragment>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </UiCard>

      {/* Add Custom Field Pop-up Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#dce8e4] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#eef4f2] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#173f4a]">Add Custom Field</h3>
                <p className="text-[11px] text-[#5c7376]">Choose which section to add this input to and its validation.</p>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-1 text-[#5c7376] hover:bg-[#f1f5f4]"
              >
                <X size={16} />
              </button>
            </div>

            <form noValidate onSubmit={handleAddCustomField} className="mt-4 space-y-3.5 text-xs">
              <label className="block font-semibold text-[#3f5f63]">
                Section (Step) *
                <SelectDropdown
                  value={String(newStep)}
                  options={[
                    { value: '1', label: 'Step 1 · Personal & Family' },
                    { value: '2', label: 'Step 2 · Address' },
                    { value: '3', label: 'Step 3 · Academics, Govt IDs & Eligibility' },
                    { value: '4', label: 'Step 4 · Contact Details' },
                  ]}
                  onChange={(v) => setNewStep(Number(v) as 1 | 2 | 3 | 4)}
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block font-semibold text-[#3f5f63]">
                  Field Title / Label *
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => {
                      setNewLabel(e.target.value)
                      setAddFieldErrs((prev) => ({ ...prev, label: undefined }))
                    }}
                    placeholder="e.g. Blood Group or Mother Tongue"
                    className={`mt-1 h-10 w-full rounded-lg border px-3 text-xs text-[#173f4a] outline-none ${
                      addFieldErrs.label ? 'border-red-500 focus:ring-2 focus:ring-red-100' : 'border-[#d3e2de] focus:border-[#128c83]'
                    }`}
                  />
                  {addFieldErrs.label && <p className="mt-1 text-[11px] font-medium text-red-600">{addFieldErrs.label}</p>}
                </label>

                <label className="block font-semibold text-[#3f5f63]">
                  Input Type *
                  <SelectDropdown
                    value={newKind}
                    options={[
                      { value: 'text', label: 'Text Input' },
                      { value: 'digits', label: 'Digits / Number' },
                      { value: 'date', label: 'Date' },
                      { value: 'select', label: 'Dropdown' },
                      { value: 'upload', label: 'File Upload' },
                    ]}
                    onChange={(v) => {
                      setNewKind(v as typeof newKind)
                      setAddFieldErrs((prev) => ({ ...prev, options: undefined }))
                    }}
                  />
                </label>
              </div>

              {(newKind === 'text' || newKind === 'digits') && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#e3efec] bg-[#fafdfc] p-2.5">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#3f5f63]">
                    Min
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={newMin}
                      onChange={(e) => setNewMin(Number(e.target.value) || 0)}
                      className="h-7 w-16 rounded border border-[#d3e2de] bg-white px-1.5 text-xs"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#3f5f63]">
                    Max
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={newMax}
                      onChange={(e) => setNewMax(Math.max(1, Number(e.target.value) || 1))}
                      className="h-7 w-16 rounded border border-[#d3e2de] bg-white px-1.5 text-xs"
                    />
                  </label>
                  {newKind === 'text' && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#3f5f63]">
                      <input
                        type="checkbox"
                        checked={newLettersOnly}
                        onChange={(e) => setNewLettersOnly(e.target.checked)}
                        className="accent-[#0c7a72]"
                      />
                      Letters only
                    </label>
                  )}
                </div>
              )}

              {newKind === 'select' && (
                <label className="block font-semibold text-[#3f5f63]">
                  Dropdown Options (comma-separated) *
                  <input
                    type="text"
                    value={newOptionsText}
                    onChange={(e) => {
                      setNewOptionsText(e.target.value)
                      setAddFieldErrs((prev) => ({ ...prev, options: undefined }))
                    }}
                    placeholder="e.g. A+, A-, B+, B-, O+, O-, AB+, AB-"
                    className={`mt-1 h-10 w-full rounded-lg border px-3 text-xs text-[#173f4a] outline-none ${
                      addFieldErrs.options ? 'border-red-500 focus:ring-2 focus:ring-red-100' : 'border-[#d3e2de] focus:border-[#128c83]'
                    }`}
                  />
                  {addFieldErrs.options && <p className="mt-1 text-[11px] font-medium text-red-600">{addFieldErrs.options}</p>}
                </label>
              )}

              {newKind === 'upload' && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#e3efec] bg-[#fafdfc] p-2.5">
                  <select
                    value={newUploadMode}
                    onChange={(e) => setNewUploadMode(e.target.value as 'document' | 'image')}
                    className="h-7 rounded border border-[#d3e2de] bg-white px-2 text-xs"
                  >
                    <option value="document">PDF + Images</option>
                    <option value="image">Images Only (JPG/PNG/WebP)</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#3f5f63]">
                    Max MB
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={newMaxMb}
                      onChange={(e) => setNewMaxMb(Math.max(1, Number(e.target.value) || 5))}
                      className="h-7 w-14 rounded border border-[#d3e2de] bg-white px-1.5 text-xs"
                    />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-center">
                <label className="block font-semibold text-[#3f5f63]">
                  Error Message
                  <input
                    type="text"
                    value={newErrorMsg}
                    onChange={(e) => setNewErrorMsg(e.target.value)}
                    placeholder="Optional custom error message"
                    className="mt-1 h-9 w-full rounded-lg border border-[#d3e2de] px-2.5 text-xs text-[#173f4a]"
                  />
                </label>

                <label className="inline-flex items-center gap-2 pt-4 font-semibold text-[#173f4a]">
                  <input
                    type="checkbox"
                    checked={newRequired}
                    onChange={(e) => setNewRequired(e.target.checked)}
                    className="h-4 w-4 accent-[#0c7a72]"
                  />
                  Mark field as Required (*)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#eef4f2] pt-3">
                <button type="button" onClick={() => setAddOpen(false)} className="button-outline text-xs">
                  Cancel
                </button>
                <button type="submit" className="button-primary inline-flex items-center gap-1 text-xs">
                  <Plus size={13} /> Add to Form
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
