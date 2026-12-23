-- ============================================================================
-- SIOS ODISHA - NEW UNIFIED DATABASE SCHEMA (PostgreSQL 16+)
-- Task ID: SIOS-001 (RFP Analysis & Functional Requirement Finalisation)
-- Scope: Directorate of SIOS, Odisha (30 Districts, 344 Centres, 2,00,000 Users)
-- Compliance: DPDP Act 2023, IT Act 2000, OCAC SDC Hosting, ISO 27001
-- Note: Standalone new schema; does NOT modify existing BE/prisma/schema.prisma
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ENUMS
-- ============================================================================

CREATE TYPE user_status_enum AS ENUM (
  'PENDING_VERIFICATION',
  'ACTIVE',
  'SUSPENDED',
  'LOCKED',
  'ARCHIVED'
);

CREATE TYPE record_status_enum AS ENUM (
  'ACTIVE',
  'INACTIVE',
  'ARCHIVED',
  'DRAFT'
);

CREATE TYPE geo_level_enum AS ENUM (
  'STATE',
  'DISTRICT',
  'BLOCK',
  'CLUSTER',
  'CENTRE'
);

CREATE TYPE permission_action_enum AS ENUM (
  'VIEW',
  'ADD',
  'CREATE',
  'EDIT',
  'DELETE',
  'APPROVE',
  'REJECT',
  'PUBLISH',
  'ASSIGN',
  'EXPORT',
  'MANAGE'
);

CREATE TYPE document_type_enum AS ENUM (
  'AADHAAR',
  'PAN',
  'VOTER_ID',
  'DRIVING_LICENSE',
  'CLASS_4_TC',
  'MLC_UNDERTAKING',
  'PARENT_REQUEST_WITH_ID',
  'UDISE',
  'APAAR',
  'STATE_STUDENT_REGISTRY',
  'OTHER_GOVT_ID'
);

CREATE TYPE enrolment_status_enum AS ENUM (
  'DRAFT',
  'SUBMITTED',
  'UNDER_VERIFICATION',
  'REVISION_REQUESTED',
  'VERIFIED_USID_ISSUED',
  'BSE_MAPPED',
  'REJECTED'
);

CREATE TYPE content_stage_enum AS ENUM (
  'STORYBOARD',
  'SCRIPTING',
  'CONTENT_DRAFT',
  'FINAL_CONTENT',
  'PUBLISHED'
);

CREATE TYPE approval_decision_enum AS ENUM (
  'PENDING',
  'APPROVED',
  'CHANGES_REQUESTED',
  'REJECTED'
);

CREATE TYPE media_type_enum AS ENUM (
  'VIDEO_2D_ANIMATION',
  'VIDEO_3D_ANIMATION',
  'VIDEO_TLM',
  'VIDEO_ACTIVITY',
  'VIDEO_EXPERIENTIAL',
  'AUDIOBOOK_NARRATOR',
  'AUDIOBOOK_PLAY',
  'TEXT_PDF_EPUB',
  'INTERACTIVE_HTML_JAVA',
  'LEARNING_GAME_SIMULATION',
  'IMAGE_GRAPHIC',
  'SPREADSHEET',
  'ASSESSMENT_CHECK'
);

CREATE TYPE ticket_channel_enum AS ENUM (
  'WEB_PORTAL',
  'MOBILE_APP',
  'EMAIL',
  'PHONE',
  'SMS',
  'WHATSAPP',
  'CHATBOT'
);

CREATE TYPE ticket_category_enum AS ENUM (
  'SOFTWARE',
  'HARDWARE',
  'CONTENT',
  'ENROLMENT_USID',
  'BSE_MAPPING',
  'ACCESS_ACCOUNT',
  'GRIEVANCE'
);

CREATE TYPE ticket_severity_enum AS ENUM (
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL'
);

CREATE TYPE escalation_level_enum AS ENUM (
  'L1_HELPDESK',
  'L2_FUNCTIONAL',
  'L3_TECHNICAL'
);

CREATE TYPE ticket_status_enum AS ENUM (
  'OPEN',
  'IN_PROGRESS',
  'ESCALATED',
  'PENDING_USER',
  'RESOLVED',
  'CLOSED'
);

CREATE TYPE resolution_mode_enum AS ENUM (
  'REMOTE',
  'ON_GROUND',
  'OEM_VENDOR'
);

CREATE TYPE integration_provider_enum AS ENUM (
  'BSE_ODISHA',
  'VSK_ODISHA',
  'SMS_GATEWAY_DND',
  'WHATSAPP_BUSINESS',
  'EMAIL_SMTP',
  'SOAP_STATE_PORTAL'
);

CREATE TYPE sync_status_enum AS ENUM (
  'QUEUED',
  'IN_PROGRESS',
  'SUCCESS',
  'FAILED',
  'RETRYING'
);

-- ============================================================================
-- 2. ADMINISTRATIVE HIERARCHY & 344 SIOS CENTRES (30 DISTRICTS)
-- ============================================================================

CREATE TABLE geo_states (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        VARCHAR(16) NOT NULL UNIQUE,
  name_en     VARCHAR(120) NOT NULL,
  name_or     VARCHAR(120),
  status      record_status_enum NOT NULL DEFAULT 'ACTIVE',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE geo_districts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state_id    UUID NOT NULL REFERENCES geo_states(id) ON DELETE RESTRICT,
  code        VARCHAR(24) NOT NULL UNIQUE,
  name_en     VARCHAR(120) NOT NULL,
  name_or     VARCHAR(120),
  status      record_status_enum NOT NULL DEFAULT 'ACTIVE',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE geo_blocks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id UUID NOT NULL REFERENCES geo_districts(id) ON DELETE RESTRICT,
  code        VARCHAR(24) NOT NULL UNIQUE,
  name_en     VARCHAR(120) NOT NULL,
  name_or     VARCHAR(120),
  status      record_status_enum NOT NULL DEFAULT 'ACTIVE',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sios_centres (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  centre_code         VARCHAR(32) NOT NULL UNIQUE,
  udise_code          VARCHAR(32) UNIQUE,
  name_en             VARCHAR(200) NOT NULL,
  name_or             VARCHAR(200),
  state_id            UUID NOT NULL REFERENCES geo_states(id) ON DELETE RESTRICT,
  district_id         UUID NOT NULL REFERENCES geo_districts(id) ON DELETE RESTRICT,
  block_id            UUID NOT NULL REFERENCES geo_blocks(id) ON DELETE RESTRICT,
  address             TEXT,
  headmaster_name     VARCHAR(150),
  headmaster_phone_enc TEXT,
  headmaster_email    VARCHAR(150),
  has_hard_drive_pack BOOLEAN NOT NULL DEFAULT FALSE,
  hard_drive_synced_at TIMESTAMPTZ,
  readiness_status    VARCHAR(32) NOT NULL DEFAULT 'PARTIALLY_READY',
  status              record_status_enum NOT NULL DEFAULT 'ACTIVE',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sios_centres_geo ON sios_centres(district_id, block_id, status);

-- ============================================================================
-- 3. IDENTITY, 13-ROLE RBAC, SECURITY & DPDP ACT 2023 COMPLIANCE
-- ============================================================================

CREATE TABLE users (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username              VARCHAR(100) UNIQUE,
  email                 VARCHAR(254) UNIQUE,
  mobile_hash           VARCHAR(128) UNIQUE,
  mobile_encrypted      TEXT,
  password_hash         TEXT NOT NULL,
  password_history      JSONB NOT NULL DEFAULT '[]'::jsonb,
  password_changed_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  password_expires_at   TIMESTAMPTZ,
  must_change_password  BOOLEAN NOT NULL DEFAULT FALSE,
  failed_login_attempts INT NOT NULL DEFAULT 0,
  locked_until          TIMESTAMPTZ,
  mfa_enabled           BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret_encrypted  TEXT,
  status                user_status_enum NOT NULL DEFAULT 'PENDING_VERIFICATION',
  last_login_at         TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_profiles (
  user_id             UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  first_name          VARCHAR(100) NOT NULL,
  last_name           VARCHAR(100) NOT NULL,
  display_name        VARCHAR(200) NOT NULL,
  unique_staff_id     VARCHAR(40) UNIQUE, -- Unique ID for teachers/officers per RFP Sec A.4.3
  designation         VARCHAR(120),
  preferred_language  VARCHAR(8) NOT NULL DEFAULT 'or', -- 'or', 'en', 'hi'
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE roles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        VARCHAR(40) NOT NULL UNIQUE, -- 13 canonical SIOS roles
  name        VARCHAR(120) NOT NULL,
  category    VARCHAR(32) NOT NULL, -- LEARNER, CENTRE, TEACHER, GOVT, ACADEMIC, SUPPORT, PLATFORM
  description TEXT,
  is_system   BOOLEAN NOT NULL DEFAULT TRUE,
  status      record_status_enum NOT NULL DEFAULT 'ACTIVE',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module      VARCHAR(48) NOT NULL,
  screen_code VARCHAR(64) NOT NULL DEFAULT '*',
  action      permission_action_enum NOT NULL,
  code        VARCHAR(120) NOT NULL UNIQUE,
  description TEXT,
  UNIQUE(module, screen_code, action)
);

CREATE TABLE role_permissions (
  role_id       UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE user_role_assignments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id         UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  geo_level       geo_level_enum NOT NULL,
  state_id        UUID REFERENCES geo_states(id),
  district_id     UUID REFERENCES geo_districts(id),
  block_id        UUID REFERENCES geo_blocks(id),
  centre_id       UUID REFERENCES sios_centres(id),
  is_primary      BOOLEAN NOT NULL DEFAULT FALSE,
  effective_from  TIMESTAMPTZ NOT NULL DEFAULT now(),
  effective_to    TIMESTAMPTZ,
  assigned_by     UUID REFERENCES users(id),
  status          record_status_enum NOT NULL DEFAULT 'ACTIVE',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_roles_active ON user_role_assignments(user_id, status);

CREATE TABLE user_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash    VARCHAR(128) NOT NULL UNIQUE,
  ip_address    INET,
  user_agent    TEXT,
  expires_at    TIMESTAMPTZ NOT NULL,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE dpdp_consent_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_version VARCHAR(32) NOT NULL,
  purpose         VARCHAR(120) NOT NULL,
  granted         BOOLEAN NOT NULL,
  ip_address      INET,
  granted_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  withdrawn_at    TIMESTAMPTZ
);

-- External device whitelist (RFP Sec A.4.7: No data copied to external device without SIOS approval)
CREATE TABLE approved_external_devices (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  centre_id         UUID REFERENCES sios_centres(id),
  device_serial     VARCHAR(120) NOT NULL UNIQUE,
  device_type       VARCHAR(48) NOT NULL, -- HARD_DRIVE, PEN_DRIVE, TABLET
  approved_by       UUID NOT NULL REFERENCES users(id),
  approval_order_no VARCHAR(80) NOT NULL,
  valid_from        TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_until       TIMESTAMPTZ,
  status            record_status_enum NOT NULL DEFAULT 'ACTIVE',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE system_audit_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id),
  active_role   VARCHAR(40),
  module        VARCHAR(48) NOT NULL,
  action        VARCHAR(80) NOT NULL,
  entity_type   VARCHAR(64),
  entity_id     VARCHAR(128),
  ip_address    INET,
  metadata      JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_time ON system_audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_module ON system_audit_logs(module, action);

-- ============================================================================
-- 4. STUDENT REGISTRATION, DOCUMENT VERIFICATION, USID & BSE MAPPING
-- ============================================================================

CREATE TABLE student_enrolments (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  centre_id             UUID NOT NULL REFERENCES sios_centres(id) ON DELETE RESTRICT,
  academic_year         VARCHAR(16) NOT NULL DEFAULT '2026-27',
  applicant_name        VARCHAR(200) NOT NULL,
  dob_encrypted         TEXT NOT NULL,
  gender                VARCHAR(24),
  guardian_name         VARCHAR(200),
  guardian_phone_enc    TEXT,
  usid                  VARCHAR(32) UNIQUE, -- Generated on verification
  usid_issued_at        TIMESTAMPTZ,
  bse_roll_no           VARCHAR(32) UNIQUE, -- Mapped post-USID
  bse_mapped_at         TIMESTAMPTZ,
  bse_mapped_by         UUID REFERENCES users(id),
  status                enrolment_status_enum NOT NULL DEFAULT 'SUBMITTED',
  verified_by           UUID REFERENCES users(id),
  verified_at           TIMESTAMPTZ,
  rejection_reason      TEXT,
  submitted_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_enrolments_centre_status ON student_enrolments(centre_id, status);

CREATE TABLE enrolment_documents (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrolment_id      UUID NOT NULL REFERENCES student_enrolments(id) ON DELETE CASCADE,
  document_type     document_type_enum NOT NULL,
  document_ref_enc  TEXT NOT NULL, -- Encrypted Aadhaar/PAN/TC/UDISE/APAAR ref
  document_ref_mask VARCHAR(64),   -- Masked display e.g. XXXX-XXXX-1234
  file_object_key   TEXT NOT NULL, -- Encrypted object storage path at OCAC SDC
  file_mime_type    VARCHAR(64) NOT NULL,
  pkcs_signature    TEXT,          -- PKCS digital signature verification
  is_parent_id      BOOLEAN NOT NULL DEFAULT FALSE,
  verified_status   approval_decision_enum NOT NULL DEFAULT 'PENDING',
  verified_by       UUID REFERENCES users(id),
  verified_at       TIMESTAMPTZ,
  remarks           TEXT,
  uploaded_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE teacher_registrations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  centre_id         UUID NOT NULL REFERENCES sios_centres(id) ON DELETE RESTRICT,
  teacher_uid       VARCHAR(32) NOT NULL UNIQUE,
  id_proof_type     document_type_enum NOT NULL,
  id_proof_ref_enc  TEXT NOT NULL,
  udise_teacher_code VARCHAR(32),
  subjects_taught   JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_by       UUID REFERENCES users(id),
  verified_at       TIMESTAMPTZ,
  status            record_status_enum NOT NULL DEFAULT 'ACTIVE',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 5. GRADE 10 E-CONTENT REPOSITORY & 4-STAGE APPROVAL WORKFLOW (300 LESSONS)
-- ============================================================================

CREATE TABLE subjects (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code          VARCHAR(32) NOT NULL UNIQUE,
  name_en       VARCHAR(120) NOT NULL,
  name_or       VARCHAR(120),
  target_lessons INT NOT NULL, -- Sums to 300 per RFP Sec B.3
  is_buffer     BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order    INT NOT NULL DEFAULT 0
);

CREATE TABLE lessons (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id          UUID NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  chapter_number      INT NOT NULL,
  title_en            VARCHAR(250) NOT NULL,
  title_or            VARCHAR(250),
  learning_outcome_code VARCHAR(64) NOT NULL,
  learning_outcome_desc TEXT NOT NULL,
  primary_language    VARCHAR(16) NOT NULL DEFAULT 'or', -- or, en, hi, sa
  total_duration_mins INT NOT NULL CHECK (total_duration_mins <= 30),
  tripartite_intro    TEXT, -- Introduction (day-to-day application)
  tripartite_explain  TEXT, -- Explanation (examples + misconceptions)
  has_isl_interpreter BOOLEAN NOT NULL DEFAULT TRUE,
  has_captions        BOOLEAN NOT NULL DEFAULT TRUE,
  current_stage       content_stage_enum NOT NULL DEFAULT 'STORYBOARD',
  approval_cert_no    VARCHAR(64),
  published_at        TIMESTAMPTZ,
  created_by          UUID REFERENCES users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Bifurcated short video/content chunks (5, 10, 15, 20 mins) + formats
CREATE TABLE lesson_assets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id       UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  chunk_order     INT NOT NULL DEFAULT 1,
  chunk_duration_mins INT CHECK (chunk_duration_mins IN (5, 10, 15, 20)),
  media_type      media_type_enum NOT NULL,
  file_format     VARCHAR(24) NOT NULL, -- MP4, ePUB, PDF, HTML, MP3, etc.
  raw_file_key    TEXT,                 -- Editable source file for SIOS ownership
  final_file_key  TEXT NOT NULL,        -- Published learner-ready file
  file_size_bytes BIGINT,
  offline_ready   BOOLEAN NOT NULL DEFAULT TRUE,
  low_ram_compat  BOOLEAN NOT NULL DEFAULT TRUE, -- <2GB RAM compatible
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4-Stage Review: Storyboarding (3d SLA) -> Scripting -> Content Draft (4d SLA) -> Final Content (Written Approval)
CREATE TABLE content_stage_reviews (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id         UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  stage             content_stage_enum NOT NULL,
  submitted_by      UUID NOT NULL REFERENCES users(id),
  submitted_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  sla_due_at        TIMESTAMPTZ NOT NULL,
  reviewer_id       UUID REFERENCES users(id),
  committee_name    VARCHAR(120) DEFAULT 'SIOS/BSE Special Committee',
  decision          approval_decision_enum NOT NULL DEFAULT 'PENDING',
  written_approval_ref VARCHAR(100), -- Mandatory for FINAL_CONTENT
  feedback_notes    TEXT,
  reviewed_at       TIMESTAMPTZ
);

-- ============================================================================
-- 6. LMS: TIMETABLING, ATTENDANCE, ASSIGNMENTS, ASSESSMENTS & AUTO-GRADING
-- ============================================================================

CREATE TABLE classroom_timetables (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  centre_id   UUID NOT NULL REFERENCES sios_centres(id) ON DELETE CASCADE,
  teacher_id  UUID NOT NULL REFERENCES users(id),
  subject_id  UUID NOT NULL REFERENCES subjects(id),
  lesson_id   UUID REFERENCES lessons(id),
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL,
  mode        VARCHAR(24) NOT NULL DEFAULT 'BLENDED' -- BLENDED, SELF_PACED
);

CREATE TABLE learner_attendance (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrolment_id UUID NOT NULL REFERENCES student_enrolments(id) ON DELETE CASCADE,
  centre_id   UUID NOT NULL REFERENCES sios_centres(id) ON DELETE CASCADE,
  lesson_id   UUID REFERENCES lessons(id),
  session_date DATE NOT NULL,
  status      VARCHAR(24) NOT NULL DEFAULT 'PRESENT', -- PRESENT, ABSENT, LATE
  marked_by   UUID NOT NULL REFERENCES users(id),
  marked_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(enrolment_id, lesson_id, session_date)
);

CREATE TABLE learner_lesson_progress (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrolment_id      UUID NOT NULL REFERENCES student_enrolments(id) ON DELETE CASCADE,
  lesson_id         UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  progress_pct      SMALLINT NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  last_position_sec INT NOT NULL DEFAULT 0,
  offline_synced    BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at      TIMESTAMPTZ,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(enrolment_id, lesson_id)
);

CREATE TABLE assessments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id      UUID NOT NULL REFERENCES subjects(id),
  lesson_id       UUID REFERENCES lessons(id),
  title           VARCHAR(200) NOT NULL,
  assessment_type VARCHAR(32) NOT NULL, -- ASSIGNMENT, QUIZ, CHECK_FOR_UNDERSTANDING, SUMMATIVE
  bloom_level     VARCHAR(48),
  total_marks     NUMERIC(6,2) NOT NULL DEFAULT 100,
  auto_grade      BOOLEAN NOT NULL DEFAULT TRUE,
  due_at          TIMESTAMPTZ,
  created_by      UUID NOT NULL REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE assessment_questions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id   UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  question_order  INT NOT NULL,
  question_type   VARCHAR(32) NOT NULL, -- MCQ, TRUE_FALSE, SHORT_ANSWER, FILE_UPLOAD
  prompt_en       TEXT NOT NULL,
  prompt_or       TEXT,
  options_json    JSONB,
  correct_answer  JSONB,
  scaffolding_hints JSONB NOT NULL DEFAULT '[]'::jsonb, -- Progressive hints per Annexure IV
  explanation_fb  TEXT,                                   -- Explanatory feedback
  marks           NUMERIC(5,2) NOT NULL DEFAULT 1
);

CREATE TABLE assessment_submissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id   UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  enrolment_id    UUID NOT NULL REFERENCES student_enrolments(id) ON DELETE CASCADE,
  responses_json  JSONB NOT NULL,
  auto_score      NUMERIC(6,2),
  teacher_score   NUMERIC(6,2),
  final_score     NUMERIC(6,2),
  feedback_text   TEXT,
  graded_by       UUID REFERENCES users(id),
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  graded_at       TIMESTAMPTZ
);

-- ============================================================================
-- 7. COMMUNICATION, AI CHATBOT & WHATSAPP BOT
-- ============================================================================

CREATE TABLE announcements (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       VARCHAR(200) NOT NULL,
  body        TEXT NOT NULL,
  audience    VARCHAR(64) NOT NULL, -- ALL, LEARNERS, CENTRES, TEACHERS, DISTRICT
  district_id UUID REFERENCES geo_districts(id),
  published_by UUID NOT NULL REFERENCES users(id),
  published_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE discussion_threads (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id  UUID REFERENCES subjects(id),
  centre_id   UUID REFERENCES sios_centres(id),
  title       VARCHAR(200) NOT NULL,
  body        TEXT NOT NULL,
  author_id   UUID NOT NULL REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE discussion_replies (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id   UUID NOT NULL REFERENCES discussion_threads(id) ON DELETE CASCADE,
  author_id   UUID NOT NULL REFERENCES users(id),
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE chatbot_sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES users(id),
  channel     VARCHAR(24) NOT NULL, -- APP_CHATBOT, WEB_CHATBOT, WHATSAPP
  external_wa_id VARCHAR(64),
  language    VARCHAR(8) NOT NULL DEFAULT 'or',
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_msg_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE chatbot_messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID NOT NULL REFERENCES chatbot_sessions(id) ON DELETE CASCADE,
  sender      VARCHAR(16) NOT NULL, -- USER, BOT
  message_text TEXT NOT NULL,
  intent      VARCHAR(64),          -- CONTENT_SEARCH, FAQ, ASSESSMENT_Q, UPDATE
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 8. CENTRALISED HELPDESK, GRIEVANCE REDRESSAL & SLA MONITORING
-- ============================================================================

CREATE TABLE helpdesk_faqs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category    VARCHAR(64) NOT NULL,
  question_en TEXT NOT NULL,
  question_or TEXT,
  answer_en   TEXT NOT NULL,
  answer_or   TEXT,
  sort_order  INT NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE helpdesk_tickets (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_no         VARCHAR(32) NOT NULL UNIQUE,
  raised_by_user_id UUID REFERENCES users(id),
  centre_id         UUID REFERENCES sios_centres(id),
  district_id       UUID REFERENCES geo_districts(id),
  channel           ticket_channel_enum NOT NULL,
  category          ticket_category_enum NOT NULL,
  severity          ticket_severity_enum NOT NULL DEFAULT 'MEDIUM',
  escalation_level  escalation_level_enum NOT NULL DEFAULT 'L1_HELPDESK',
  assigned_to       UUID REFERENCES users(id),
  title             VARCHAR(250) NOT NULL,
  description       TEXT NOT NULL,
  status            ticket_status_enum NOT NULL DEFAULT 'OPEN',
  resolution_mode   resolution_mode_enum,
  repeat_flag       BOOLEAN NOT NULL DEFAULT FALSE,
  ack_due_at        TIMESTAMPTZ NOT NULL, -- 24 working hrs SLA
  acknowledged_at   TIMESTAMPTZ,
  sla_due_at        TIMESTAMPTZ NOT NULL, -- 2 working days (query) / 7 working days (grievance)
  resolved_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_helpdesk_geo_status ON helpdesk_tickets(district_id, centre_id, status);

CREATE TABLE ticket_stage_history (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id   UUID NOT NULL REFERENCES helpdesk_tickets(id) ON DELETE CASCADE,
  from_level  escalation_level_enum,
  to_level    escalation_level_enum NOT NULL,
  from_status ticket_status_enum,
  to_status   ticket_status_enum NOT NULL,
  actor_id    UUID REFERENCES users(id),
  notes       TEXT,
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 9. TEACHER TRAINING & SOP MANUALS (ANNUAL / BI-ANNUAL)
-- ============================================================================

CREATE TABLE teacher_training_batches (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title         VARCHAR(200) NOT NULL,
  training_type VARCHAR(32) NOT NULL, -- INDUCTION, ANNUAL, BI_ANNUAL_REFRESHER
  district_id   UUID REFERENCES geo_districts(id),
  trainer_id    UUID REFERENCES users(id),
  scheduled_on  TIMESTAMPTZ NOT NULL,
  sop_languages VARCHAR(32) NOT NULL DEFAULT 'or,en',
  status        VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED'
);

CREATE TABLE teacher_training_attendance (
  batch_id    UUID NOT NULL REFERENCES teacher_training_batches(id) ON DELETE CASCADE,
  teacher_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attended    BOOLEAN NOT NULL DEFAULT FALSE,
  marked_at   TIMESTAMPTZ,
  PRIMARY KEY (batch_id, teacher_id)
);

-- ============================================================================
-- 10. EXTERNAL INTEGRATIONS (VSK, BSE, DND-BYPASS SMS, WHATSAPP, SOAP)
-- ============================================================================

CREATE TABLE integration_sync_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider        integration_provider_enum NOT NULL,
  operation       VARCHAR(80) NOT NULL,
  direction       VARCHAR(16) NOT NULL, -- INBOUND, OUTBOUND
  correlation_id  VARCHAR(100),
  request_summary JSONB,
  response_code   INT,
  status          sync_status_enum NOT NULL,
  error_message   TEXT,
  executed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sms_dispatch_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_code   VARCHAR(48) NOT NULL,
  recipient_hash  VARCHAR(128) NOT NULL,
  dnd_bypass      BOOLEAN NOT NULL DEFAULT TRUE,
  provider_msg_id VARCHAR(120),
  status          sync_status_enum NOT NULL,
  dispatched_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 11. SEED DATA: 13 PROPOSED SIOS ROLES & 12+1 GRADE 10 SUBJECTS
-- ============================================================================

INSERT INTO roles (code, name, category, description) VALUES
  ('SUPER_ADMIN',        'Super Administrator',           'PLATFORM', 'Full platform governance, RBAC, DPDP 2023 security, OCAC SDC hosting & audit logs.'),
  ('STATE_DEPT_OFFICER', 'State Department Officer',      'GOVT',     'Statewide Directorate of SIOS oversight, VSK sync, external device approvals & MIS.'),
  ('DISTRICT_ADMIN',     'District Administrator',        'GOVT',     'District-level oversight (30 districts), centres, BSE roll mapping & district MIS.'),
  ('BLOCK_ADMIN',        'Block Administrator',           'GOVT',     'Block-level coordination of centres, readiness, attendance & escalations.'),
  ('CENTRE_ADMIN',       'SIOS Centre Administrator',     'CENTRE',   'Study centre operator (344 centres) verifying documents, issuing USID & managing centre.'),
  ('TEACHER',            'Teacher',                       'TEACHER',  'Classroom teacher managing blended lessons, timetabling, attendance & grading.'),
  ('STUDENT',            'Student',                       'LEARNER',  'Grade 10 learner accessing registration, LMS, attendance, assignments & chatbot.'),
  ('CONTENT_ADMIN',      'Content Administrator',         'ACADEMIC', 'Manages 300 Grade 10 Odia/ISL lessons, storyboards, scripts, drafts & raw assets.'),
  ('CONTENT_APPROVER',   'Content Reviewer/Approver',     'ACADEMIC', 'SIOS/BSE Special Committee approving storyboards, scripts, drafts & final content.'),
  ('ASSESSMENT_ADMIN',   'Assessment Administrator',      'ACADEMIC', 'Manages question banks, Bloom taxonomy assessments, scaffolding hints & auto-grading.'),
  ('HELPDESK_EXEC',      'Helpdesk Executive',            'SUPPORT',  'L1 multi-channel helpdesk (Web/Email/Phone/SMS) logging, triaging & resolving tickets.'),
  ('TECH_SUPPORT_ADMIN', 'Technical Support Administrator','SUPPORT', 'SIOS-based & central technical team handling L2 functional & L3 API/server escalations.'),
  ('SYSTEM_AUDITOR',     'System Auditor',                'AUDIT',    'Independent audit of immutable activity logs, permission changes, DPDP & SLA compliance.');

INSERT INTO subjects (code, name_en, target_lessons, is_buffer, sort_order) VALUES
  ('ODIA',      'Odia',                      36, FALSE, 1),
  ('ENGLISH',   'English',                   21, FALSE, 2),
  ('MATH',      'Math',                      42, FALSE, 3),
  ('HISTORY',   'History',                   12, FALSE, 4),
  ('GEOGRAPHY', 'Geography',                 12, FALSE, 5),
  ('SANSKRIT',  'Sanskrit',                  30, FALSE, 6),
  ('HINDI',     'Hindi',                     32, FALSE, 7),
  ('LIFE_SCI',  'Life Science',              21, FALSE, 8),
  ('PHY_SCI',   'Physical Science',          25, FALSE, 9),
  ('ICH',       'Indian Culture & Heritage', 12, FALSE, 10),
  ('PAINTING',  'Painting',                  10, FALSE, 11),
  ('HOME_SCI',  'Home Science',               7, FALSE, 12),
  ('BUFFER',    'Buffer Video Lessons',      40, TRUE,  13);

COMMIT;
