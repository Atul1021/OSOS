export interface AuditFinding {
  id: string
  area: string
  issue: string
  resolution: string
  status: 'Fixed' | 'Verified'
}

export interface Phase2ChecklistItem {
  step: string
  title: string
  status: 'Complete' | 'In Progress'
  details: string
  route: string
}

export interface RouteInventoryItem {
  path: string
  area: string
  description: string
  access: string
}

export const STEP1_AUDIT_FINDINGS: AuditFinding[] = [
  {
    id: 'aud-1',
    area: 'Routing & Public Pages',
    issue: 'Public links (/product, /pricing, /demo, /privacy, /terms) either rendered generic Home or fell into authenticated shell.',
    resolution: 'Migrated to react-router-dom with dedicated views for all public pages, legal notices, and an interactive Government Demo Launcher.',
    status: 'Fixed',
  },
  {
    id: 'aud-2',
    area: 'Role-URL Synchronization',
    issue: 'Navigating directly to /app/teacher/dashboard kept roleId stuck on "student", showing mismatched sidebar links.',
    resolution: 'Added automatic URL-to-role synchronization in AppShell and unique base routes for all 19 core and government roles.',
    status: 'Fixed',
  },
  {
    id: 'aud-3',
    area: 'Auth & Onboarding Flow',
    issue: '/auth/forgot-password and /onboarding/setup both rendered the same static Sign In form.',
    resolution: 'Implemented dedicated Forgot Password reset feedback and an interactive Onboarding Setup step (Workspace, Role, Geographic Scope).',
    status: 'Fixed',
  },
  {
    id: 'aud-4',
    area: 'Stubbed Modules & State',
    issue: 'Non-student pages shared one static 4-row table; session/workspace/quest actions did not update state.',
    resolution: 'Replaced hardcoded stubs with Zustand + TanStack Query connected workflows, live filters, and persistent session/scope state.',
    status: 'Fixed',
  },
  {
    id: 'aud-5',
    area: 'Accessibility & Language',
    issue: 'No multilingual switcher or keyboard navigation in Command Palette.',
    resolution: 'Added EN/HI/OR i18n dictionary, ↑/↓/↵ keyboard navigation in ⌘K, and A4 print stylesheet.',
    status: 'Fixed',
  },
]

export const PHASE2_CHECKLIST: Phase2ChecklistItem[] = [
  {
    step: 'Step 1',
    title: 'Audit & Fix Existing Implementation',
    status: 'Complete',
    details: 'Public routes, auth/onboarding, URL-role sync, command palette keyboard nav, and interactive quests fixed.',
    route: '/app/department/implementation-checklist',
  },
  {
    step: 'Step 2',
    title: 'Centralized Geographic & Institutional Masters',
    status: 'Complete',
    details: 'State → District → Block geographic hierarchy, school categories, and management types.',
    route: '/app/department/settings/master-management',
  },
  {
    step: 'Step 3',
    title: 'Centralized Master Management',
    status: 'Complete',
    details: '9 master categories with CRUD, parent-child links, dependency validation, import/export preview, and activity history.',
    route: '/app/department/settings/master-management',
  },
  {
    step: 'Step 4',
    title: 'Government Role & Scope Management',
    status: 'Complete',
    details: '10 government roles added with configurable geographic, institutional, academic, and module permission matrices.',
    route: '/app/department/role-management',
  },
  {
    step: 'Step 5',
    title: 'School Registry & 8-Tab Dossier',
    status: 'Complete',
    details: 'UDISE+ validated school registry with infrastructure, devices, readiness, and 8-tab School Dossier.',
    route: '/app/department/school-registry',
  },
  {
    step: 'Step 6',
    title: 'Government Programme Management',
    status: 'Complete',
    details: 'Programme creation, geo & school selection, milestones, readiness, monitoring, issues, interventions, and reports.',
    route: '/app/department/programmes',
  },
  {
    step: 'Step 7',
    title: '11 Government Operational Modules',
    status: 'Complete',
    details: 'Training, Devices, Readiness, Field Monitoring, Grievances, Helpdesk, Circulars, Approvals, Data Quality, Bulk Import, Audit Trails.',
    route: '/app/department/school-readiness',
  },
  {
    step: 'Step 8',
    title: 'State / District / Block / School Dashboards',
    status: 'Complete',
    details: 'Interactive scope drill-down (State → District → Block → Cluster → School) across all 9 government MIS indicators.',
    route: '/app/department/dashboard',
  },
  {
    step: 'Step 9',
    title: 'Configurable MIS Report Center',
    status: 'Complete',
    details: '12 government MIS reports with dynamic filters, charts, A4 printable layout, simulated PDF, and CSV/Excel exports.',
    route: '/app/department/mis-reports',
  },
  {
    step: 'Step 10',
    title: 'Architecture, i18n & Service Contracts',
    status: 'Complete',
    details: 'React 19 + TS + Vite + Tailwind + Zustand + TanStack Query + Node/Express/Prisma-ready service interfaces.',
    route: '/app/department/implementation-checklist',
  },
]

export const ROUTE_INVENTORY: RouteInventoryItem[] = [
  { path: '/', area: 'Public', description: 'SIOS Odisha Portal Landing Page', access: 'Public' },
  { path: '/product', area: 'Public', description: 'Platform Pillars & Architecture Overview', access: 'Public' },
  { path: '/features', area: 'Public', description: 'PAL, Responsible AI & Government MIS Features', access: 'Public' },
  { path: '/solutions', area: 'Public', description: 'Role-Based Solutions (Student to State Dept)', access: 'Public' },
  { path: '/how-it-works', area: 'Public', description: '4-Stage Evidence-to-Mastery Flow', access: 'Public' },
  { path: '/pricing', area: 'Public', description: 'State & Institutional Deployment Tiers', access: 'Public' },
  { path: '/resources', area: 'Public', description: 'Implementation Guides & Policy Briefs', access: 'Public' },
  { path: '/about', area: 'Public', description: 'SIOS Odisha Mission & Inclusive Learning Principles', access: 'Public' },
  { path: '/contact', area: 'Public', description: 'Department Contact & Support Channels', access: 'Public' },
  { path: '/demo', area: 'Public', description: 'Interactive Government & School Demo Launcher', access: 'Public' },
  { path: '/privacy', area: 'Public', description: 'Privacy-by-Design & Zero-PII Prototype Policy', access: 'Public' },
  { path: '/terms', area: 'Public', description: 'Preview Terms of Use', access: 'Public' },
  { path: '/auth/login', area: 'Auth', description: 'Simulated Sign In + Quick Role Launcher', access: 'Public' },
  { path: '/auth/signup', area: 'Auth', description: 'Simulated Account Registration', access: 'Public' },
  { path: '/auth/forgot-password', area: 'Auth', description: 'Simulated Password Reset Flow', access: 'Public' },
  { path: '/onboarding/setup', area: 'Onboarding', description: 'Workspace, Role & Geographic Scope Setup', access: 'Authenticated Preview' },
  { path: '/app/student/dashboard', area: 'Student PAL', description: 'Student Flow Dashboard with Interactive Quests', access: 'Student' },
  { path: '/app/teacher/dashboard', area: 'Teacher', description: 'Classroom Analytics & Interventions', access: 'Teacher' },
  { path: '/app/department/dashboard', area: 'Gov Dashboard', description: 'Scope Drill-Down Command Center (State → School)', access: 'Gov Roles' },
  { path: '/app/department/settings/master-management', area: 'Masters', description: 'Centralized Master Registries with Dependency Checks', access: 'Admin / MIS / Academic' },
  { path: '/app/department/role-management', area: 'Roles', description: 'Government Role & Scope Access Matrix', access: 'State Nodal / Super Admin' },
  { path: '/app/department/school-registry', area: 'Schools', description: 'UDISE+ School Registry & 8-Tab School Dossier', access: 'Gov & School Roles' },
  { path: '/app/department/programmes', area: 'Programmes', description: 'Programme Lifecycle, Coverage, Milestones & Issues', access: 'Gov & Academic Roles' },
  { path: '/app/department/teacher-training', area: 'Operations', description: 'DIET & Block Teacher Training Management', access: 'Trainer / Nodal' },
  { path: '/app/department/device-management', area: 'Operations', description: 'Learning Device Inventory & Repair Tracking', access: 'Block / MIS / Helpdesk' },
  { path: '/app/department/school-readiness', area: 'Operations', description: '6-Pillar School Readiness Assessment & Sign-off', access: 'Field / Nodal / School' },
  { path: '/app/department/field-monitoring', area: 'Operations', description: 'CRC / District Field Visit Logs & Action Items', access: 'Field / Cluster / Nodal' },
  { path: '/app/department/grievance-management', area: 'Operations', description: 'Institutional Grievance Redressal & SLA Tracking', access: 'Helpdesk / Nodal' },
  { path: '/app/department/helpdesk', area: 'Operations', description: 'Department Support Ticket Queue', access: 'Helpdesk / All' },
  { path: '/app/department/circular-management', area: 'Operations', description: 'Official Circulars & School Acknowledgment Tracking', access: 'Nodal / School' },
  { path: '/app/department/approval-workflows', area: 'Operations', description: 'Multi-Module Approval Queue with Audit Logging', access: 'Nodal / Auditor / Principal' },
  { path: '/app/department/data-quality', area: 'Operations', description: 'Automated MIS Validation Rules & Remediation', access: 'MIS / Auditor' },
  { path: '/app/department/bulk-data-import', area: 'Operations', description: '4-Step CSV Validation & Bulk Import Pipeline', access: 'MIS / Nodal' },
  { path: '/app/department/audit-trails', area: 'Compliance', description: 'Immutable-Style Governance Audit Log', access: 'Auditor / Nodal' },
  { path: '/app/department/mis-reports', area: 'Reports', description: '12 MIS Reports + A4 Printable & CSV/PDF Exports', access: 'All Gov Roles' },
  { path: '/app/department/implementation-checklist', area: 'Architecture', description: 'Audit Findings, Phase 2 Checklist & Route Inventory', access: 'All Roles' },
]
