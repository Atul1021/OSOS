import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Pause, Pencil, Play, Plus, Star, Trash2, X } from 'lucide-react'
import { apiDelete, apiPatch, apiPost, apiGet } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'
import { TutorPresenter, type TutorCharacterConfig } from '../student/whiteboard/TutorPresenter'

const MODE_LABELS: Record<TutorCharacterConfig['mode'], string> = {
  ANIMATED_FRAMES: 'Animated Frames',
  STATIC_IMAGE: 'Static Image',
  RIVE: 'Rive Rig (.riv)',
  VIDEO_API: 'Video Avatar API',
}

export function TutorCharacterSettings() {
  const notify = useAppStore((s) => s.notify)
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<TutorCharacterConfig[]>([])
  const [previewSpeakingId, setPreviewSpeakingId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<TutorCharacterConfig | null>(null)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    name: '',
    roleLabel: 'Class X Teacher',
    mode: 'ANIMATED_FRAMES' as TutorCharacterConfig['mode'],
    idleImageUrl: '/sios-teacher.jpg',
    blinkImageUrl: '/sios-teacher-blink.jpg',
    talkImageUrl: '/sios-teacher-talk.jpg',
    riveUrl: '',
    pointerTipX: 10.6,
    pointerTipY: 23.0,
    voiceRate: 0.95,
    voicePitch: 1.0,
    voiceGender: 'FEMALE' as TutorCharacterConfig['voiceGender'],
    isDefault: false,
    isActive: true,
  })

  const loadCharacters = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiGet<{ ok: true; items: TutorCharacterConfig[] }>('/api/ai/tutor/characters')
      setItems(res.items ?? [])
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load tutor characters')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    void loadCharacters()
  }, [loadCharacters])

  const openCreate = () => {
    setEditing(null)
    setForm({
      name: '',
      roleLabel: 'Class X Teacher',
      mode: 'ANIMATED_FRAMES',
      idleImageUrl: '/sios-teacher.jpg',
      blinkImageUrl: '',
      talkImageUrl: '',
      riveUrl: '',
      pointerTipX: 10.6,
      pointerTipY: 23.0,
      voiceRate: 0.95,
      voicePitch: 1.0,
      voiceGender: 'FEMALE',
      isDefault: false,
      isActive: true,
    })
    setModalOpen(true)
  }

  const openEdit = (ch: TutorCharacterConfig) => {
    setEditing(ch)
    setForm({
      name: ch.name,
      roleLabel: ch.roleLabel,
      mode: ch.mode,
      idleImageUrl: ch.idleImageUrl,
      blinkImageUrl: ch.blinkImageUrl ?? '',
      talkImageUrl: ch.talkImageUrl ?? '',
      riveUrl: ch.riveUrl ?? '',
      pointerTipX: ch.pointerTipX,
      pointerTipY: ch.pointerTipY,
      voiceRate: ch.voiceRate,
      voicePitch: ch.voicePitch,
      voiceGender: ch.voiceGender,
      isDefault: ch.isDefault,
      isActive: ch.isActive,
    })
    setModalOpen(true)
  }

  const saveForm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.idleImageUrl.trim()) return
    setSaving(true)
    try {
      const payload = {
        ...form,
        blinkImageUrl: form.blinkImageUrl.trim() || null,
        talkImageUrl: form.talkImageUrl.trim() || null,
        riveUrl: form.riveUrl.trim() || null,
      }
      if (editing) {
        await apiPatch(`/api/ai/tutor/characters/${editing.id}`, payload)
        notify('Character updated')
      } else {
        await apiPost('/api/ai/tutor/characters', payload)
        notify('Character added')
      }
      setModalOpen(false)
      await loadCharacters()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save character')
    } finally {
      setSaving(false)
    }
  }

  const activateCharacter = async (id: string) => {
    try {
      await apiPost(`/api/ai/tutor/characters/${id}/activate`, {})
      notify('Active AI Tutor character updated')
      await loadCharacters()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to activate character')
    }
  }

  const removeCharacter = async (id: string) => {
    try {
      await apiDelete(`/api/ai/tutor/characters/${id}`)
      notify('Character deleted')
      await loadCharacters()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete character')
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#173f4a]">AI Tutor Characters</h2>
          <p className="text-xs text-[#6f8689]">
            Choose which animated teacher appears on the student whiteboard, adjust voice speed/pitch, or add custom character frames.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#096662]"
        >
          <Plus size={14} /> Add Character
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-[#e5eeec] bg-white py-10 text-center text-xs text-slate-500">
          Loading characters…
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((ch) => {
            const isPreviewSpeaking = previewSpeakingId === ch.id
            return (
              <div
                key={ch.id}
                className={`flex flex-col rounded-2xl border bg-white p-3.5 shadow-xs transition ${
                  ch.isDefault ? 'border-[#0B7A75] ring-1 ring-[#0B7A75]/20' : 'border-[#e5eeec]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-[#173f4a]">{ch.name}</span>
                      {ch.isDefault && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#e6f6f2] px-2 py-0.5 text-[10px] font-bold text-[#0B7A75]">
                          <CheckCircle2 size={10} /> Active
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#6f8689]">
                      {ch.roleLabel} · {MODE_LABELS[ch.mode]}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(ch)}
                      className="grid h-7 w-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0B7A75]"
                      title="Edit character"
                    >
                      <Pencil size={13} />
                    </button>
                    {!ch.isDefault && (
                      <button
                        type="button"
                        onClick={() => void removeCharacter(ch.id)}
                        className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete character"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Animated Preview */}
                <div
                  className="my-3 flex items-end justify-center rounded-xl border border-[#edf3f1] px-2 pt-2"
                  style={{
                    backgroundImage: 'radial-gradient(#d5e6e1 1px, transparent 1px)',
                    backgroundSize: '14px 14px',
                  }}
                >
                  <TutorPresenter
                    language="en"
                    compact
                    speaking={isPreviewSpeaking}
                    character={ch}
                    hidden={false}
                    onToggleHide={() => undefined}
                  />
                </div>

                <div className="mb-2.5 flex flex-wrap gap-1.5 text-[10px] font-medium text-[#5c787b]">
                  <span className="rounded bg-[#f4f8f7] px-1.5 py-0.5">Voice: {ch.voiceGender}</span>
                  <span className="rounded bg-[#f4f8f7] px-1.5 py-0.5">Speed: {ch.voiceRate}x</span>
                  <span className="rounded bg-[#f4f8f7] px-1.5 py-0.5">
                    {ch.talkImageUrl && ch.blinkImageUrl ? 'Blink + Talk' : 'Single Frame'}
                  </span>
                </div>

                <div className="mt-auto flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewSpeakingId(isPreviewSpeaking ? null : ch.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#dcebe6] bg-[#f6fbf9] px-2.5 py-1.5 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#e6f6f2]"
                  >
                    {isPreviewSpeaking ? <Pause size={12} /> : <Play size={12} />}
                    {isPreviewSpeaking ? 'Stop Preview' : 'Test Talk'}
                  </button>
                  {!ch.isDefault && (
                    <button
                      type="button"
                      onClick={() => void activateCharacter(ch.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#0B7A75] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#096662]"
                    >
                      <Star size={12} /> Set Active
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
            <form
              onSubmit={saveForm}
              className="w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl border border-[#dce8e4] bg-white p-5 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#173f4a]">
                  {editing ? 'Edit Tutor Character' : 'Add Tutor Character'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-[#315659]">
                  Character Name *
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2.5 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                    placeholder="e.g. Ms. Ananya"
                  />
                </label>
                <label className="text-xs font-semibold text-[#315659]">
                  Role Label
                  <input
                    value={form.roleLabel}
                    onChange={(e) => setForm({ ...form, roleLabel: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2.5 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                  />
                </label>
                <label className="text-xs font-semibold text-[#315659]">
                  Animation Mode
                  <select
                    value={form.mode}
                    onChange={(e) => setForm({ ...form, mode: e.target.value as TutorCharacterConfig['mode'] })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2.5 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                  >
                    <option value="ANIMATED_FRAMES">Animated Frames (Idle / Blink / Talk)</option>
                    <option value="STATIC_IMAGE">Static Image</option>
                    <option value="RIVE">Rive Rig (.riv)</option>
                    <option value="VIDEO_API">Video Avatar API</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#315659]">
                  Voice Gender
                  <select
                    value={form.voiceGender}
                    onChange={(e) => setForm({ ...form, voiceGender: e.target.value as TutorCharacterConfig['voiceGender'] })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2.5 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                  >
                    <option value="FEMALE">Female</option>
                    <option value="MALE">Male</option>
                    <option value="AUTO">Auto</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs font-semibold text-[#315659]">
                Idle Frame URL *
                <input
                  required
                  value={form.idleImageUrl}
                  onChange={(e) => setForm({ ...form, idleImageUrl: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2.5 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                  placeholder="/sios-teacher.jpg"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-[#315659]">
                  Blink Frame URL
                  <input
                    value={form.blinkImageUrl}
                    onChange={(e) => setForm({ ...form, blinkImageUrl: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2.5 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                    placeholder="/sios-teacher-blink.jpg"
                  />
                </label>
                <label className="text-xs font-semibold text-[#315659]">
                  Talking Frame URL
                  <input
                    value={form.talkImageUrl}
                    onChange={(e) => setForm({ ...form, talkImageUrl: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2.5 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                    placeholder="/sios-teacher-talk.jpg"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="text-xs font-semibold text-[#315659]">
                  Speed
                  <input
                    type="number"
                    step="0.05"
                    min="0.6"
                    max="1.5"
                    value={form.voiceRate}
                    onChange={(e) => setForm({ ...form, voiceRate: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                  />
                </label>
                <label className="text-xs font-semibold text-[#315659]">
                  Pitch
                  <input
                    type="number"
                    step="0.05"
                    min="0.6"
                    max="1.5"
                    value={form.voicePitch}
                    onChange={(e) => setForm({ ...form, voicePitch: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                  />
                </label>
                <label className="text-xs font-semibold text-[#315659]">
                  Tip X (%)
                  <input
                    type="number"
                    step="0.2"
                    min="0"
                    max="100"
                    value={form.pointerTipX}
                    onChange={(e) => setForm({ ...form, pointerTipX: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                  />
                </label>
                <label className="text-xs font-semibold text-[#315659]">
                  Tip Y (%)
                  <input
                    type="number"
                    step="0.2"
                    min="0"
                    max="100"
                    value={form.pointerTipY}
                    onChange={(e) => setForm({ ...form, pointerTipY: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-[#dce8e4] px-2 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#315659]">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                />
                Set as active default character on AI Tutor whiteboard
              </label>

              <div className="flex justify-end gap-2 border-t border-[#edf2ef] pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#dce8e4] px-3 py-1.5 text-xs font-semibold text-[#5b7477]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0B7A75] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save Character'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </div>
  )
}
