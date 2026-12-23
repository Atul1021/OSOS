import { useEffect, useState } from 'react'
import { Award, Bell, BookOpenCheck, CheckCircle2, Clock, MessageSquare } from 'lucide-react'
import { portalFetch } from '../../services/portalClient'

interface Announcement {
  id: string
  title: string
  audience: string
  date: string
  body: string
}

interface NotificationItem {
  id: string
  text: string
  time: string
  unread: boolean
}

export function ParentDashboardPage({ section = 'dashboard' }: { section?: 'dashboard' | 'progress' | 'communication' }) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])

  useEffect(() => {
    void portalFetch<{ announcements: Announcement[]; notifications: NotificationItem[] }>('/communication')
      .then((res) => {
        setAnnouncements(res.announcements)
        setNotifications(res.notifications)
      })
      .catch(() => {})
  }, [])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            SIOS Parent / Guardian Engagement
          </span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">
            {section === 'communication' ? 'Centre Notices & Parent Notifications' : 'Subham Behera · Grade 10 (SIOS)'}
          </h1>
          <p className="text-xs text-[#6f8689]">
            USID: <b>OD-SIOS-2026-00104</b> · BSE Roll No.: <b>BSE-26-10482</b> · SIOS Study Centre Khordha-01
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf7f2] px-3 py-1 text-xs font-bold text-[#0f7b55]">
          <CheckCircle2 size={14} /> Document Verified (APAAR)
        </span>
      </div>

      {section !== 'communication' && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Lesson Attendance', value: '92%', sub: '22 / 24 sessions attended', icon: Clock },
              { label: 'Course Completion', value: '68%', sub: 'Grade 10 SIOS Curriculum', icon: BookOpenCheck },
              { label: 'Avg Assessment Score', value: '81%', sub: 'Auto-graded & Teacher-reviewed', icon: Award },
              { label: 'Daily Screen-Time', value: '45 mins', sub: 'Within 90-min wellbeing limit', icon: CheckCircle2 },
            ].map((kpi) => {
              const Icon = kpi.icon
              return (
                <div key={kpi.label} className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#758d90]">
                    {kpi.label}
                    <Icon size={14} className="text-[#087ea4]" />
                  </div>
                  <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#173f4a]">{kpi.value}</div>
                  <div className="mt-0.5 text-[11px] text-[#087ea4]">{kpi.sub}</div>
                </div>
              )
            })}
          </div>

          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Subject-Wise Progress (Grade 10)</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              {[
                { subject: 'Mathematics', pct: 74, note: 'Linear Equations completed · 85% quiz score' },
                { subject: 'Life Science', pct: 68, note: 'Nutrition & Respiration · ISL captions enabled' },
                { subject: 'Odia', pct: 80, note: 'Prose & Grammar · Offline ePUB downloaded' },
              ].map((item) => (
                <div key={item.subject} className="rounded-xl border border-[#dcebe6] bg-[#f8fbfa] p-3.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#173f4a]">
                    <span>{item.subject}</span>
                    <span className="text-[#087ea4]">{item.pct}%</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#e3eeeb]">
                    <div className="h-full rounded-full bg-[#00bfa6]" style={{ width: `${item.pct}%` }} />
                  </div>
                  <p className="mt-2 text-[11px] text-[#5c787b]">{item.note}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#173f4a]">
            <MessageSquare size={15} className="text-[#087ea4]" /> SIOS Announcements
          </div>
          <div className="mt-3 space-y-2.5">
            {announcements.map((a) => (
              <div key={a.id} className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
                <div className="text-xs font-bold text-[#173f4a]">{a.title}</div>
                <div className="mt-0.5 text-[11px] text-[#6f8689]">{a.date} · {a.audience}</div>
                <p className="mt-1 text-xs text-[#436467]">{a.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#173f4a]">
            <Bell size={15} className="text-[#087ea4]" /> Alerts & Notifications
          </div>
          <div className="mt-3 space-y-2">
            {notifications.map((n) => (
              <div key={n.id} className="flex items-start justify-between gap-2 rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
                <span className="text-xs text-[#173f4a]">{n.text}</span>
                <span className="shrink-0 text-[10px] font-semibold text-[#6f8689]">{n.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
