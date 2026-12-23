--
-- PostgreSQL database dump
--

\restrict bCtVtGjzfWJZsZdypR1Ix0irxzzflfhI3dwkuGqOYuTe3gVfIMpbdPQnnt9dyyq

-- Dumped from database version 15.17 (Homebrew)
-- Dumped by pg_dump version 15.17 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.user_sessions DROP CONSTRAINT IF EXISTS user_sessions_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_role_assignments DROP CONSTRAINT IF EXISTS user_role_assignments_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_role_assignments DROP CONSTRAINT IF EXISTS user_role_assignments_state_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_role_assignments DROP CONSTRAINT IF EXISTS user_role_assignments_role_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_role_assignments DROP CONSTRAINT IF EXISTS user_role_assignments_district_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_role_assignments DROP CONSTRAINT IF EXISTS user_role_assignments_centre_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_role_assignments DROP CONSTRAINT IF EXISTS user_role_assignments_block_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_role_assignments DROP CONSTRAINT IF EXISTS user_role_assignments_assigned_by_fkey;
ALTER TABLE IF EXISTS ONLY public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.ticket_stage_history DROP CONSTRAINT IF EXISTS ticket_stage_history_ticket_id_fkey;
ALTER TABLE IF EXISTS ONLY public.ticket_stage_history DROP CONSTRAINT IF EXISTS ticket_stage_history_actor_id_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher_training_batches DROP CONSTRAINT IF EXISTS teacher_training_batches_trainer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher_training_batches DROP CONSTRAINT IF EXISTS teacher_training_batches_district_id_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher_training_attendance DROP CONSTRAINT IF EXISTS teacher_training_attendance_teacher_id_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher_training_attendance DROP CONSTRAINT IF EXISTS teacher_training_attendance_batch_id_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher_registrations DROP CONSTRAINT IF EXISTS teacher_registrations_verified_by_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher_registrations DROP CONSTRAINT IF EXISTS teacher_registrations_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.teacher_registrations DROP CONSTRAINT IF EXISTS teacher_registrations_centre_id_fkey;
ALTER TABLE IF EXISTS ONLY public.system_audit_logs DROP CONSTRAINT IF EXISTS system_audit_logs_actor_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_enrolments DROP CONSTRAINT IF EXISTS student_enrolments_verified_by_fkey;
ALTER TABLE IF EXISTS ONLY public.student_enrolments DROP CONSTRAINT IF EXISTS student_enrolments_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_enrolments DROP CONSTRAINT IF EXISTS student_enrolments_centre_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_enrolments DROP CONSTRAINT IF EXISTS student_enrolments_bse_mapped_by_fkey;
ALTER TABLE IF EXISTS ONLY public.sios_centres DROP CONSTRAINT IF EXISTS sios_centres_state_id_fkey;
ALTER TABLE IF EXISTS ONLY public.sios_centres DROP CONSTRAINT IF EXISTS sios_centres_district_id_fkey;
ALTER TABLE IF EXISTS ONLY public.sios_centres DROP CONSTRAINT IF EXISTS sios_centres_block_id_fkey;
ALTER TABLE IF EXISTS ONLY public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_role_id_fkey;
ALTER TABLE IF EXISTS ONLY public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_permission_id_fkey;
ALTER TABLE IF EXISTS ONLY public.lessons DROP CONSTRAINT IF EXISTS lessons_subject_id_fkey;
ALTER TABLE IF EXISTS ONLY public.lessons DROP CONSTRAINT IF EXISTS lessons_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.lesson_assets DROP CONSTRAINT IF EXISTS lesson_assets_lesson_id_fkey;
ALTER TABLE IF EXISTS ONLY public.learner_lesson_progress DROP CONSTRAINT IF EXISTS learner_lesson_progress_lesson_id_fkey;
ALTER TABLE IF EXISTS ONLY public.learner_lesson_progress DROP CONSTRAINT IF EXISTS learner_lesson_progress_enrolment_id_fkey;
ALTER TABLE IF EXISTS ONLY public.learner_attendance DROP CONSTRAINT IF EXISTS learner_attendance_marked_by_fkey;
ALTER TABLE IF EXISTS ONLY public.learner_attendance DROP CONSTRAINT IF EXISTS learner_attendance_lesson_id_fkey;
ALTER TABLE IF EXISTS ONLY public.learner_attendance DROP CONSTRAINT IF EXISTS learner_attendance_enrolment_id_fkey;
ALTER TABLE IF EXISTS ONLY public.learner_attendance DROP CONSTRAINT IF EXISTS learner_attendance_centre_id_fkey;
ALTER TABLE IF EXISTS ONLY public.helpdesk_tickets DROP CONSTRAINT IF EXISTS helpdesk_tickets_raised_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.helpdesk_tickets DROP CONSTRAINT IF EXISTS helpdesk_tickets_district_id_fkey;
ALTER TABLE IF EXISTS ONLY public.helpdesk_tickets DROP CONSTRAINT IF EXISTS helpdesk_tickets_centre_id_fkey;
ALTER TABLE IF EXISTS ONLY public.helpdesk_tickets DROP CONSTRAINT IF EXISTS helpdesk_tickets_assigned_to_fkey;
ALTER TABLE IF EXISTS ONLY public.geo_districts DROP CONSTRAINT IF EXISTS geo_districts_state_id_fkey;
ALTER TABLE IF EXISTS ONLY public.geo_blocks DROP CONSTRAINT IF EXISTS geo_blocks_district_id_fkey;
ALTER TABLE IF EXISTS ONLY public.enrolment_documents DROP CONSTRAINT IF EXISTS enrolment_documents_verified_by_fkey;
ALTER TABLE IF EXISTS ONLY public.enrolment_documents DROP CONSTRAINT IF EXISTS enrolment_documents_enrolment_id_fkey;
ALTER TABLE IF EXISTS ONLY public.dpdp_consent_records DROP CONSTRAINT IF EXISTS dpdp_consent_records_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.discussion_threads DROP CONSTRAINT IF EXISTS discussion_threads_subject_id_fkey;
ALTER TABLE IF EXISTS ONLY public.discussion_threads DROP CONSTRAINT IF EXISTS discussion_threads_centre_id_fkey;
ALTER TABLE IF EXISTS ONLY public.discussion_threads DROP CONSTRAINT IF EXISTS discussion_threads_author_id_fkey;
ALTER TABLE IF EXISTS ONLY public.discussion_replies DROP CONSTRAINT IF EXISTS discussion_replies_thread_id_fkey;
ALTER TABLE IF EXISTS ONLY public.discussion_replies DROP CONSTRAINT IF EXISTS discussion_replies_author_id_fkey;
ALTER TABLE IF EXISTS ONLY public.content_stage_reviews DROP CONSTRAINT IF EXISTS content_stage_reviews_submitted_by_fkey;
ALTER TABLE IF EXISTS ONLY public.content_stage_reviews DROP CONSTRAINT IF EXISTS content_stage_reviews_reviewer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.content_stage_reviews DROP CONSTRAINT IF EXISTS content_stage_reviews_lesson_id_fkey;
ALTER TABLE IF EXISTS ONLY public.classroom_timetables DROP CONSTRAINT IF EXISTS classroom_timetables_teacher_id_fkey;
ALTER TABLE IF EXISTS ONLY public.classroom_timetables DROP CONSTRAINT IF EXISTS classroom_timetables_subject_id_fkey;
ALTER TABLE IF EXISTS ONLY public.classroom_timetables DROP CONSTRAINT IF EXISTS classroom_timetables_lesson_id_fkey;
ALTER TABLE IF EXISTS ONLY public.classroom_timetables DROP CONSTRAINT IF EXISTS classroom_timetables_centre_id_fkey;
ALTER TABLE IF EXISTS ONLY public.chatbot_sessions DROP CONSTRAINT IF EXISTS chatbot_sessions_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.chatbot_messages DROP CONSTRAINT IF EXISTS chatbot_messages_session_id_fkey;
ALTER TABLE IF EXISTS ONLY public.assessments DROP CONSTRAINT IF EXISTS assessments_subject_id_fkey;
ALTER TABLE IF EXISTS ONLY public.assessments DROP CONSTRAINT IF EXISTS assessments_lesson_id_fkey;
ALTER TABLE IF EXISTS ONLY public.assessments DROP CONSTRAINT IF EXISTS assessments_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.assessment_submissions DROP CONSTRAINT IF EXISTS assessment_submissions_graded_by_fkey;
ALTER TABLE IF EXISTS ONLY public.assessment_submissions DROP CONSTRAINT IF EXISTS assessment_submissions_enrolment_id_fkey;
ALTER TABLE IF EXISTS ONLY public.assessment_submissions DROP CONSTRAINT IF EXISTS assessment_submissions_assessment_id_fkey;
ALTER TABLE IF EXISTS ONLY public.assessment_questions DROP CONSTRAINT IF EXISTS assessment_questions_assessment_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approved_external_devices DROP CONSTRAINT IF EXISTS approved_external_devices_centre_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approved_external_devices DROP CONSTRAINT IF EXISTS approved_external_devices_approved_by_fkey;
ALTER TABLE IF EXISTS ONLY public.announcements DROP CONSTRAINT IF EXISTS announcements_published_by_fkey;
ALTER TABLE IF EXISTS ONLY public.announcements DROP CONSTRAINT IF EXISTS announcements_district_id_fkey;
DROP INDEX IF EXISTS public.idx_user_roles_active;
DROP INDEX IF EXISTS public.idx_sios_centres_geo;
DROP INDEX IF EXISTS public.idx_helpdesk_geo_status;
DROP INDEX IF EXISTS public.idx_enrolments_centre_status;
DROP INDEX IF EXISTS public.idx_audit_logs_time;
DROP INDEX IF EXISTS public.idx_audit_logs_module;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_username_key;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_mobile_hash_key;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_email_key;
ALTER TABLE IF EXISTS ONLY public.user_sessions DROP CONSTRAINT IF EXISTS user_sessions_token_hash_key;
ALTER TABLE IF EXISTS ONLY public.user_sessions DROP CONSTRAINT IF EXISTS user_sessions_pkey;
ALTER TABLE IF EXISTS ONLY public.user_role_assignments DROP CONSTRAINT IF EXISTS user_role_assignments_pkey;
ALTER TABLE IF EXISTS ONLY public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_unique_staff_id_key;
ALTER TABLE IF EXISTS ONLY public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_pkey;
ALTER TABLE IF EXISTS ONLY public.ticket_stage_history DROP CONSTRAINT IF EXISTS ticket_stage_history_pkey;
ALTER TABLE IF EXISTS ONLY public.teacher_training_batches DROP CONSTRAINT IF EXISTS teacher_training_batches_pkey;
ALTER TABLE IF EXISTS ONLY public.teacher_training_attendance DROP CONSTRAINT IF EXISTS teacher_training_attendance_pkey;
ALTER TABLE IF EXISTS ONLY public.teacher_registrations DROP CONSTRAINT IF EXISTS teacher_registrations_user_id_key;
ALTER TABLE IF EXISTS ONLY public.teacher_registrations DROP CONSTRAINT IF EXISTS teacher_registrations_teacher_uid_key;
ALTER TABLE IF EXISTS ONLY public.teacher_registrations DROP CONSTRAINT IF EXISTS teacher_registrations_pkey;
ALTER TABLE IF EXISTS ONLY public.system_audit_logs DROP CONSTRAINT IF EXISTS system_audit_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.subjects DROP CONSTRAINT IF EXISTS subjects_pkey;
ALTER TABLE IF EXISTS ONLY public.subjects DROP CONSTRAINT IF EXISTS subjects_code_key;
ALTER TABLE IF EXISTS ONLY public.student_enrolments DROP CONSTRAINT IF EXISTS student_enrolments_usid_key;
ALTER TABLE IF EXISTS ONLY public.student_enrolments DROP CONSTRAINT IF EXISTS student_enrolments_user_id_key;
ALTER TABLE IF EXISTS ONLY public.student_enrolments DROP CONSTRAINT IF EXISTS student_enrolments_pkey;
ALTER TABLE IF EXISTS ONLY public.student_enrolments DROP CONSTRAINT IF EXISTS student_enrolments_bse_roll_no_key;
ALTER TABLE IF EXISTS ONLY public.sms_dispatch_logs DROP CONSTRAINT IF EXISTS sms_dispatch_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.sios_centres DROP CONSTRAINT IF EXISTS sios_centres_udise_code_key;
ALTER TABLE IF EXISTS ONLY public.sios_centres DROP CONSTRAINT IF EXISTS sios_centres_pkey;
ALTER TABLE IF EXISTS ONLY public.sios_centres DROP CONSTRAINT IF EXISTS sios_centres_centre_code_key;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_pkey;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_code_key;
ALTER TABLE IF EXISTS ONLY public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_pkey;
ALTER TABLE IF EXISTS ONLY public.permissions DROP CONSTRAINT IF EXISTS permissions_pkey;
ALTER TABLE IF EXISTS ONLY public.permissions DROP CONSTRAINT IF EXISTS permissions_module_screen_code_action_key;
ALTER TABLE IF EXISTS ONLY public.permissions DROP CONSTRAINT IF EXISTS permissions_code_key;
ALTER TABLE IF EXISTS ONLY public.lessons DROP CONSTRAINT IF EXISTS lessons_pkey;
ALTER TABLE IF EXISTS ONLY public.lesson_assets DROP CONSTRAINT IF EXISTS lesson_assets_pkey;
ALTER TABLE IF EXISTS ONLY public.learner_lesson_progress DROP CONSTRAINT IF EXISTS learner_lesson_progress_pkey;
ALTER TABLE IF EXISTS ONLY public.learner_lesson_progress DROP CONSTRAINT IF EXISTS learner_lesson_progress_enrolment_id_lesson_id_key;
ALTER TABLE IF EXISTS ONLY public.learner_attendance DROP CONSTRAINT IF EXISTS learner_attendance_pkey;
ALTER TABLE IF EXISTS ONLY public.learner_attendance DROP CONSTRAINT IF EXISTS learner_attendance_enrolment_id_lesson_id_session_date_key;
ALTER TABLE IF EXISTS ONLY public.integration_sync_logs DROP CONSTRAINT IF EXISTS integration_sync_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.helpdesk_tickets DROP CONSTRAINT IF EXISTS helpdesk_tickets_ticket_no_key;
ALTER TABLE IF EXISTS ONLY public.helpdesk_tickets DROP CONSTRAINT IF EXISTS helpdesk_tickets_pkey;
ALTER TABLE IF EXISTS ONLY public.helpdesk_faqs DROP CONSTRAINT IF EXISTS helpdesk_faqs_pkey;
ALTER TABLE IF EXISTS ONLY public.geo_states DROP CONSTRAINT IF EXISTS geo_states_pkey;
ALTER TABLE IF EXISTS ONLY public.geo_states DROP CONSTRAINT IF EXISTS geo_states_code_key;
ALTER TABLE IF EXISTS ONLY public.geo_districts DROP CONSTRAINT IF EXISTS geo_districts_pkey;
ALTER TABLE IF EXISTS ONLY public.geo_districts DROP CONSTRAINT IF EXISTS geo_districts_code_key;
ALTER TABLE IF EXISTS ONLY public.geo_blocks DROP CONSTRAINT IF EXISTS geo_blocks_pkey;
ALTER TABLE IF EXISTS ONLY public.geo_blocks DROP CONSTRAINT IF EXISTS geo_blocks_code_key;
ALTER TABLE IF EXISTS ONLY public.enrolment_documents DROP CONSTRAINT IF EXISTS enrolment_documents_pkey;
ALTER TABLE IF EXISTS ONLY public.dpdp_consent_records DROP CONSTRAINT IF EXISTS dpdp_consent_records_pkey;
ALTER TABLE IF EXISTS ONLY public.discussion_threads DROP CONSTRAINT IF EXISTS discussion_threads_pkey;
ALTER TABLE IF EXISTS ONLY public.discussion_replies DROP CONSTRAINT IF EXISTS discussion_replies_pkey;
ALTER TABLE IF EXISTS ONLY public.content_stage_reviews DROP CONSTRAINT IF EXISTS content_stage_reviews_pkey;
ALTER TABLE IF EXISTS ONLY public.classroom_timetables DROP CONSTRAINT IF EXISTS classroom_timetables_pkey;
ALTER TABLE IF EXISTS ONLY public.chatbot_sessions DROP CONSTRAINT IF EXISTS chatbot_sessions_pkey;
ALTER TABLE IF EXISTS ONLY public.chatbot_messages DROP CONSTRAINT IF EXISTS chatbot_messages_pkey;
ALTER TABLE IF EXISTS ONLY public.assessments DROP CONSTRAINT IF EXISTS assessments_pkey;
ALTER TABLE IF EXISTS ONLY public.assessment_submissions DROP CONSTRAINT IF EXISTS assessment_submissions_pkey;
ALTER TABLE IF EXISTS ONLY public.assessment_questions DROP CONSTRAINT IF EXISTS assessment_questions_pkey;
ALTER TABLE IF EXISTS ONLY public.approved_external_devices DROP CONSTRAINT IF EXISTS approved_external_devices_pkey;
ALTER TABLE IF EXISTS ONLY public.approved_external_devices DROP CONSTRAINT IF EXISTS approved_external_devices_device_serial_key;
ALTER TABLE IF EXISTS ONLY public.announcements DROP CONSTRAINT IF EXISTS announcements_pkey;
DROP TABLE IF EXISTS public.users;
DROP TABLE IF EXISTS public.user_sessions;
DROP TABLE IF EXISTS public.user_role_assignments;
DROP TABLE IF EXISTS public.user_profiles;
DROP TABLE IF EXISTS public.ticket_stage_history;
DROP TABLE IF EXISTS public.teacher_training_batches;
DROP TABLE IF EXISTS public.teacher_training_attendance;
DROP TABLE IF EXISTS public.teacher_registrations;
DROP TABLE IF EXISTS public.system_audit_logs;
DROP TABLE IF EXISTS public.subjects;
DROP TABLE IF EXISTS public.student_enrolments;
DROP TABLE IF EXISTS public.sms_dispatch_logs;
DROP TABLE IF EXISTS public.sios_centres;
DROP TABLE IF EXISTS public.roles;
DROP TABLE IF EXISTS public.role_permissions;
DROP TABLE IF EXISTS public.permissions;
DROP TABLE IF EXISTS public.lessons;
DROP TABLE IF EXISTS public.lesson_assets;
DROP TABLE IF EXISTS public.learner_lesson_progress;
DROP TABLE IF EXISTS public.learner_attendance;
DROP TABLE IF EXISTS public.integration_sync_logs;
DROP TABLE IF EXISTS public.helpdesk_tickets;
DROP TABLE IF EXISTS public.helpdesk_faqs;
DROP TABLE IF EXISTS public.geo_states;
DROP TABLE IF EXISTS public.geo_districts;
DROP TABLE IF EXISTS public.geo_blocks;
DROP TABLE IF EXISTS public.enrolment_documents;
DROP TABLE IF EXISTS public.dpdp_consent_records;
DROP TABLE IF EXISTS public.discussion_threads;
DROP TABLE IF EXISTS public.discussion_replies;
DROP TABLE IF EXISTS public.content_stage_reviews;
DROP TABLE IF EXISTS public.classroom_timetables;
DROP TABLE IF EXISTS public.chatbot_sessions;
DROP TABLE IF EXISTS public.chatbot_messages;
DROP TABLE IF EXISTS public.assessments;
DROP TABLE IF EXISTS public.assessment_submissions;
DROP TABLE IF EXISTS public.assessment_questions;
DROP TABLE IF EXISTS public.approved_external_devices;
DROP TABLE IF EXISTS public.announcements;
DROP TYPE IF EXISTS public.user_status_enum;
DROP TYPE IF EXISTS public.ticket_status_enum;
DROP TYPE IF EXISTS public.ticket_severity_enum;
DROP TYPE IF EXISTS public.ticket_channel_enum;
DROP TYPE IF EXISTS public.ticket_category_enum;
DROP TYPE IF EXISTS public.sync_status_enum;
DROP TYPE IF EXISTS public.resolution_mode_enum;
DROP TYPE IF EXISTS public.record_status_enum;
DROP TYPE IF EXISTS public.permission_action_enum;
DROP TYPE IF EXISTS public.media_type_enum;
DROP TYPE IF EXISTS public.integration_provider_enum;
DROP TYPE IF EXISTS public.geo_level_enum;
DROP TYPE IF EXISTS public.escalation_level_enum;
DROP TYPE IF EXISTS public.enrolment_status_enum;
DROP TYPE IF EXISTS public.document_type_enum;
DROP TYPE IF EXISTS public.content_stage_enum;
DROP TYPE IF EXISTS public.approval_decision_enum;
DROP EXTENSION IF EXISTS pgcrypto;
--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: approval_decision_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.approval_decision_enum AS ENUM (
    'PENDING',
    'APPROVED',
    'CHANGES_REQUESTED',
    'REJECTED'
);


ALTER TYPE public.approval_decision_enum OWNER TO harjot;

--
-- Name: content_stage_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.content_stage_enum AS ENUM (
    'STORYBOARD',
    'SCRIPTING',
    'CONTENT_DRAFT',
    'FINAL_CONTENT',
    'PUBLISHED'
);


ALTER TYPE public.content_stage_enum OWNER TO harjot;

--
-- Name: document_type_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.document_type_enum AS ENUM (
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


ALTER TYPE public.document_type_enum OWNER TO harjot;

--
-- Name: enrolment_status_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.enrolment_status_enum AS ENUM (
    'DRAFT',
    'SUBMITTED',
    'UNDER_VERIFICATION',
    'REVISION_REQUESTED',
    'VERIFIED_USID_ISSUED',
    'BSE_MAPPED',
    'REJECTED'
);


ALTER TYPE public.enrolment_status_enum OWNER TO harjot;

--
-- Name: escalation_level_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.escalation_level_enum AS ENUM (
    'L1_HELPDESK',
    'L2_FUNCTIONAL',
    'L3_TECHNICAL'
);


ALTER TYPE public.escalation_level_enum OWNER TO harjot;

--
-- Name: geo_level_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.geo_level_enum AS ENUM (
    'STATE',
    'DISTRICT',
    'BLOCK',
    'CLUSTER',
    'CENTRE'
);


ALTER TYPE public.geo_level_enum OWNER TO harjot;

--
-- Name: integration_provider_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.integration_provider_enum AS ENUM (
    'BSE_ODISHA',
    'VSK_ODISHA',
    'SMS_GATEWAY_DND',
    'WHATSAPP_BUSINESS',
    'EMAIL_SMTP',
    'SOAP_STATE_PORTAL'
);


ALTER TYPE public.integration_provider_enum OWNER TO harjot;

--
-- Name: media_type_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.media_type_enum AS ENUM (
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


ALTER TYPE public.media_type_enum OWNER TO harjot;

--
-- Name: permission_action_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.permission_action_enum AS ENUM (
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


ALTER TYPE public.permission_action_enum OWNER TO harjot;

--
-- Name: record_status_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.record_status_enum AS ENUM (
    'ACTIVE',
    'INACTIVE',
    'ARCHIVED',
    'DRAFT'
);


ALTER TYPE public.record_status_enum OWNER TO harjot;

--
-- Name: resolution_mode_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.resolution_mode_enum AS ENUM (
    'REMOTE',
    'ON_GROUND',
    'OEM_VENDOR'
);


ALTER TYPE public.resolution_mode_enum OWNER TO harjot;

--
-- Name: sync_status_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.sync_status_enum AS ENUM (
    'QUEUED',
    'IN_PROGRESS',
    'SUCCESS',
    'FAILED',
    'RETRYING'
);


ALTER TYPE public.sync_status_enum OWNER TO harjot;

--
-- Name: ticket_category_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.ticket_category_enum AS ENUM (
    'SOFTWARE',
    'HARDWARE',
    'CONTENT',
    'ENROLMENT_USID',
    'BSE_MAPPING',
    'ACCESS_ACCOUNT',
    'GRIEVANCE'
);


ALTER TYPE public.ticket_category_enum OWNER TO harjot;

--
-- Name: ticket_channel_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.ticket_channel_enum AS ENUM (
    'WEB_PORTAL',
    'MOBILE_APP',
    'EMAIL',
    'PHONE',
    'SMS',
    'WHATSAPP',
    'CHATBOT'
);


ALTER TYPE public.ticket_channel_enum OWNER TO harjot;

--
-- Name: ticket_severity_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.ticket_severity_enum AS ENUM (
    'LOW',
    'MEDIUM',
    'HIGH',
    'CRITICAL'
);


ALTER TYPE public.ticket_severity_enum OWNER TO harjot;

--
-- Name: ticket_status_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.ticket_status_enum AS ENUM (
    'OPEN',
    'IN_PROGRESS',
    'ESCALATED',
    'PENDING_USER',
    'RESOLVED',
    'CLOSED'
);


ALTER TYPE public.ticket_status_enum OWNER TO harjot;

--
-- Name: user_status_enum; Type: TYPE; Schema: public; Owner: harjot
--

CREATE TYPE public.user_status_enum AS ENUM (
    'PENDING_VERIFICATION',
    'ACTIVE',
    'SUSPENDED',
    'LOCKED',
    'ARCHIVED'
);


ALTER TYPE public.user_status_enum OWNER TO harjot;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: announcements; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(200) NOT NULL,
    body text NOT NULL,
    audience character varying(64) NOT NULL,
    district_id uuid,
    published_by uuid NOT NULL,
    published_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.announcements OWNER TO harjot;

--
-- Name: approved_external_devices; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.approved_external_devices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    centre_id uuid,
    device_serial character varying(120) NOT NULL,
    device_type character varying(48) NOT NULL,
    approved_by uuid NOT NULL,
    approval_order_no character varying(80) NOT NULL,
    valid_from timestamp with time zone DEFAULT now() NOT NULL,
    valid_until timestamp with time zone,
    status public.record_status_enum DEFAULT 'ACTIVE'::public.record_status_enum NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.approved_external_devices OWNER TO harjot;

--
-- Name: assessment_questions; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.assessment_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    assessment_id uuid NOT NULL,
    question_order integer NOT NULL,
    question_type character varying(32) NOT NULL,
    prompt_en text NOT NULL,
    prompt_or text,
    options_json jsonb,
    correct_answer jsonb,
    scaffolding_hints jsonb DEFAULT '[]'::jsonb NOT NULL,
    explanation_fb text,
    marks numeric(5,2) DEFAULT 1 NOT NULL
);


ALTER TABLE public.assessment_questions OWNER TO harjot;

--
-- Name: assessment_submissions; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.assessment_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    assessment_id uuid NOT NULL,
    enrolment_id uuid NOT NULL,
    responses_json jsonb NOT NULL,
    auto_score numeric(6,2),
    teacher_score numeric(6,2),
    final_score numeric(6,2),
    feedback_text text,
    graded_by uuid,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    graded_at timestamp with time zone
);


ALTER TABLE public.assessment_submissions OWNER TO harjot;

--
-- Name: assessments; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.assessments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    subject_id uuid NOT NULL,
    lesson_id uuid,
    title character varying(200) NOT NULL,
    assessment_type character varying(32) NOT NULL,
    bloom_level character varying(48),
    total_marks numeric(6,2) DEFAULT 100 NOT NULL,
    auto_grade boolean DEFAULT true NOT NULL,
    due_at timestamp with time zone,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.assessments OWNER TO harjot;

--
-- Name: chatbot_messages; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.chatbot_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    sender character varying(16) NOT NULL,
    message_text text NOT NULL,
    intent character varying(64),
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.chatbot_messages OWNER TO harjot;

--
-- Name: chatbot_sessions; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.chatbot_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    channel character varying(24) NOT NULL,
    external_wa_id character varying(64),
    language character varying(8) DEFAULT 'or'::character varying NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    last_msg_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.chatbot_sessions OWNER TO harjot;

--
-- Name: classroom_timetables; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.classroom_timetables (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    centre_id uuid NOT NULL,
    teacher_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    lesson_id uuid,
    day_of_week smallint NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    mode character varying(24) DEFAULT 'BLENDED'::character varying NOT NULL,
    CONSTRAINT classroom_timetables_day_of_week_check CHECK (((day_of_week >= 1) AND (day_of_week <= 7)))
);


ALTER TABLE public.classroom_timetables OWNER TO harjot;

--
-- Name: content_stage_reviews; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.content_stage_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    lesson_id uuid NOT NULL,
    stage public.content_stage_enum NOT NULL,
    submitted_by uuid NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    sla_due_at timestamp with time zone NOT NULL,
    reviewer_id uuid,
    committee_name character varying(120) DEFAULT 'SIOS/BSE Special Committee'::character varying,
    decision public.approval_decision_enum DEFAULT 'PENDING'::public.approval_decision_enum NOT NULL,
    written_approval_ref character varying(100),
    feedback_notes text,
    reviewed_at timestamp with time zone
);


ALTER TABLE public.content_stage_reviews OWNER TO harjot;

--
-- Name: discussion_replies; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.discussion_replies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    thread_id uuid NOT NULL,
    author_id uuid NOT NULL,
    body text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.discussion_replies OWNER TO harjot;

--
-- Name: discussion_threads; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.discussion_threads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    subject_id uuid,
    centre_id uuid,
    title character varying(200) NOT NULL,
    body text NOT NULL,
    author_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.discussion_threads OWNER TO harjot;

--
-- Name: dpdp_consent_records; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.dpdp_consent_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    consent_version character varying(32) NOT NULL,
    purpose character varying(120) NOT NULL,
    granted boolean NOT NULL,
    ip_address inet,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    withdrawn_at timestamp with time zone
);


ALTER TABLE public.dpdp_consent_records OWNER TO harjot;

--
-- Name: enrolment_documents; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.enrolment_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    enrolment_id uuid NOT NULL,
    document_type public.document_type_enum NOT NULL,
    document_ref_enc text NOT NULL,
    document_ref_mask character varying(64),
    file_object_key text NOT NULL,
    file_mime_type character varying(64) NOT NULL,
    pkcs_signature text,
    is_parent_id boolean DEFAULT false NOT NULL,
    verified_status public.approval_decision_enum DEFAULT 'PENDING'::public.approval_decision_enum NOT NULL,
    verified_by uuid,
    verified_at timestamp with time zone,
    remarks text,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.enrolment_documents OWNER TO harjot;

--
-- Name: geo_blocks; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.geo_blocks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    district_id uuid NOT NULL,
    code character varying(24) NOT NULL,
    name_en character varying(120) NOT NULL,
    name_or character varying(120),
    status public.record_status_enum DEFAULT 'ACTIVE'::public.record_status_enum NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.geo_blocks OWNER TO harjot;

--
-- Name: geo_districts; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.geo_districts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    state_id uuid NOT NULL,
    code character varying(24) NOT NULL,
    name_en character varying(120) NOT NULL,
    name_or character varying(120),
    status public.record_status_enum DEFAULT 'ACTIVE'::public.record_status_enum NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.geo_districts OWNER TO harjot;

--
-- Name: geo_states; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.geo_states (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(16) NOT NULL,
    name_en character varying(120) NOT NULL,
    name_or character varying(120),
    status public.record_status_enum DEFAULT 'ACTIVE'::public.record_status_enum NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.geo_states OWNER TO harjot;

--
-- Name: helpdesk_faqs; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.helpdesk_faqs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category character varying(64) NOT NULL,
    question_en text NOT NULL,
    question_or text,
    answer_en text NOT NULL,
    answer_or text,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);


ALTER TABLE public.helpdesk_faqs OWNER TO harjot;

--
-- Name: helpdesk_tickets; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.helpdesk_tickets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_no character varying(32) NOT NULL,
    raised_by_user_id uuid,
    centre_id uuid,
    district_id uuid,
    channel public.ticket_channel_enum NOT NULL,
    category public.ticket_category_enum NOT NULL,
    severity public.ticket_severity_enum DEFAULT 'MEDIUM'::public.ticket_severity_enum NOT NULL,
    escalation_level public.escalation_level_enum DEFAULT 'L1_HELPDESK'::public.escalation_level_enum NOT NULL,
    assigned_to uuid,
    title character varying(250) NOT NULL,
    description text NOT NULL,
    status public.ticket_status_enum DEFAULT 'OPEN'::public.ticket_status_enum NOT NULL,
    resolution_mode public.resolution_mode_enum,
    repeat_flag boolean DEFAULT false NOT NULL,
    ack_due_at timestamp with time zone NOT NULL,
    acknowledged_at timestamp with time zone,
    sla_due_at timestamp with time zone NOT NULL,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.helpdesk_tickets OWNER TO harjot;

--
-- Name: integration_sync_logs; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.integration_sync_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider public.integration_provider_enum NOT NULL,
    operation character varying(80) NOT NULL,
    direction character varying(16) NOT NULL,
    correlation_id character varying(100),
    request_summary jsonb,
    response_code integer,
    status public.sync_status_enum NOT NULL,
    error_message text,
    executed_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.integration_sync_logs OWNER TO harjot;

--
-- Name: learner_attendance; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.learner_attendance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    enrolment_id uuid NOT NULL,
    centre_id uuid NOT NULL,
    lesson_id uuid,
    session_date date NOT NULL,
    status character varying(24) DEFAULT 'PRESENT'::character varying NOT NULL,
    marked_by uuid NOT NULL,
    marked_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.learner_attendance OWNER TO harjot;

--
-- Name: learner_lesson_progress; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.learner_lesson_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    enrolment_id uuid NOT NULL,
    lesson_id uuid NOT NULL,
    progress_pct smallint DEFAULT 0 NOT NULL,
    last_position_sec integer DEFAULT 0 NOT NULL,
    offline_synced boolean DEFAULT false NOT NULL,
    completed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT learner_lesson_progress_progress_pct_check CHECK (((progress_pct >= 0) AND (progress_pct <= 100)))
);


ALTER TABLE public.learner_lesson_progress OWNER TO harjot;

--
-- Name: lesson_assets; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.lesson_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    lesson_id uuid NOT NULL,
    chunk_order integer DEFAULT 1 NOT NULL,
    chunk_duration_mins integer,
    media_type public.media_type_enum NOT NULL,
    file_format character varying(24) NOT NULL,
    raw_file_key text,
    final_file_key text NOT NULL,
    file_size_bytes bigint,
    offline_ready boolean DEFAULT true NOT NULL,
    low_ram_compat boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT lesson_assets_chunk_duration_mins_check CHECK ((chunk_duration_mins = ANY (ARRAY[5, 10, 15, 20])))
);


ALTER TABLE public.lesson_assets OWNER TO harjot;

--
-- Name: lessons; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.lessons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    subject_id uuid NOT NULL,
    chapter_number integer NOT NULL,
    title_en character varying(250) NOT NULL,
    title_or character varying(250),
    learning_outcome_code character varying(64) NOT NULL,
    learning_outcome_desc text NOT NULL,
    primary_language character varying(16) DEFAULT 'or'::character varying NOT NULL,
    total_duration_mins integer NOT NULL,
    tripartite_intro text,
    tripartite_explain text,
    has_isl_interpreter boolean DEFAULT true NOT NULL,
    has_captions boolean DEFAULT true NOT NULL,
    current_stage public.content_stage_enum DEFAULT 'STORYBOARD'::public.content_stage_enum NOT NULL,
    approval_cert_no character varying(64),
    published_at timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT lessons_total_duration_mins_check CHECK ((total_duration_mins <= 30))
);


ALTER TABLE public.lessons OWNER TO harjot;

--
-- Name: permissions; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    module character varying(48) NOT NULL,
    screen_code character varying(64) DEFAULT '*'::character varying NOT NULL,
    action public.permission_action_enum NOT NULL,
    code character varying(120) NOT NULL,
    description text
);


ALTER TABLE public.permissions OWNER TO harjot;

--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.role_permissions (
    role_id uuid NOT NULL,
    permission_id uuid NOT NULL
);


ALTER TABLE public.role_permissions OWNER TO harjot;

--
-- Name: roles; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(40) NOT NULL,
    name character varying(120) NOT NULL,
    category character varying(32) NOT NULL,
    description text,
    is_system boolean DEFAULT true NOT NULL,
    status public.record_status_enum DEFAULT 'ACTIVE'::public.record_status_enum NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.roles OWNER TO harjot;

--
-- Name: sios_centres; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.sios_centres (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    centre_code character varying(32) NOT NULL,
    udise_code character varying(32),
    name_en character varying(200) NOT NULL,
    name_or character varying(200),
    state_id uuid NOT NULL,
    district_id uuid NOT NULL,
    block_id uuid NOT NULL,
    address text,
    headmaster_name character varying(150),
    headmaster_phone_enc text,
    headmaster_email character varying(150),
    has_hard_drive_pack boolean DEFAULT false NOT NULL,
    hard_drive_synced_at timestamp with time zone,
    readiness_status character varying(32) DEFAULT 'PARTIALLY_READY'::character varying NOT NULL,
    status public.record_status_enum DEFAULT 'ACTIVE'::public.record_status_enum NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.sios_centres OWNER TO harjot;

--
-- Name: sms_dispatch_logs; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.sms_dispatch_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    template_code character varying(48) NOT NULL,
    recipient_hash character varying(128) NOT NULL,
    dnd_bypass boolean DEFAULT true NOT NULL,
    provider_msg_id character varying(120),
    status public.sync_status_enum NOT NULL,
    dispatched_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.sms_dispatch_logs OWNER TO harjot;

--
-- Name: student_enrolments; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.student_enrolments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    centre_id uuid NOT NULL,
    academic_year character varying(16) DEFAULT '2026-27'::character varying NOT NULL,
    applicant_name character varying(200) NOT NULL,
    dob_encrypted text NOT NULL,
    gender character varying(24),
    guardian_name character varying(200),
    guardian_phone_enc text,
    usid character varying(32),
    usid_issued_at timestamp with time zone,
    bse_roll_no character varying(32),
    bse_mapped_at timestamp with time zone,
    bse_mapped_by uuid,
    status public.enrolment_status_enum DEFAULT 'SUBMITTED'::public.enrolment_status_enum NOT NULL,
    verified_by uuid,
    verified_at timestamp with time zone,
    rejection_reason text,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.student_enrolments OWNER TO harjot;

--
-- Name: subjects; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.subjects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(32) NOT NULL,
    name_en character varying(120) NOT NULL,
    name_or character varying(120),
    target_lessons integer NOT NULL,
    is_buffer boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.subjects OWNER TO harjot;

--
-- Name: system_audit_logs; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.system_audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_user_id uuid,
    active_role character varying(40),
    module character varying(48) NOT NULL,
    action character varying(80) NOT NULL,
    entity_type character varying(64),
    entity_id character varying(128),
    ip_address inet,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.system_audit_logs OWNER TO harjot;

--
-- Name: teacher_registrations; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.teacher_registrations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    centre_id uuid NOT NULL,
    teacher_uid character varying(32) NOT NULL,
    id_proof_type public.document_type_enum NOT NULL,
    id_proof_ref_enc text NOT NULL,
    udise_teacher_code character varying(32),
    subjects_taught jsonb DEFAULT '[]'::jsonb NOT NULL,
    verified_by uuid,
    verified_at timestamp with time zone,
    status public.record_status_enum DEFAULT 'ACTIVE'::public.record_status_enum NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.teacher_registrations OWNER TO harjot;

--
-- Name: teacher_training_attendance; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.teacher_training_attendance (
    batch_id uuid NOT NULL,
    teacher_id uuid NOT NULL,
    attended boolean DEFAULT false NOT NULL,
    marked_at timestamp with time zone
);


ALTER TABLE public.teacher_training_attendance OWNER TO harjot;

--
-- Name: teacher_training_batches; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.teacher_training_batches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(200) NOT NULL,
    training_type character varying(32) NOT NULL,
    district_id uuid,
    trainer_id uuid,
    scheduled_on timestamp with time zone NOT NULL,
    sop_languages character varying(32) DEFAULT 'or,en'::character varying NOT NULL,
    status character varying(24) DEFAULT 'SCHEDULED'::character varying NOT NULL
);


ALTER TABLE public.teacher_training_batches OWNER TO harjot;

--
-- Name: ticket_stage_history; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.ticket_stage_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id uuid NOT NULL,
    from_level public.escalation_level_enum,
    to_level public.escalation_level_enum NOT NULL,
    from_status public.ticket_status_enum,
    to_status public.ticket_status_enum NOT NULL,
    actor_id uuid,
    notes text,
    changed_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.ticket_stage_history OWNER TO harjot;

--
-- Name: user_profiles; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.user_profiles (
    user_id uuid NOT NULL,
    first_name character varying(100) NOT NULL,
    last_name character varying(100) NOT NULL,
    display_name character varying(200) NOT NULL,
    unique_staff_id character varying(40),
    designation character varying(120),
    preferred_language character varying(8) DEFAULT 'or'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.user_profiles OWNER TO harjot;

--
-- Name: user_role_assignments; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.user_role_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role_id uuid NOT NULL,
    geo_level public.geo_level_enum NOT NULL,
    state_id uuid,
    district_id uuid,
    block_id uuid,
    centre_id uuid,
    is_primary boolean DEFAULT false NOT NULL,
    effective_from timestamp with time zone DEFAULT now() NOT NULL,
    effective_to timestamp with time zone,
    assigned_by uuid,
    status public.record_status_enum DEFAULT 'ACTIVE'::public.record_status_enum NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.user_role_assignments OWNER TO harjot;

--
-- Name: user_sessions; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.user_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    token_hash character varying(128) NOT NULL,
    ip_address inet,
    user_agent text,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.user_sessions OWNER TO harjot;

--
-- Name: users; Type: TABLE; Schema: public; Owner: harjot
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    username character varying(100),
    email character varying(254),
    mobile_hash character varying(128),
    mobile_encrypted text,
    password_hash text NOT NULL,
    password_history jsonb DEFAULT '[]'::jsonb NOT NULL,
    password_changed_at timestamp with time zone DEFAULT now() NOT NULL,
    password_expires_at timestamp with time zone,
    must_change_password boolean DEFAULT false NOT NULL,
    failed_login_attempts integer DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    mfa_enabled boolean DEFAULT false NOT NULL,
    mfa_secret_encrypted text,
    status public.user_status_enum DEFAULT 'PENDING_VERIFICATION'::public.user_status_enum NOT NULL,
    last_login_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.users OWNER TO harjot;

--
-- Data for Name: announcements; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.announcements (id, title, body, audience, district_id, published_by, published_at) FROM stdin;
2f64f12f-0ca1-4cb1-a54e-5267d469cdce	Grade 10 SIOS Term-1 E-Content Live (Odia & English)	Chunked 5–20 min videos with ISL interpreter and offline <2GB RAM ePUB packs are live across all 344 centres.	ALL	\N	7e95e1a2-c865-4730-86d1-20454ecb451e	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: approved_external_devices; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.approved_external_devices (id, centre_id, device_serial, device_type, approved_by, approval_order_no, valid_from, valid_until, status, created_at) FROM stdin;
ee6efa1c-d1f6-4238-9df4-c4f596935af1	162d39bb-4e40-4bbe-bf6e-24a239c3adf8	HDD-OCAC-KHO-2026-001	HARD_DRIVE	7e95e1a2-c865-4730-86d1-20454ecb451e	SIOS/OD/2026/DEV-014	2026-12-18 15:34:05.085227+05:30	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: assessment_questions; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.assessment_questions (id, assessment_id, question_order, question_type, prompt_en, prompt_or, options_json, correct_answer, scaffolding_hints, explanation_fb, marks) FROM stdin;
8b1f874b-203b-429b-b1f3-bf97654d9fe0	0ce20aeb-b8c8-46c3-9095-6ee63688a0ee	1	MCQ	Solve for x: 2x + 4 = 14	x ର ମୂଲ୍ୟ ନିର୍ଣ୍ଣୟ କର: 2x + 4 = 14	["3", "5", "7", "9"]	1	["Subtract 4 from both sides first.", "Divide both sides by 2."]	2x + 4 = 14 -> 2x = 10 -> x = 5.	5.00
\.


--
-- Data for Name: assessment_submissions; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.assessment_submissions (id, assessment_id, enrolment_id, responses_json, auto_score, teacher_score, final_score, feedback_text, graded_by, submitted_at, graded_at) FROM stdin;
3ea35c86-7872-4cce-98f9-dfbefab9fcc4	0ce20aeb-b8c8-46c3-9095-6ee63688a0ee	95edb782-c6f0-42a4-9c96-91625833be8f	{"q1": 1}	5.00	\N	5.00	Auto-graded: Correct! Good mastery of linear balancing.	\N	2026-12-18 15:34:05.085227+05:30	2026-12-17 15:34:05.085227+05:30
\.


--
-- Data for Name: assessments; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.assessments (id, subject_id, lesson_id, title, assessment_type, bloom_level, total_marks, auto_grade, due_at, created_by, created_at) FROM stdin;
0ce20aeb-b8c8-46c3-9095-6ee63688a0ee	b2055212-8e47-469e-acb3-ef5de926d2f7	3984fc59-af67-44a8-a37e-9b760f945967	Linear Equations Check-for-Understanding (Grade 10)	CHECK_FOR_UNDERSTANDING	Apply & Analyze	10.00	t	\N	d52477c9-b097-49f4-832b-2f14b22a17ea	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: chatbot_messages; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.chatbot_messages (id, session_id, sender, message_text, intent, created_at) FROM stdin;
\.


--
-- Data for Name: chatbot_sessions; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.chatbot_sessions (id, user_id, channel, external_wa_id, language, started_at, last_msg_at) FROM stdin;
\.


--
-- Data for Name: classroom_timetables; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.classroom_timetables (id, centre_id, teacher_id, subject_id, lesson_id, day_of_week, start_time, end_time, mode) FROM stdin;
0be9a4b8-ee15-4c1a-9976-177f07e8c5ef	162d39bb-4e40-4bbe-bf6e-24a239c3adf8	d52477c9-b097-49f4-832b-2f14b22a17ea	b2055212-8e47-469e-acb3-ef5de926d2f7	3984fc59-af67-44a8-a37e-9b760f945967	1	10:00:00	10:45:00	BLENDED
\.


--
-- Data for Name: content_stage_reviews; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.content_stage_reviews (id, lesson_id, stage, submitted_by, submitted_at, sla_due_at, reviewer_id, committee_name, decision, written_approval_ref, feedback_notes, reviewed_at) FROM stdin;
bcb4dfd2-2084-4e26-8226-99a4c87b0ec3	987d7606-8290-4508-8d7b-861dccd0d741	PUBLISHED	87ea173a-77ba-4ae4-b00a-7721bbaa409f	2026-12-18 15:34:05.085227+05:30	2026-12-21 15:34:05.085227+05:30	9f520578-e004-4d2f-9588-00da880f6df4	SIOS/BSE Special Committee	APPROVED	SIOS-BSE-CERT-2026-002	Approved by SIOS/BSE Special Committee with ISL & captions verified.	2026-12-15 15:34:05.085227+05:30
bb641675-beea-4f74-b75b-7c377bb66ac7	3984fc59-af67-44a8-a37e-9b760f945967	PUBLISHED	87ea173a-77ba-4ae4-b00a-7721bbaa409f	2026-12-18 15:34:05.085227+05:30	2026-12-21 15:34:05.085227+05:30	9f520578-e004-4d2f-9588-00da880f6df4	SIOS/BSE Special Committee	APPROVED	SIOS-BSE-CERT-2026-001	Approved by SIOS/BSE Special Committee with ISL & captions verified.	2026-12-15 15:34:05.085227+05:30
634a51f6-7252-4ed1-8f17-39c950730d44	09c05a78-adc7-4687-9105-4aafd03025bd	CONTENT_DRAFT	87ea173a-77ba-4ae4-b00a-7721bbaa409f	2026-12-18 15:34:05.085227+05:30	2026-12-21 15:34:05.085227+05:30	9f520578-e004-4d2f-9588-00da880f6df4	SIOS/BSE Special Committee	PENDING	\N	Under 4-day review.	\N
\.


--
-- Data for Name: discussion_replies; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.discussion_replies (id, thread_id, author_id, body, created_at) FROM stdin;
\.


--
-- Data for Name: discussion_threads; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.discussion_threads (id, subject_id, centre_id, title, body, author_id, created_at) FROM stdin;
\.


--
-- Data for Name: dpdp_consent_records; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.dpdp_consent_records (id, user_id, consent_version, purpose, granted, ip_address, granted_at, withdrawn_at) FROM stdin;
3e81c0f4-0354-4cdb-b5e6-9ce49abebb54	7e95e1a2-c865-4730-86d1-20454ecb451e	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
15f23aec-7d4d-47d1-86bf-821593def9fa	b476f6d4-17f5-4e50-a68c-a064ec0d41f5	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
b57b996a-af97-4722-96bb-38fec695e447	cc19b3b8-bcc7-4c95-bab5-7bcaae586553	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
3ed66256-5063-40bd-8ff0-e98ee76f230d	d52477c9-b097-49f4-832b-2f14b22a17ea	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
6fa24fb1-6c2f-4c50-a2f5-66ec78481d55	57a717d2-a633-44d1-aafc-f4224f6e4a82	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
e23d8ada-44a0-48fe-a0fd-9d887106f864	42939e22-a730-4c80-86b7-9bec451e281b	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
801e2337-4cd8-47ed-9267-5b3312746685	87ea173a-77ba-4ae4-b00a-7721bbaa409f	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
ef678447-2b89-4efa-b23e-99daa2416859	9f520578-e004-4d2f-9588-00da880f6df4	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
7614aae5-37db-4b18-a8e1-535c37b3f476	dfee8f4d-d5dd-4e1c-98fe-07091e83944c	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
edb307ed-6ebc-417f-9d20-66f0b4c8528e	b943cfeb-6def-4f3d-83ca-f5b0e910aa6f	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
518d7b88-7971-4aa6-ac14-203a102663bc	aec56f44-3d6a-46fe-a079-f92e1352b93d	DPDP-2023-v1.0	SIOS Odisha Enrolment, LMS & Assessment Processing	t	\N	2026-12-18 15:34:05.085227+05:30	\N
\.


--
-- Data for Name: enrolment_documents; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.enrolment_documents (id, enrolment_id, document_type, document_ref_enc, document_ref_mask, file_object_key, file_mime_type, pkcs_signature, is_parent_id, verified_status, verified_by, verified_at, remarks, uploaded_at) FROM stdin;
3781672b-8376-40fd-8860-825016e09123	95edb782-c6f0-42a4-9c96-91625833be8f	APAAR	enc:DOC-REF-2026	APAAR-XXXX-2093	ocac-sdc/enrolments/95edb782-c6f0-42a4-9c96-91625833be8f/primary-doc.pdf	application/pdf	\N	f	APPROVED	\N	\N	\N	2026-12-18 15:34:05.085227+05:30
2e33edb6-fa9c-4269-9d23-49e8ecc811d7	c982d109-fbf5-47ef-91a5-29245df8abf8	CLASS_4_TC	enc:DOC-REF-2026	TC-CTC-XXXX-771	ocac-sdc/enrolments/c982d109-fbf5-47ef-91a5-29245df8abf8/primary-doc.pdf	application/pdf	\N	f	PENDING	\N	\N	\N	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: geo_blocks; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.geo_blocks (id, district_id, code, name_en, name_or, status, created_at) FROM stdin;
da80a72b-0aa0-48b3-9ec4-5e5c5b80ab6b	2fe55ccb-121b-4f4f-972a-bef54b14d976	BLK-CTC-01	Cuttack Sadar Block	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
da80d626-fef1-4d0e-9187-b02c0d928a65	01d502cd-3c81-43cd-be79-ede7788925cc	BLK-GAN-01	Berhampur Block	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
f6508ed6-15a3-4a2b-912a-a07c9e272638	e6a177b8-2321-496d-91e9-a1dbb8c225e9	BLK-KHO-01	Bhubaneswar Block	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
663c8e32-65d5-4853-a4b7-8af75cd37e25	be2a853b-e212-4843-af86-d3b73551a554	BLK-KOR-01	Koraput Block	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
f74cf331-aa53-451d-868e-1c8559394cb2	3d43f0a6-166f-423c-aba9-9bd2af58eda2	BLK-PUR-01	Puri Sadar Block	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
58068ff6-eb86-4aac-a663-9d6079fa33e1	d5f64396-8692-4375-9d61-b29457fac8ed	BLK-SAM-01	Sambalpur Sadar Block	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: geo_districts; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.geo_districts (id, state_id, code, name_en, name_or, status, created_at) FROM stdin;
22ddec1f-04ef-40f8-9be5-84a8d3906419	24888086-2959-44c3-ae08-cd9119a66515	OD-ANG	Angul	ଅନୁଗୋଳ	ACTIVE	2026-12-18 15:34:05.085227+05:30
c1a9ef0f-698b-4109-b78a-1f86b2397dd9	24888086-2959-44c3-ae08-cd9119a66515	OD-BAL	Balangir	ବଲାଙ୍ଗୀର	ACTIVE	2026-12-18 15:34:05.085227+05:30
8ffc9c36-735c-4cf1-a2c7-17fbc4064fa8	24888086-2959-44c3-ae08-cd9119a66515	OD-BLS	Balasore	ବାଲେଶ୍ୱର	ACTIVE	2026-12-18 15:34:05.085227+05:30
df11a5d1-e45e-4a3d-856c-9849256c8581	24888086-2959-44c3-ae08-cd9119a66515	OD-BAR	Bargarh	ବରଗଡ଼	ACTIVE	2026-12-18 15:34:05.085227+05:30
31921769-e71d-425c-b997-33979acb767d	24888086-2959-44c3-ae08-cd9119a66515	OD-BHD	Bhadrak	ଭଦ୍ରକ	ACTIVE	2026-12-18 15:34:05.085227+05:30
7e7f5a20-7e8e-420d-b8aa-9937d22079a2	24888086-2959-44c3-ae08-cd9119a66515	OD-BOU	Boudh	ବୌଦ୍ଧ	ACTIVE	2026-12-18 15:34:05.085227+05:30
2fe55ccb-121b-4f4f-972a-bef54b14d976	24888086-2959-44c3-ae08-cd9119a66515	OD-CTC	Cuttack	କଟକ	ACTIVE	2026-12-18 15:34:05.085227+05:30
2134803a-ce69-4d55-b7cb-0ab0f3aa9747	24888086-2959-44c3-ae08-cd9119a66515	OD-DEO	Deogarh	ଦେବଗଡ଼	ACTIVE	2026-12-18 15:34:05.085227+05:30
64ef2e78-bee6-4889-8166-12aab009a4ac	24888086-2959-44c3-ae08-cd9119a66515	OD-DHE	Dhenkanal	ଢେଙ୍କାନାଳ	ACTIVE	2026-12-18 15:34:05.085227+05:30
178f27da-0f7c-433c-8ff8-3d69ec584a22	24888086-2959-44c3-ae08-cd9119a66515	OD-GAJ	Gajapati	ଗଜପତି	ACTIVE	2026-12-18 15:34:05.085227+05:30
01d502cd-3c81-43cd-be79-ede7788925cc	24888086-2959-44c3-ae08-cd9119a66515	OD-GAN	Ganjam	ଗଞ୍ଜାମ	ACTIVE	2026-12-18 15:34:05.085227+05:30
1e4e85ba-34ac-42aa-8664-c9f0d05b346c	24888086-2959-44c3-ae08-cd9119a66515	OD-JAG	Jagatsinghpur	ଜଗତସିଂହପୁର	ACTIVE	2026-12-18 15:34:05.085227+05:30
4e761c49-094f-4898-b13f-7bf76b42a3e4	24888086-2959-44c3-ae08-cd9119a66515	OD-JAJ	Jajpur	ଯାଜପୁର	ACTIVE	2026-12-18 15:34:05.085227+05:30
89648863-6ca8-4629-9643-0983d126ba31	24888086-2959-44c3-ae08-cd9119a66515	OD-JHA	Jharsuguda	ଝାରସୁଗୁଡ଼ା	ACTIVE	2026-12-18 15:34:05.085227+05:30
504b06ca-2823-483f-8796-fcc8ac11d5b2	24888086-2959-44c3-ae08-cd9119a66515	OD-KAL	Kalahandi	କଳାହାଣ୍ଡି	ACTIVE	2026-12-18 15:34:05.085227+05:30
28501e9f-ee67-467d-8f37-2bc268ce9100	24888086-2959-44c3-ae08-cd9119a66515	OD-KAN	Kandhamal	କନ୍ଧମାଳ	ACTIVE	2026-12-18 15:34:05.085227+05:30
acce7ac2-3dec-40d5-ae3c-65a1534c108a	24888086-2959-44c3-ae08-cd9119a66515	OD-KEN	Kendrapara	କେନ୍ଦ୍ରାପଡ଼ା	ACTIVE	2026-12-18 15:34:05.085227+05:30
7ee4204a-655b-4236-9291-a336de943be9	24888086-2959-44c3-ae08-cd9119a66515	OD-KEO	Keonjhar	କେନ୍ଦୁଝର	ACTIVE	2026-12-18 15:34:05.085227+05:30
e6a177b8-2321-496d-91e9-a1dbb8c225e9	24888086-2959-44c3-ae08-cd9119a66515	OD-KHO	Khordha	ଖୋର୍ଦ୍ଧା	ACTIVE	2026-12-18 15:34:05.085227+05:30
be2a853b-e212-4843-af86-d3b73551a554	24888086-2959-44c3-ae08-cd9119a66515	OD-KOR	Koraput	କୋରାପୁଟ	ACTIVE	2026-12-18 15:34:05.085227+05:30
30588e51-8532-4173-8323-ff5b4f7cba46	24888086-2959-44c3-ae08-cd9119a66515	OD-MAL	Malkangiri	ମାଲକାନଗିରି	ACTIVE	2026-12-18 15:34:05.085227+05:30
35224fde-bac0-4e73-91ea-ab6964269544	24888086-2959-44c3-ae08-cd9119a66515	OD-MAY	Mayurbhanj	ମୟୂରଭଞ୍ଜ	ACTIVE	2026-12-18 15:34:05.085227+05:30
6df19343-b974-4bb8-b08c-0606bfc3e234	24888086-2959-44c3-ae08-cd9119a66515	OD-NAB	Nabarangpur	ନବରଙ୍ଗପୁର	ACTIVE	2026-12-18 15:34:05.085227+05:30
ffcf7671-c046-4997-971d-2c3f79333d77	24888086-2959-44c3-ae08-cd9119a66515	OD-NAY	Nayagarh	ନୟାଗଡ଼	ACTIVE	2026-12-18 15:34:05.085227+05:30
fba6d582-7212-42bc-9d52-dc46f51a0aeb	24888086-2959-44c3-ae08-cd9119a66515	OD-NUA	Nuapada	ନୂଆପଡ଼ା	ACTIVE	2026-12-18 15:34:05.085227+05:30
3d43f0a6-166f-423c-aba9-9bd2af58eda2	24888086-2959-44c3-ae08-cd9119a66515	OD-PUR	Puri	ପୁରୀ	ACTIVE	2026-12-18 15:34:05.085227+05:30
44ee491c-c6a2-4797-af67-f3b776488391	24888086-2959-44c3-ae08-cd9119a66515	OD-RAY	Rayagada	ରାୟଗଡ଼ା	ACTIVE	2026-12-18 15:34:05.085227+05:30
d5f64396-8692-4375-9d61-b29457fac8ed	24888086-2959-44c3-ae08-cd9119a66515	OD-SAM	Sambalpur	ସମ୍ବଲପୁର	ACTIVE	2026-12-18 15:34:05.085227+05:30
2b0f4764-858d-49cc-ae6f-981f350342bd	24888086-2959-44c3-ae08-cd9119a66515	OD-SUB	Subarnapur	ସୁବର୍ଣ୍ଣପୁର	ACTIVE	2026-12-18 15:34:05.085227+05:30
26d404eb-e8c7-4f22-a158-8aee52fc577d	24888086-2959-44c3-ae08-cd9119a66515	OD-SUN	Sundargarh	ସୁନ୍ଦରଗଡ଼	ACTIVE	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: geo_states; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.geo_states (id, code, name_en, name_or, status, created_at) FROM stdin;
24888086-2959-44c3-ae08-cd9119a66515	OD	Odisha	ଓଡ଼ିଶା	ACTIVE	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: helpdesk_faqs; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.helpdesk_faqs (id, category, question_en, question_or, answer_en, answer_or, sort_order, is_active) FROM stdin;
6361b6e5-798e-4bc7-a6f9-8a41cd06c932	Enrolment	Which documents are accepted for SIOS Grade 10 registration?	\N	Aadhaar, PAN, Voter ID, Driving License, Class 4 Pass TC, Local MLC Undertaking, Parent Request + Parent Govt ID, UDISE, APAAR, or State Student Registry.	\N	1	t
fd32f8f7-9aa7-46ad-8612-8563a230271f	SLA	What are the helpdesk SLA timelines?	\N	Acknowledgement within 24 working hours; query resolution within 2 working days; grievance resolution within 7 working days.	\N	2	t
\.


--
-- Data for Name: helpdesk_tickets; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.helpdesk_tickets (id, ticket_no, raised_by_user_id, centre_id, district_id, channel, category, severity, escalation_level, assigned_to, title, description, status, resolution_mode, repeat_flag, ack_due_at, acknowledged_at, sla_due_at, resolved_at, created_at, updated_at) FROM stdin;
f785e73d-048a-46b4-ac41-175345248100	SIOS-HD-1001	cc19b3b8-bcc7-4c95-bab5-7bcaae586553	162d39bb-4e40-4bbe-bf6e-24a239c3adf8	e6a177b8-2321-496d-91e9-a1dbb8c225e9	WEB_PORTAL	SOFTWARE	MEDIUM	L1_HELPDESK	dfee8f4d-d5dd-4e1c-98fe-07091e83944c	Offline ePUB sync timeout on 2GB tablet	Learner reported ePUB timeout on 2GB Android tablet; resolved remotely via cache clear.	RESOLVED	REMOTE	f	2026-12-19 15:34:05.085227+05:30	2026-12-18 05:34:05.085227+05:30	2026-12-20 15:34:05.085227+05:30	2026-12-18 13:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
457654b5-c275-4445-bb5a-9c0165ace2c1	SIOS-HD-1002	cc19b3b8-bcc7-4c95-bab5-7bcaae586553	295ccba4-7f66-49d5-a6fb-78f64c1772b9	2fe55ccb-121b-4f4f-972a-bef54b14d976	SMS	HARDWARE	HIGH	L2_FUNCTIONAL	dfee8f4d-d5dd-4e1c-98fe-07091e83944c	Projector HDMI port issue in blended class	Centre requested on-ground hardware support for classroom projector.	ESCALATED	ON_GROUND	f	2026-12-19 15:34:05.085227+05:30	2026-12-18 05:34:05.085227+05:30	2026-12-20 15:34:05.085227+05:30	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
d44ee096-df14-493e-8aa9-13c83c6cb0b8	SIOS-HD-1003	cc19b3b8-bcc7-4c95-bab5-7bcaae586553	7fe07593-4b46-4df5-a789-ee5b3822b236	3d43f0a6-166f-423c-aba9-9bd2af58eda2	PHONE	BSE_MAPPING	HIGH	L3_TECHNICAL	b943cfeb-6def-4f3d-83ca-f5b0e910aa6f	BSE Roll mapping API validation timeout	Batch CSV validation timed out on 450 records; L3 investigating.	IN_PROGRESS	REMOTE	f	2026-12-19 15:34:05.085227+05:30	2026-12-18 05:34:05.085227+05:30	2026-12-20 15:34:05.085227+05:30	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: integration_sync_logs; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.integration_sync_logs (id, provider, operation, direction, correlation_id, request_summary, response_code, status, error_message, executed_at) FROM stdin;
69cd45f3-2cb1-447f-a1e7-aa073013234d	VSK_ODISHA	SYNC_DAILY_ATTENDANCE_OUTCOMES	OUTBOUND	vsk-20261218-01	{"centres": 344, "learners": 12500}	200	SUCCESS	\N	2026-12-18 15:34:05.085227+05:30
b25dcf9b-f962-451f-a60c-38d5fa3251d8	BSE_ODISHA	MAP_USID_TO_ROLL_NO	OUTBOUND	bse-20261218-01	{"mappedCount": 1}	200	SUCCESS	\N	2026-12-18 15:34:05.085227+05:30
af6f40b1-25b4-4d7b-a034-081d45306c8c	WHATSAPP_BUSINESS	INBOUND_FAQ_QUERY	INBOUND	wa-20261218-01	{"lang": "or", "query": "USID"}	200	SUCCESS	\N	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: learner_attendance; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.learner_attendance (id, enrolment_id, centre_id, lesson_id, session_date, status, marked_by, marked_at) FROM stdin;
9e6d845b-b917-44b8-8620-650c64d7efad	95edb782-c6f0-42a4-9c96-91625833be8f	162d39bb-4e40-4bbe-bf6e-24a239c3adf8	3984fc59-af67-44a8-a37e-9b760f945967	2026-12-18	PRESENT	d52477c9-b097-49f4-832b-2f14b22a17ea	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: learner_lesson_progress; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.learner_lesson_progress (id, enrolment_id, lesson_id, progress_pct, last_position_sec, offline_synced, completed_at, updated_at) FROM stdin;
5416821b-3b29-4cde-88f9-bc8c5f546482	95edb782-c6f0-42a4-9c96-91625833be8f	3984fc59-af67-44a8-a37e-9b760f945967	100	600	t	2026-12-17 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: lesson_assets; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.lesson_assets (id, lesson_id, chunk_order, chunk_duration_mins, media_type, file_format, raw_file_key, final_file_key, file_size_bytes, offline_ready, low_ram_compat, created_at) FROM stdin;
726e2c09-7333-42e3-b3b2-0ca75fedead7	987d7606-8290-4508-8d7b-861dccd0d741	1	10	VIDEO_2D_ANIMATION	MP4	ocac-sdc/raw/987d7606-8290-4508-8d7b-861dccd0d741/part1.prproj	ocac-sdc/final/987d7606-8290-4508-8d7b-861dccd0d741/part1-hd-isl.mp4	\N	t	t	2026-12-18 15:34:05.085227+05:30
cb8e03f4-ce25-4d54-a63e-64fbdac34334	3984fc59-af67-44a8-a37e-9b760f945967	1	10	VIDEO_2D_ANIMATION	MP4	ocac-sdc/raw/3984fc59-af67-44a8-a37e-9b760f945967/part1.prproj	ocac-sdc/final/3984fc59-af67-44a8-a37e-9b760f945967/part1-hd-isl.mp4	\N	t	t	2026-12-18 15:34:05.085227+05:30
dce1d02e-7085-4841-876e-afffd0eef013	09c05a78-adc7-4687-9105-4aafd03025bd	1	10	VIDEO_2D_ANIMATION	MP4	ocac-sdc/raw/09c05a78-adc7-4687-9105-4aafd03025bd/part1.prproj	ocac-sdc/final/09c05a78-adc7-4687-9105-4aafd03025bd/part1-hd-isl.mp4	\N	t	t	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: lessons; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.lessons (id, subject_id, chapter_number, title_en, title_or, learning_outcome_code, learning_outcome_desc, primary_language, total_duration_mins, tripartite_intro, tripartite_explain, has_isl_interpreter, has_captions, current_stage, approval_cert_no, published_at, created_by, created_at, updated_at) FROM stdin;
987d7606-8290-4508-8d7b-861dccd0d741	d0292f0b-305b-4589-8ac7-1ae13b499c23	1	Sarala Gadya O Vyakarana	ସରଳ ଗଦ୍ୟ ଓ ବ୍ୟାକରଣ	LO-OR-10.1	Analyse prose structure, Sandhi and Samasa in Odia literature.	or	15	Everyday Odia idioms and storytelling context.	Detailed breakdown of Samasa types with literary examples.	t	t	PUBLISHED	SIOS-BSE-CERT-2026-002	2026-12-15 15:34:05.085227+05:30	87ea173a-77ba-4ae4-b00a-7721bbaa409f	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
3984fc59-af67-44a8-a37e-9b760f945967	b2055212-8e47-469e-acb3-ef5de926d2f7	1	Linear Equations in Two Variables	ଦୁଇଟି ଚଳରାଶି ବିଶିଷ୍ଟ ରୈଖିକ ସମୀକରଣ	LO-MA-10.4	Solve linear equations using substitution and elimination in real-life word problems.	or	20	Daily market budgeting and distance-time examples.	Step-by-step elimination method + common sign-reversal misconceptions.	t	t	PUBLISHED	SIOS-BSE-CERT-2026-001	2026-12-15 15:34:05.085227+05:30	87ea173a-77ba-4ae4-b00a-7721bbaa409f	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
09c05a78-adc7-4687-9105-4aafd03025bd	03a4d0c3-89b3-417b-88b2-cb20a16ef3f4	1	Nutrition and Respiration	ପୋଷଣ ଓ ଶ୍ୱସନ	LO-LS-10.5	Explain autotrophic/heterotrophic nutrition and cellular respiration.	or	20	How plants and humans convert food into energy.	Animated 3D diagram of photosynthesis and ATP cycle.	t	t	CONTENT_DRAFT	\N	\N	87ea173a-77ba-4ae4-b00a-7721bbaa409f	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: permissions; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.permissions (id, module, screen_code, action, code, description) FROM stdin;
08668a22-6231-4923-8d2f-148c4bb3fd54	users	user-management	VIEW	users:view	View user directory & role assignments
4f26db3a-c56a-46aa-a8a9-1f1ede5847b9	users	user-management	ADD	users:add	Create new user accounts
fba2b260-de81-47d0-9543-4a30bf3b8d55	users	user-management	EDIT	users:edit	Edit user profiles, lock/unlock & reset passwords
2e4a4946-61dd-418f-bd24-af11652586fe	users	user-management	DELETE	users:delete	Deactivate/archive user accounts
c59ba660-070c-457f-903e-d5f2f4972172	users	user-management	EXPORT	users:export	Export user directory
b5cd640c-44cf-4ce9-8782-ca7e67151f9a	roles	role-management	VIEW	roles:view	View roles, permissions & audit history
239d1ba8-db57-46e2-a791-4eb47eb92e56	roles	role-management	ADD	roles:add	Create new roles & permissions
54b932ed-aba6-4fe4-aca6-31477cf1411d	roles	role-management	EDIT	roles:edit	Modify role permissions & assign roles to users
55fb5ed8-03de-4377-977f-fa6b49dfd0d1	roles	role-management	DELETE	roles:delete	Archive custom roles or revoke assignments
b1062656-ede1-4d33-a28d-2af6428f4f1a	roles	role-management	EXPORT	roles:export	Export RBAC matrix & audit history
2089f8f5-23f6-49bb-8286-4bdc6aacc251	security	security-settings	VIEW	security:view	View DPDP consent & external device approvals
16666664-881b-4fd4-90f4-0cfcff04323a	security	security-settings	EDIT	security:edit	Manage DPDP, password policies & external devices
3765aa6f-d9f8-4bec-a367-2de968d9b61e	audit	audit-trails	VIEW	audit:view	View immutable system activity & permission logs
7dc15ed8-8cd1-4d66-b49b-0de5ef3e7030	audit	audit-trails	EXPORT	audit:export	Export audit trail reports
17d63288-9913-4ce9-9637-a87ebff3ad79	centres	school-registry	VIEW	centres:view	View SIOS centres & hierarchy
0007fa71-90ad-4b57-8081-c728801ce2e7	centres	school-registry	ADD	centres:add	Add or bulk import SIOS centres
47a11f33-bf15-43eb-bd4b-882f6e9faa99	centres	school-registry	EDIT	centres:edit	Edit SIOS centre details & readiness
3c2c52e9-9857-4b41-90dc-2aad2f3c03e4	enrolment	enrolment-usid	VIEW	enrolment:view	View student & teacher registration records
a2e7f1f7-7830-4ff1-bb74-e7619df5578f	enrolment	enrolment-usid	ADD	enrolment:add	Submit student registration & documents
d2badec7-b634-41c5-aceb-6b865cf3b90c	enrolment	enrolment-usid	APPROVE	enrolment:approve	Verify documents & issue USID
83f53d90-1475-4d83-9c63-5ff5feb4793d	enrolment	enrolment-usid	REJECT	enrolment:reject	Reject or request revision on enrolment documents
68ce8b46-f0f3-4e24-9448-3ea2d3b89f73	enrolment	bse-mapping	EDIT	enrolment:bse_map	Map USID to BSE Roll No.
6884b92f-80eb-4b10-9c23-6df19f7d7e22	content	content-library	VIEW	content:view	View Grade 10 e-content & offline packs
88a0faca-d76c-444e-a80c-ffa59df84cd4	content	content-library	ADD	content:add	Create storyboards, scripts, drafts & raw assets
44970a7a-c38e-4f3e-9636-81cca9bc80d9	content	content-library	EDIT	content:edit	Edit e-content metadata & assets
a60ab70a-d780-40dd-bea8-9fd9b3b1adb0	content	content-approvals	APPROVE	content:approve	Approve 4-stage content & publish
819039fd-842a-4312-8134-3661121ecf8e	content	content-approvals	REJECT	content:reject	Reject or request changes on content drafts
4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774	lms	my-learning	VIEW	lms:view	Access LMS player, timetable & attendance
c7ad8fc7-af19-4d60-98d2-11055f9b2552	lms	assessments	ADD	lms:add	Create timetables, assignments & assessments
9801daf1-3927-435f-91cc-01db8543732c	lms	assessments	EDIT	lms:edit	Mark attendance, auto-grade & override scores
c8857e32-963b-4ba8-af54-5d6ccddbc8c0	comms	communication	VIEW	comms:view	View announcements, forums & use AI/WhatsApp chatbot
0a8941cd-b85b-41b6-bc41-537c6ac45377	comms	communication	ADD	comms:add	Post announcements, forum replies & manage FAQs
6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48	helpdesk	helpdesk	VIEW	helpdesk:view	View helpdesk tickets & SLA analytics
2c4f45cb-bed0-4b99-a421-993d94702f4c	helpdesk	helpdesk	ADD	helpdesk:add	Raise support tickets & grievances
7e3c66ca-47f6-4f76-b943-67b52f330137	helpdesk	helpdesk	EDIT	helpdesk:edit	Triage, escalate L1/L2/L3 & resolve tickets
ebc4d3bf-eb42-42a5-af51-29dcea4f56e7	helpdesk	helpdesk	EXPORT	helpdesk:export	Export grievance & SLA reports
6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4	reports	mis-reports	VIEW	reports:view	View multi-level real-time dashboards
83e0014b-6fcd-4e81-b3b4-eee2ff3bdb9b	reports	mis-reports	EXPORT	reports:export	Export MIS & VSK reports
144aa014-7507-476c-8a86-2a9636823b73	vsk	vsk-sync	EDIT	vsk:manage	Trigger & monitor VSK, BSE & API integrations
\.


--
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.role_permissions (role_id, permission_id) FROM stdin;
9e4907b5-4520-4378-a18a-5da444fd8eab	08668a22-6231-4923-8d2f-148c4bb3fd54
9e4907b5-4520-4378-a18a-5da444fd8eab	4f26db3a-c56a-46aa-a8a9-1f1ede5847b9
9e4907b5-4520-4378-a18a-5da444fd8eab	fba2b260-de81-47d0-9543-4a30bf3b8d55
9e4907b5-4520-4378-a18a-5da444fd8eab	2e4a4946-61dd-418f-bd24-af11652586fe
9e4907b5-4520-4378-a18a-5da444fd8eab	c59ba660-070c-457f-903e-d5f2f4972172
9e4907b5-4520-4378-a18a-5da444fd8eab	b5cd640c-44cf-4ce9-8782-ca7e67151f9a
9e4907b5-4520-4378-a18a-5da444fd8eab	239d1ba8-db57-46e2-a791-4eb47eb92e56
9e4907b5-4520-4378-a18a-5da444fd8eab	54b932ed-aba6-4fe4-aca6-31477cf1411d
9e4907b5-4520-4378-a18a-5da444fd8eab	55fb5ed8-03de-4377-977f-fa6b49dfd0d1
9e4907b5-4520-4378-a18a-5da444fd8eab	b1062656-ede1-4d33-a28d-2af6428f4f1a
9e4907b5-4520-4378-a18a-5da444fd8eab	2089f8f5-23f6-49bb-8286-4bdc6aacc251
9e4907b5-4520-4378-a18a-5da444fd8eab	16666664-881b-4fd4-90f4-0cfcff04323a
9e4907b5-4520-4378-a18a-5da444fd8eab	3765aa6f-d9f8-4bec-a367-2de968d9b61e
9e4907b5-4520-4378-a18a-5da444fd8eab	7dc15ed8-8cd1-4d66-b49b-0de5ef3e7030
9e4907b5-4520-4378-a18a-5da444fd8eab	17d63288-9913-4ce9-9637-a87ebff3ad79
9e4907b5-4520-4378-a18a-5da444fd8eab	0007fa71-90ad-4b57-8081-c728801ce2e7
9e4907b5-4520-4378-a18a-5da444fd8eab	47a11f33-bf15-43eb-bd4b-882f6e9faa99
9e4907b5-4520-4378-a18a-5da444fd8eab	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
9e4907b5-4520-4378-a18a-5da444fd8eab	a2e7f1f7-7830-4ff1-bb74-e7619df5578f
9e4907b5-4520-4378-a18a-5da444fd8eab	d2badec7-b634-41c5-aceb-6b865cf3b90c
9e4907b5-4520-4378-a18a-5da444fd8eab	83f53d90-1475-4d83-9c63-5ff5feb4793d
9e4907b5-4520-4378-a18a-5da444fd8eab	68ce8b46-f0f3-4e24-9448-3ea2d3b89f73
9e4907b5-4520-4378-a18a-5da444fd8eab	6884b92f-80eb-4b10-9c23-6df19f7d7e22
9e4907b5-4520-4378-a18a-5da444fd8eab	88a0faca-d76c-444e-a80c-ffa59df84cd4
9e4907b5-4520-4378-a18a-5da444fd8eab	44970a7a-c38e-4f3e-9636-81cca9bc80d9
9e4907b5-4520-4378-a18a-5da444fd8eab	a60ab70a-d780-40dd-bea8-9fd9b3b1adb0
9e4907b5-4520-4378-a18a-5da444fd8eab	819039fd-842a-4312-8134-3661121ecf8e
9e4907b5-4520-4378-a18a-5da444fd8eab	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
9e4907b5-4520-4378-a18a-5da444fd8eab	c7ad8fc7-af19-4d60-98d2-11055f9b2552
9e4907b5-4520-4378-a18a-5da444fd8eab	9801daf1-3927-435f-91cc-01db8543732c
9e4907b5-4520-4378-a18a-5da444fd8eab	c8857e32-963b-4ba8-af54-5d6ccddbc8c0
9e4907b5-4520-4378-a18a-5da444fd8eab	0a8941cd-b85b-41b6-bc41-537c6ac45377
9e4907b5-4520-4378-a18a-5da444fd8eab	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
9e4907b5-4520-4378-a18a-5da444fd8eab	2c4f45cb-bed0-4b99-a421-993d94702f4c
9e4907b5-4520-4378-a18a-5da444fd8eab	7e3c66ca-47f6-4f76-b943-67b52f330137
9e4907b5-4520-4378-a18a-5da444fd8eab	ebc4d3bf-eb42-42a5-af51-29dcea4f56e7
9e4907b5-4520-4378-a18a-5da444fd8eab	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
9e4907b5-4520-4378-a18a-5da444fd8eab	83e0014b-6fcd-4e81-b3b4-eee2ff3bdb9b
9e4907b5-4520-4378-a18a-5da444fd8eab	144aa014-7507-476c-8a86-2a9636823b73
747aa968-b935-4165-ab72-b312ba0f594d	08668a22-6231-4923-8d2f-148c4bb3fd54
747aa968-b935-4165-ab72-b312ba0f594d	4f26db3a-c56a-46aa-a8a9-1f1ede5847b9
747aa968-b935-4165-ab72-b312ba0f594d	fba2b260-de81-47d0-9543-4a30bf3b8d55
747aa968-b935-4165-ab72-b312ba0f594d	b5cd640c-44cf-4ce9-8782-ca7e67151f9a
747aa968-b935-4165-ab72-b312ba0f594d	54b932ed-aba6-4fe4-aca6-31477cf1411d
747aa968-b935-4165-ab72-b312ba0f594d	2089f8f5-23f6-49bb-8286-4bdc6aacc251
747aa968-b935-4165-ab72-b312ba0f594d	16666664-881b-4fd4-90f4-0cfcff04323a
747aa968-b935-4165-ab72-b312ba0f594d	3765aa6f-d9f8-4bec-a367-2de968d9b61e
747aa968-b935-4165-ab72-b312ba0f594d	17d63288-9913-4ce9-9637-a87ebff3ad79
747aa968-b935-4165-ab72-b312ba0f594d	0007fa71-90ad-4b57-8081-c728801ce2e7
747aa968-b935-4165-ab72-b312ba0f594d	47a11f33-bf15-43eb-bd4b-882f6e9faa99
747aa968-b935-4165-ab72-b312ba0f594d	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
747aa968-b935-4165-ab72-b312ba0f594d	d2badec7-b634-41c5-aceb-6b865cf3b90c
747aa968-b935-4165-ab72-b312ba0f594d	83f53d90-1475-4d83-9c63-5ff5feb4793d
747aa968-b935-4165-ab72-b312ba0f594d	68ce8b46-f0f3-4e24-9448-3ea2d3b89f73
747aa968-b935-4165-ab72-b312ba0f594d	6884b92f-80eb-4b10-9c23-6df19f7d7e22
747aa968-b935-4165-ab72-b312ba0f594d	a60ab70a-d780-40dd-bea8-9fd9b3b1adb0
747aa968-b935-4165-ab72-b312ba0f594d	819039fd-842a-4312-8134-3661121ecf8e
747aa968-b935-4165-ab72-b312ba0f594d	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
747aa968-b935-4165-ab72-b312ba0f594d	c8857e32-963b-4ba8-af54-5d6ccddbc8c0
747aa968-b935-4165-ab72-b312ba0f594d	0a8941cd-b85b-41b6-bc41-537c6ac45377
747aa968-b935-4165-ab72-b312ba0f594d	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
747aa968-b935-4165-ab72-b312ba0f594d	7e3c66ca-47f6-4f76-b943-67b52f330137
747aa968-b935-4165-ab72-b312ba0f594d	ebc4d3bf-eb42-42a5-af51-29dcea4f56e7
747aa968-b935-4165-ab72-b312ba0f594d	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
747aa968-b935-4165-ab72-b312ba0f594d	83e0014b-6fcd-4e81-b3b4-eee2ff3bdb9b
747aa968-b935-4165-ab72-b312ba0f594d	144aa014-7507-476c-8a86-2a9636823b73
bcd8cea6-96d8-48af-a96e-f5641ea4d116	08668a22-6231-4923-8d2f-148c4bb3fd54
bcd8cea6-96d8-48af-a96e-f5641ea4d116	17d63288-9913-4ce9-9637-a87ebff3ad79
bcd8cea6-96d8-48af-a96e-f5641ea4d116	47a11f33-bf15-43eb-bd4b-882f6e9faa99
bcd8cea6-96d8-48af-a96e-f5641ea4d116	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
bcd8cea6-96d8-48af-a96e-f5641ea4d116	68ce8b46-f0f3-4e24-9448-3ea2d3b89f73
bcd8cea6-96d8-48af-a96e-f5641ea4d116	6884b92f-80eb-4b10-9c23-6df19f7d7e22
bcd8cea6-96d8-48af-a96e-f5641ea4d116	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
bcd8cea6-96d8-48af-a96e-f5641ea4d116	c8857e32-963b-4ba8-af54-5d6ccddbc8c0
bcd8cea6-96d8-48af-a96e-f5641ea4d116	0a8941cd-b85b-41b6-bc41-537c6ac45377
bcd8cea6-96d8-48af-a96e-f5641ea4d116	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
bcd8cea6-96d8-48af-a96e-f5641ea4d116	7e3c66ca-47f6-4f76-b943-67b52f330137
bcd8cea6-96d8-48af-a96e-f5641ea4d116	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
bcd8cea6-96d8-48af-a96e-f5641ea4d116	83e0014b-6fcd-4e81-b3b4-eee2ff3bdb9b
6796af13-c6ab-4be8-a41c-f80de250021e	17d63288-9913-4ce9-9637-a87ebff3ad79
6796af13-c6ab-4be8-a41c-f80de250021e	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
6796af13-c6ab-4be8-a41c-f80de250021e	6884b92f-80eb-4b10-9c23-6df19f7d7e22
6796af13-c6ab-4be8-a41c-f80de250021e	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
6796af13-c6ab-4be8-a41c-f80de250021e	c8857e32-963b-4ba8-af54-5d6ccddbc8c0
6796af13-c6ab-4be8-a41c-f80de250021e	0a8941cd-b85b-41b6-bc41-537c6ac45377
6796af13-c6ab-4be8-a41c-f80de250021e	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
6796af13-c6ab-4be8-a41c-f80de250021e	7e3c66ca-47f6-4f76-b943-67b52f330137
6796af13-c6ab-4be8-a41c-f80de250021e	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
6796af13-c6ab-4be8-a41c-f80de250021e	83e0014b-6fcd-4e81-b3b4-eee2ff3bdb9b
63bfe5fa-4895-4aee-9f52-096434d16ff6	17d63288-9913-4ce9-9637-a87ebff3ad79
63bfe5fa-4895-4aee-9f52-096434d16ff6	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
63bfe5fa-4895-4aee-9f52-096434d16ff6	a2e7f1f7-7830-4ff1-bb74-e7619df5578f
63bfe5fa-4895-4aee-9f52-096434d16ff6	d2badec7-b634-41c5-aceb-6b865cf3b90c
63bfe5fa-4895-4aee-9f52-096434d16ff6	83f53d90-1475-4d83-9c63-5ff5feb4793d
63bfe5fa-4895-4aee-9f52-096434d16ff6	6884b92f-80eb-4b10-9c23-6df19f7d7e22
63bfe5fa-4895-4aee-9f52-096434d16ff6	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
63bfe5fa-4895-4aee-9f52-096434d16ff6	c8857e32-963b-4ba8-af54-5d6ccddbc8c0
63bfe5fa-4895-4aee-9f52-096434d16ff6	0a8941cd-b85b-41b6-bc41-537c6ac45377
63bfe5fa-4895-4aee-9f52-096434d16ff6	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
63bfe5fa-4895-4aee-9f52-096434d16ff6	2c4f45cb-bed0-4b99-a421-993d94702f4c
63bfe5fa-4895-4aee-9f52-096434d16ff6	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
0473f396-5a44-4aec-9722-3571aaec6138	17d63288-9913-4ce9-9637-a87ebff3ad79
0473f396-5a44-4aec-9722-3571aaec6138	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
0473f396-5a44-4aec-9722-3571aaec6138	6884b92f-80eb-4b10-9c23-6df19f7d7e22
0473f396-5a44-4aec-9722-3571aaec6138	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
0473f396-5a44-4aec-9722-3571aaec6138	c7ad8fc7-af19-4d60-98d2-11055f9b2552
0473f396-5a44-4aec-9722-3571aaec6138	9801daf1-3927-435f-91cc-01db8543732c
0473f396-5a44-4aec-9722-3571aaec6138	c8857e32-963b-4ba8-af54-5d6ccddbc8c0
0473f396-5a44-4aec-9722-3571aaec6138	0a8941cd-b85b-41b6-bc41-537c6ac45377
0473f396-5a44-4aec-9722-3571aaec6138	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
0473f396-5a44-4aec-9722-3571aaec6138	2c4f45cb-bed0-4b99-a421-993d94702f4c
0473f396-5a44-4aec-9722-3571aaec6138	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
3589320a-28aa-4ebe-bac5-7f47ad4a3266	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
3589320a-28aa-4ebe-bac5-7f47ad4a3266	a2e7f1f7-7830-4ff1-bb74-e7619df5578f
3589320a-28aa-4ebe-bac5-7f47ad4a3266	6884b92f-80eb-4b10-9c23-6df19f7d7e22
3589320a-28aa-4ebe-bac5-7f47ad4a3266	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
3589320a-28aa-4ebe-bac5-7f47ad4a3266	c8857e32-963b-4ba8-af54-5d6ccddbc8c0
3589320a-28aa-4ebe-bac5-7f47ad4a3266	0a8941cd-b85b-41b6-bc41-537c6ac45377
3589320a-28aa-4ebe-bac5-7f47ad4a3266	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
3589320a-28aa-4ebe-bac5-7f47ad4a3266	2c4f45cb-bed0-4b99-a421-993d94702f4c
3589320a-28aa-4ebe-bac5-7f47ad4a3266	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
68b65f4a-db08-4430-81a1-e0e0faac533c	6884b92f-80eb-4b10-9c23-6df19f7d7e22
68b65f4a-db08-4430-81a1-e0e0faac533c	88a0faca-d76c-444e-a80c-ffa59df84cd4
68b65f4a-db08-4430-81a1-e0e0faac533c	44970a7a-c38e-4f3e-9636-81cca9bc80d9
68b65f4a-db08-4430-81a1-e0e0faac533c	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
68b65f4a-db08-4430-81a1-e0e0faac533c	2c4f45cb-bed0-4b99-a421-993d94702f4c
68b65f4a-db08-4430-81a1-e0e0faac533c	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
4baa7fb3-05b4-4b31-82ef-16d023bd3db0	6884b92f-80eb-4b10-9c23-6df19f7d7e22
4baa7fb3-05b4-4b31-82ef-16d023bd3db0	a60ab70a-d780-40dd-bea8-9fd9b3b1adb0
4baa7fb3-05b4-4b31-82ef-16d023bd3db0	819039fd-842a-4312-8134-3661121ecf8e
4baa7fb3-05b4-4b31-82ef-16d023bd3db0	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
4baa7fb3-05b4-4b31-82ef-16d023bd3db0	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
4a31dca4-ab07-446f-8ff0-258e90837425	6884b92f-80eb-4b10-9c23-6df19f7d7e22
4a31dca4-ab07-446f-8ff0-258e90837425	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
4a31dca4-ab07-446f-8ff0-258e90837425	c7ad8fc7-af19-4d60-98d2-11055f9b2552
4a31dca4-ab07-446f-8ff0-258e90837425	9801daf1-3927-435f-91cc-01db8543732c
4a31dca4-ab07-446f-8ff0-258e90837425	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
4a31dca4-ab07-446f-8ff0-258e90837425	83e0014b-6fcd-4e81-b3b4-eee2ff3bdb9b
51ca8082-eb23-48b5-a55e-efdc79ed482f	17d63288-9913-4ce9-9637-a87ebff3ad79
51ca8082-eb23-48b5-a55e-efdc79ed482f	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
51ca8082-eb23-48b5-a55e-efdc79ed482f	c8857e32-963b-4ba8-af54-5d6ccddbc8c0
51ca8082-eb23-48b5-a55e-efdc79ed482f	0a8941cd-b85b-41b6-bc41-537c6ac45377
51ca8082-eb23-48b5-a55e-efdc79ed482f	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
51ca8082-eb23-48b5-a55e-efdc79ed482f	2c4f45cb-bed0-4b99-a421-993d94702f4c
51ca8082-eb23-48b5-a55e-efdc79ed482f	7e3c66ca-47f6-4f76-b943-67b52f330137
51ca8082-eb23-48b5-a55e-efdc79ed482f	ebc4d3bf-eb42-42a5-af51-29dcea4f56e7
51ca8082-eb23-48b5-a55e-efdc79ed482f	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	3765aa6f-d9f8-4bec-a367-2de968d9b61e
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	17d63288-9913-4ce9-9637-a87ebff3ad79
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	6884b92f-80eb-4b10-9c23-6df19f7d7e22
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	4d75c6d1-9fbe-4d5f-80f0-795bd7a5f774
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	7e3c66ca-47f6-4f76-b943-67b52f330137
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	144aa014-7507-476c-8a86-2a9636823b73
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	08668a22-6231-4923-8d2f-148c4bb3fd54
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	b5cd640c-44cf-4ce9-8782-ca7e67151f9a
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	2089f8f5-23f6-49bb-8286-4bdc6aacc251
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	3765aa6f-d9f8-4bec-a367-2de968d9b61e
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	7dc15ed8-8cd1-4d66-b49b-0de5ef3e7030
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	17d63288-9913-4ce9-9637-a87ebff3ad79
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	3c2c52e9-9857-4b41-90dc-2aad2f3c03e4
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	6884b92f-80eb-4b10-9c23-6df19f7d7e22
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	6dfd3e6e-cd5e-4637-a682-6cc41cd1ac48
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	6182fd3c-c95c-4bcc-a292-3e8b3e8fb8c4
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	83e0014b-6fcd-4e81-b3b4-eee2ff3bdb9b
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.roles (id, code, name, category, description, is_system, status, created_at) FROM stdin;
9e4907b5-4520-4378-a18a-5da444fd8eab	SUPER_ADMIN	Super Administrator	PLATFORM	Full platform governance, RBAC, DPDP 2023 security, OCAC SDC hosting & audit logs.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
747aa968-b935-4165-ab72-b312ba0f594d	STATE_DEPT_OFFICER	State Department Officer	GOVT	Statewide Directorate of SIOS oversight, VSK sync, external device approvals & MIS.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
bcd8cea6-96d8-48af-a96e-f5641ea4d116	DISTRICT_ADMIN	District Administrator	GOVT	District-level oversight (30 districts), centres, BSE roll mapping & district MIS.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
6796af13-c6ab-4be8-a41c-f80de250021e	BLOCK_ADMIN	Block Administrator	GOVT	Block-level coordination of centres, readiness, attendance & escalations.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
63bfe5fa-4895-4aee-9f52-096434d16ff6	CENTRE_ADMIN	SIOS Centre Administrator	CENTRE	Study centre operator (344 centres) verifying documents, issuing USID & managing centre.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
0473f396-5a44-4aec-9722-3571aaec6138	TEACHER	Teacher	TEACHER	Classroom teacher managing blended lessons, timetabling, attendance & grading.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
3589320a-28aa-4ebe-bac5-7f47ad4a3266	STUDENT	Student	LEARNER	Grade 10 learner accessing registration, LMS, attendance, assignments & chatbot.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
68b65f4a-db08-4430-81a1-e0e0faac533c	CONTENT_ADMIN	Content Administrator	ACADEMIC	Manages 300 Grade 10 Odia/ISL lessons, storyboards, scripts, drafts & raw assets.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
4baa7fb3-05b4-4b31-82ef-16d023bd3db0	CONTENT_APPROVER	Content Reviewer/Approver	ACADEMIC	SIOS/BSE Special Committee approving storyboards, scripts, drafts & final content.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
4a31dca4-ab07-446f-8ff0-258e90837425	ASSESSMENT_ADMIN	Assessment Administrator	ACADEMIC	Manages question banks, Bloom taxonomy assessments, scaffolding hints & auto-grading.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
51ca8082-eb23-48b5-a55e-efdc79ed482f	HELPDESK_EXEC	Helpdesk Executive	SUPPORT	L1 multi-channel helpdesk (Web/Email/Phone/SMS) logging, triaging & resolving tickets.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	TECH_SUPPORT_ADMIN	Technical Support Administrator	SUPPORT	SIOS-based & central technical team handling L2 functional & L3 API/server escalations.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
2e138d26-8c39-4ab6-80c1-1fb63567c3b0	SYSTEM_AUDITOR	System Auditor	AUDIT	Independent audit of immutable activity logs, permission changes, DPDP & SLA compliance.	t	ACTIVE	2026-12-18 15:34:05.017737+05:30
\.


--
-- Data for Name: sios_centres; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.sios_centres (id, centre_code, udise_code, name_en, name_or, state_id, district_id, block_id, address, headmaster_name, headmaster_phone_enc, headmaster_email, has_hard_drive_pack, hard_drive_synced_at, readiness_status, status, created_at, updated_at) FROM stdin;
295ccba4-7f66-49d5-a6fb-78f64c1772b9	SIOS-CTC-004	21120100402	SIOS Study Centre Cuttack-04 (Sadar)	\N	24888086-2959-44c3-ae08-cd9119a66515	2fe55ccb-121b-4f4f-972a-bef54b14d976	da80a72b-0aa0-48b3-9ec4-5e5c5b80ab6b	Ranihat High School Campus, Cuttack	Sujata Mohapatra	\N	hm.ctc04@sios.odisha.gov.in	t	2026-12-16 15:34:05.085227+05:30	READY	ACTIVE	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
162d39bb-4e40-4bbe-bf6e-24a239c3adf8	SIOS-KHO-001	21170100101	SIOS Study Centre Khordha-01 (Unit-V)	\N	24888086-2959-44c3-ae08-cd9119a66515	e6a177b8-2321-496d-91e9-a1dbb8c225e9	f6508ed6-15a3-4a2b-912a-a07c9e272638	Shiksha Soudha Campus, Unit-V, Bhubaneswar	Ramesh Chandra Panda	\N	hm.kho01@sios.odisha.gov.in	t	2026-12-16 15:34:05.085227+05:30	READY	ACTIVE	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
7fe07593-4b46-4df5-a789-ee5b3822b236	SIOS-PUR-002	21180100203	SIOS Study Centre Puri-02 (Sadar)	\N	24888086-2959-44c3-ae08-cd9119a66515	3d43f0a6-166f-423c-aba9-9bd2af58eda2	f74cf331-aa53-451d-868e-1c8559394cb2	Zilla School Road, Puri	Bikash Kumar Swain	\N	hm.pur02@sios.odisha.gov.in	f	2026-12-16 15:34:05.085227+05:30	PARTIALLY_READY	ACTIVE	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
7d909d5a-3121-4628-a0f3-e71cf674396d	SIOS-SAM-001	21030100105	SIOS Study Centre Sambalpur-01	\N	24888086-2959-44c3-ae08-cd9119a66515	d5f64396-8692-4375-9d61-b29457fac8ed	58068ff6-eb86-4aac-a663-9d6079fa33e1	Modipada Govt High School, Sambalpur	Anjali Behera	\N	hm.sam01@sios.odisha.gov.in	t	2026-12-16 15:34:05.085227+05:30	READY	ACTIVE	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: sms_dispatch_logs; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.sms_dispatch_logs (id, template_code, recipient_hash, dnd_bypass, provider_msg_id, status, dispatched_at) FROM stdin;
5e755ee0-4dd2-4a90-bc95-c917c5388a6d	USID_ISSUED	sha256:sample-learner-mobile-hash-01	t	sms-gw-20261218-001	SUCCESS	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: student_enrolments; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.student_enrolments (id, user_id, centre_id, academic_year, applicant_name, dob_encrypted, gender, guardian_name, guardian_phone_enc, usid, usid_issued_at, bse_roll_no, bse_mapped_at, bse_mapped_by, status, verified_by, verified_at, rejection_reason, submitted_at, updated_at) FROM stdin;
95edb782-c6f0-42a4-9c96-91625833be8f	57a717d2-a633-44d1-aafc-f4224f6e4a82	162d39bb-4e40-4bbe-bf6e-24a239c3adf8	2026-27	Subham Behera	enc:2010-04-12	MALE	Bijay Behera	\N	OD-SIOS-2026-00104	2026-12-13 15:34:05.085227+05:30	BSE-26-10482	2026-12-16 15:34:05.085227+05:30	\N	BSE_MAPPED	cc19b3b8-bcc7-4c95-bab5-7bcaae586553	2026-12-13 15:34:05.085227+05:30	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
c982d109-fbf5-47ef-91a5-29245df8abf8	42939e22-a730-4c80-86b7-9bec451e281b	295ccba4-7f66-49d5-a6fb-78f64c1772b9	2026-27	Prativa Nayak	enc:2010-08-19	FEMALE	Suresh Nayak	\N	\N	\N	\N	\N	\N	SUBMITTED	\N	\N	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: subjects; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.subjects (id, code, name_en, name_or, target_lessons, is_buffer, sort_order) FROM stdin;
d0292f0b-305b-4589-8ac7-1ae13b499c23	ODIA	Odia	\N	36	f	1
f9d138b9-5a10-4a14-9db2-f20ad603b7a4	ENGLISH	English	\N	21	f	2
b2055212-8e47-469e-acb3-ef5de926d2f7	MATH	Math	\N	42	f	3
30aee9ca-9d01-480d-addf-5ed42e5cb6d3	HISTORY	History	\N	12	f	4
512013d2-7c84-44b0-b835-e81366797e01	GEOGRAPHY	Geography	\N	12	f	5
4e6af40f-2ccd-4348-ba81-7d037957c777	SANSKRIT	Sanskrit	\N	30	f	6
3acbe4c7-e9e9-49c4-b1a6-ec816ed21702	HINDI	Hindi	\N	32	f	7
03a4d0c3-89b3-417b-88b2-cb20a16ef3f4	LIFE_SCI	Life Science	\N	21	f	8
3b26dbb0-b252-4e6e-8c13-c72cf706b507	PHY_SCI	Physical Science	\N	25	f	9
ef183bbd-e4f0-4a22-8692-8fef03543bc5	ICH	Indian Culture & Heritage	\N	12	f	10
f174bac2-ee55-47ba-888f-f30f62424f8a	PAINTING	Painting	\N	10	f	11
34e0b117-305e-44bb-861c-d934dc5d0cc4	HOME_SCI	Home Science	\N	7	f	12
af5f0b94-e0ba-4741-9a42-03ba74de2d0c	BUFFER	Buffer Video Lessons	\N	40	t	13
\.


--
-- Data for Name: system_audit_logs; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.system_audit_logs (id, actor_user_id, active_role, module, action, entity_type, entity_id, ip_address, metadata, created_at) FROM stdin;
beaa1dcf-a8d4-493b-a696-16b199963bff	7e95e1a2-c865-4730-86d1-20454ecb451e	STATE_DEPT_OFFICER	SECURITY	APPROVED_EXTERNAL_DEVICE	approved_external_devices	HDD-OCAC-KHO-2026-001	\N	{"orderNo": "SIOS/OD/2026/DEV-014", "compliance": "DPDP_2023"}	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: teacher_registrations; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.teacher_registrations (id, user_id, centre_id, teacher_uid, id_proof_type, id_proof_ref_enc, udise_teacher_code, subjects_taught, verified_by, verified_at, status, created_at) FROM stdin;
33527516-9b77-469d-8d2d-d1250b9ff191	d52477c9-b097-49f4-832b-2f14b22a17ea	162d39bb-4e40-4bbe-bf6e-24a239c3adf8	OD-TCH-2026-00019	UDISE	enc:TCH-UDISE-211801	21170100101-T04	["MATH", "PHY_SCI"]	\N	2026-12-08 15:34:05.085227+05:30	ACTIVE	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: teacher_training_attendance; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.teacher_training_attendance (batch_id, teacher_id, attended, marked_at) FROM stdin;
\.


--
-- Data for Name: teacher_training_batches; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.teacher_training_batches (id, title, training_type, district_id, trainer_id, scheduled_on, sop_languages, status) FROM stdin;
126a50ec-4bce-4796-a4da-26a3ccfec8fb	Khordha District Blended Classroom & LMS Induction	ANNUAL	e6a177b8-2321-496d-91e9-a1dbb8c225e9	aec56f44-3d6a-46fe-a079-f92e1352b93d	2026-12-25 15:34:05.085227+05:30	or,en	SCHEDULED
\.


--
-- Data for Name: ticket_stage_history; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.ticket_stage_history (id, ticket_id, from_level, to_level, from_status, to_status, actor_id, notes, changed_at) FROM stdin;
\.


--
-- Data for Name: user_profiles; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.user_profiles (user_id, first_name, last_name, display_name, unique_staff_id, designation, preferred_language, created_at, updated_at) FROM stdin;
7e95e1a2-c865-4730-86d1-20454ecb451e	Satyabrata	Sahu	Satyabrata Sahu (State Director)	SIOS-ST-0001	Director, SIOS Odisha	or	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
b476f6d4-17f5-4e50-a68c-a064ec0d41f5	Manoj	Rout	Manoj Rout (OCAC Admin)	OCAC-ADM-001	System & Security Admin	en	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
cc19b3b8-bcc7-4c95-bab5-7bcaae586553	Ramesh	Panda	Ramesh Panda (Khordha-01)	SIOS-CTR-001	Centre Operator / HM	or	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
d52477c9-b097-49f4-832b-2f14b22a17ea	Debasis	Mohanty	Debasis Mohanty (Teacher)	OD-TCH-2026-00019	Grade 10 Math & Science Teacher	or	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
57a717d2-a633-44d1-aafc-f4224f6e4a82	Subham	Behera	Subham Behera	\N	SIOS Grade 10 Learner	or	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
42939e22-a730-4c80-86b7-9bec451e281b	Prativa	Nayak	Prativa Nayak	\N	SIOS Grade 10 Learner	or	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
87ea173a-77ba-4ae4-b00a-7721bbaa409f	Lopamudra	Das	Lopamudra Das (Content Author)	SIOS-AUT-012	Subject Matter Expert (Odia)	or	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
9f520578-e004-4d2f-9588-00da880f6df4	Prakash	Tripathy	Dr. Prakash Tripathy (BSE)	BSE-COM-004	BSE Special Committee Member	en	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
dfee8f4d-d5dd-4e1c-98fe-07091e83944c	Smita	Pattnayak	Smita Pattnayak (Helpdesk L1)	SIOS-HD-001	Helpdesk Support Associate	or	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
b943cfeb-6def-4f3d-83ca-f5b0e910aa6f	Abhishek	Senapati	Abhishek Senapati (Tech L3)	SIOS-TS-002	Technical Support Associate	en	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
aec56f44-3d6a-46fe-a079-f92e1352b93d	Kalyani	Mishra	Kalyani Mishra (Trainer)	SIOS-TRN-001	State Training Coordinator	or	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: user_role_assignments; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.user_role_assignments (id, user_id, role_id, geo_level, state_id, district_id, block_id, centre_id, is_primary, effective_from, effective_to, assigned_by, status, created_at) FROM stdin;
8bc40cd3-9cdb-4875-8d75-878500d624ee	b476f6d4-17f5-4e50-a68c-a064ec0d41f5	9e4907b5-4520-4378-a18a-5da444fd8eab	STATE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	\N	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
f26602e2-1a1e-450e-9548-6d2865b7586e	7e95e1a2-c865-4730-86d1-20454ecb451e	747aa968-b935-4165-ab72-b312ba0f594d	STATE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	\N	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
107963ff-d803-4267-b6db-207cc05eabb8	cc19b3b8-bcc7-4c95-bab5-7bcaae586553	63bfe5fa-4895-4aee-9f52-096434d16ff6	CENTRE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	162d39bb-4e40-4bbe-bf6e-24a239c3adf8	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
6a9c1081-d926-45a0-8d6b-6b3fbb90cd73	d52477c9-b097-49f4-832b-2f14b22a17ea	0473f396-5a44-4aec-9722-3571aaec6138	CENTRE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	162d39bb-4e40-4bbe-bf6e-24a239c3adf8	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
80e0e68c-fe03-4246-afb1-dbe60bd614c6	42939e22-a730-4c80-86b7-9bec451e281b	3589320a-28aa-4ebe-bac5-7f47ad4a3266	CENTRE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	295ccba4-7f66-49d5-a6fb-78f64c1772b9	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
d5d21cfe-8a84-40bb-8bff-35c049de2b6e	57a717d2-a633-44d1-aafc-f4224f6e4a82	3589320a-28aa-4ebe-bac5-7f47ad4a3266	CENTRE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	162d39bb-4e40-4bbe-bf6e-24a239c3adf8	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
9af7a34f-7581-4d1e-a78e-056f8b321160	87ea173a-77ba-4ae4-b00a-7721bbaa409f	68b65f4a-db08-4430-81a1-e0e0faac533c	STATE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	\N	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
12527492-6573-4d56-9334-2f8ab0610803	9f520578-e004-4d2f-9588-00da880f6df4	4baa7fb3-05b4-4b31-82ef-16d023bd3db0	STATE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	\N	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
23a95511-b62a-4a3e-907d-ef972b8fa576	aec56f44-3d6a-46fe-a079-f92e1352b93d	4a31dca4-ab07-446f-8ff0-258e90837425	STATE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	\N	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
1bc65653-f12e-4aae-8ea2-9cb8641f5ceb	dfee8f4d-d5dd-4e1c-98fe-07091e83944c	51ca8082-eb23-48b5-a55e-efdc79ed482f	STATE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	\N	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
d3bc9182-b378-4076-9371-0a20f931304c	b943cfeb-6def-4f3d-83ca-f5b0e910aa6f	4ff38d74-2cd7-40a9-bfb0-fc2aefed1f97	STATE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	\N	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
3e08451c-efa7-4dbb-9d74-1c3423d4d98b	7e95e1a2-c865-4730-86d1-20454ecb451e	2e138d26-8c39-4ab6-80c1-1fb63567c3b0	STATE	24888086-2959-44c3-ae08-cd9119a66515	\N	\N	\N	t	2026-12-18 15:34:05.085227+05:30	\N	\N	ACTIVE	2026-12-18 15:34:05.085227+05:30
\.


--
-- Data for Name: user_sessions; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.user_sessions (id, user_id, token_hash, ip_address, user_agent, expires_at, revoked_at, created_at) FROM stdin;
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: harjot
--

COPY public.users (id, username, email, mobile_hash, mobile_encrypted, password_hash, password_history, password_changed_at, password_expires_at, must_change_password, failed_login_attempts, locked_until, mfa_enabled, mfa_secret_encrypted, status, last_login_at, created_at, updated_at) FROM stdin;
7e95e1a2-c865-4730-86d1-20454ecb451e	state.director	director@sios.odisha.gov.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$01	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
b476f6d4-17f5-4e50-a68c-a064ec0d41f5	ocac.sysadmin	ocac.admin@sios.odisha.gov.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$02	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
cc19b3b8-bcc7-4c95-bab5-7bcaae586553	kho.centre01	centre.kho01@sios.odisha.gov.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$03	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
d52477c9-b097-49f4-832b-2f14b22a17ea	debasis.teacher	debasis.m@sios.odisha.gov.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$04	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
57a717d2-a633-44d1-aafc-f4224f6e4a82	subham.learner	subham.b@learner.sios.odisha.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$05	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
42939e22-a730-4c80-86b7-9bec451e281b	prativa.learner	prativa.n@learner.sios.odisha.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$06	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
87ea173a-77ba-4ae4-b00a-7721bbaa409f	author.odia	author.odia@sios.odisha.gov.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$07	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
9f520578-e004-4d2f-9588-00da880f6df4	bse.committee	bse.review@sios.odisha.gov.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$08	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
dfee8f4d-d5dd-4e1c-98fe-07091e83944c	helpdesk.l1	helpdesk01@sios.odisha.gov.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$09	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
b943cfeb-6def-4f3d-83ca-f5b0e910aa6f	tech.l3	techsupport@sios.odisha.gov.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$10	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
aec56f44-3d6a-46fe-a079-f92e1352b93d	trainer.odisha	training@sios.odisha.gov.in	\N	\N	$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$11	[]	2026-12-18 15:34:05.085227+05:30	\N	f	0	\N	f	\N	ACTIVE	\N	2026-12-18 15:34:05.085227+05:30	2026-12-18 15:34:05.085227+05:30
\.


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: approved_external_devices approved_external_devices_device_serial_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.approved_external_devices
    ADD CONSTRAINT approved_external_devices_device_serial_key UNIQUE (device_serial);


--
-- Name: approved_external_devices approved_external_devices_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.approved_external_devices
    ADD CONSTRAINT approved_external_devices_pkey PRIMARY KEY (id);


--
-- Name: assessment_questions assessment_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessment_questions
    ADD CONSTRAINT assessment_questions_pkey PRIMARY KEY (id);


--
-- Name: assessment_submissions assessment_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessment_submissions
    ADD CONSTRAINT assessment_submissions_pkey PRIMARY KEY (id);


--
-- Name: assessments assessments_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_pkey PRIMARY KEY (id);


--
-- Name: chatbot_messages chatbot_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.chatbot_messages
    ADD CONSTRAINT chatbot_messages_pkey PRIMARY KEY (id);


--
-- Name: chatbot_sessions chatbot_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.chatbot_sessions
    ADD CONSTRAINT chatbot_sessions_pkey PRIMARY KEY (id);


--
-- Name: classroom_timetables classroom_timetables_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.classroom_timetables
    ADD CONSTRAINT classroom_timetables_pkey PRIMARY KEY (id);


--
-- Name: content_stage_reviews content_stage_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.content_stage_reviews
    ADD CONSTRAINT content_stage_reviews_pkey PRIMARY KEY (id);


--
-- Name: discussion_replies discussion_replies_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.discussion_replies
    ADD CONSTRAINT discussion_replies_pkey PRIMARY KEY (id);


--
-- Name: discussion_threads discussion_threads_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.discussion_threads
    ADD CONSTRAINT discussion_threads_pkey PRIMARY KEY (id);


--
-- Name: dpdp_consent_records dpdp_consent_records_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.dpdp_consent_records
    ADD CONSTRAINT dpdp_consent_records_pkey PRIMARY KEY (id);


--
-- Name: enrolment_documents enrolment_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.enrolment_documents
    ADD CONSTRAINT enrolment_documents_pkey PRIMARY KEY (id);


--
-- Name: geo_blocks geo_blocks_code_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.geo_blocks
    ADD CONSTRAINT geo_blocks_code_key UNIQUE (code);


--
-- Name: geo_blocks geo_blocks_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.geo_blocks
    ADD CONSTRAINT geo_blocks_pkey PRIMARY KEY (id);


--
-- Name: geo_districts geo_districts_code_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.geo_districts
    ADD CONSTRAINT geo_districts_code_key UNIQUE (code);


--
-- Name: geo_districts geo_districts_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.geo_districts
    ADD CONSTRAINT geo_districts_pkey PRIMARY KEY (id);


--
-- Name: geo_states geo_states_code_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.geo_states
    ADD CONSTRAINT geo_states_code_key UNIQUE (code);


--
-- Name: geo_states geo_states_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.geo_states
    ADD CONSTRAINT geo_states_pkey PRIMARY KEY (id);


--
-- Name: helpdesk_faqs helpdesk_faqs_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.helpdesk_faqs
    ADD CONSTRAINT helpdesk_faqs_pkey PRIMARY KEY (id);


--
-- Name: helpdesk_tickets helpdesk_tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.helpdesk_tickets
    ADD CONSTRAINT helpdesk_tickets_pkey PRIMARY KEY (id);


--
-- Name: helpdesk_tickets helpdesk_tickets_ticket_no_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.helpdesk_tickets
    ADD CONSTRAINT helpdesk_tickets_ticket_no_key UNIQUE (ticket_no);


--
-- Name: integration_sync_logs integration_sync_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.integration_sync_logs
    ADD CONSTRAINT integration_sync_logs_pkey PRIMARY KEY (id);


--
-- Name: learner_attendance learner_attendance_enrolment_id_lesson_id_session_date_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_attendance
    ADD CONSTRAINT learner_attendance_enrolment_id_lesson_id_session_date_key UNIQUE (enrolment_id, lesson_id, session_date);


--
-- Name: learner_attendance learner_attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_attendance
    ADD CONSTRAINT learner_attendance_pkey PRIMARY KEY (id);


--
-- Name: learner_lesson_progress learner_lesson_progress_enrolment_id_lesson_id_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_lesson_progress
    ADD CONSTRAINT learner_lesson_progress_enrolment_id_lesson_id_key UNIQUE (enrolment_id, lesson_id);


--
-- Name: learner_lesson_progress learner_lesson_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_lesson_progress
    ADD CONSTRAINT learner_lesson_progress_pkey PRIMARY KEY (id);


--
-- Name: lesson_assets lesson_assets_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.lesson_assets
    ADD CONSTRAINT lesson_assets_pkey PRIMARY KEY (id);


--
-- Name: lessons lessons_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.lessons
    ADD CONSTRAINT lessons_pkey PRIMARY KEY (id);


--
-- Name: permissions permissions_code_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_code_key UNIQUE (code);


--
-- Name: permissions permissions_module_screen_code_action_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_module_screen_code_action_key UNIQUE (module, screen_code, action);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (role_id, permission_id);


--
-- Name: roles roles_code_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_code_key UNIQUE (code);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: sios_centres sios_centres_centre_code_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.sios_centres
    ADD CONSTRAINT sios_centres_centre_code_key UNIQUE (centre_code);


--
-- Name: sios_centres sios_centres_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.sios_centres
    ADD CONSTRAINT sios_centres_pkey PRIMARY KEY (id);


--
-- Name: sios_centres sios_centres_udise_code_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.sios_centres
    ADD CONSTRAINT sios_centres_udise_code_key UNIQUE (udise_code);


--
-- Name: sms_dispatch_logs sms_dispatch_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.sms_dispatch_logs
    ADD CONSTRAINT sms_dispatch_logs_pkey PRIMARY KEY (id);


--
-- Name: student_enrolments student_enrolments_bse_roll_no_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.student_enrolments
    ADD CONSTRAINT student_enrolments_bse_roll_no_key UNIQUE (bse_roll_no);


--
-- Name: student_enrolments student_enrolments_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.student_enrolments
    ADD CONSTRAINT student_enrolments_pkey PRIMARY KEY (id);


--
-- Name: student_enrolments student_enrolments_user_id_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.student_enrolments
    ADD CONSTRAINT student_enrolments_user_id_key UNIQUE (user_id);


--
-- Name: student_enrolments student_enrolments_usid_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.student_enrolments
    ADD CONSTRAINT student_enrolments_usid_key UNIQUE (usid);


--
-- Name: subjects subjects_code_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_code_key UNIQUE (code);


--
-- Name: subjects subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_pkey PRIMARY KEY (id);


--
-- Name: system_audit_logs system_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.system_audit_logs
    ADD CONSTRAINT system_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: teacher_registrations teacher_registrations_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_registrations
    ADD CONSTRAINT teacher_registrations_pkey PRIMARY KEY (id);


--
-- Name: teacher_registrations teacher_registrations_teacher_uid_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_registrations
    ADD CONSTRAINT teacher_registrations_teacher_uid_key UNIQUE (teacher_uid);


--
-- Name: teacher_registrations teacher_registrations_user_id_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_registrations
    ADD CONSTRAINT teacher_registrations_user_id_key UNIQUE (user_id);


--
-- Name: teacher_training_attendance teacher_training_attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_training_attendance
    ADD CONSTRAINT teacher_training_attendance_pkey PRIMARY KEY (batch_id, teacher_id);


--
-- Name: teacher_training_batches teacher_training_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_training_batches
    ADD CONSTRAINT teacher_training_batches_pkey PRIMARY KEY (id);


--
-- Name: ticket_stage_history ticket_stage_history_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.ticket_stage_history
    ADD CONSTRAINT ticket_stage_history_pkey PRIMARY KEY (id);


--
-- Name: user_profiles user_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_pkey PRIMARY KEY (user_id);


--
-- Name: user_profiles user_profiles_unique_staff_id_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_unique_staff_id_key UNIQUE (unique_staff_id);


--
-- Name: user_role_assignments user_role_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_pkey PRIMARY KEY (id);


--
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (id);


--
-- Name: user_sessions user_sessions_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_token_hash_key UNIQUE (token_hash);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_mobile_hash_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_mobile_hash_key UNIQUE (mobile_hash);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: idx_audit_logs_module; Type: INDEX; Schema: public; Owner: harjot
--

CREATE INDEX idx_audit_logs_module ON public.system_audit_logs USING btree (module, action);


--
-- Name: idx_audit_logs_time; Type: INDEX; Schema: public; Owner: harjot
--

CREATE INDEX idx_audit_logs_time ON public.system_audit_logs USING btree (created_at DESC);


--
-- Name: idx_enrolments_centre_status; Type: INDEX; Schema: public; Owner: harjot
--

CREATE INDEX idx_enrolments_centre_status ON public.student_enrolments USING btree (centre_id, status);


--
-- Name: idx_helpdesk_geo_status; Type: INDEX; Schema: public; Owner: harjot
--

CREATE INDEX idx_helpdesk_geo_status ON public.helpdesk_tickets USING btree (district_id, centre_id, status);


--
-- Name: idx_sios_centres_geo; Type: INDEX; Schema: public; Owner: harjot
--

CREATE INDEX idx_sios_centres_geo ON public.sios_centres USING btree (district_id, block_id, status);


--
-- Name: idx_user_roles_active; Type: INDEX; Schema: public; Owner: harjot
--

CREATE INDEX idx_user_roles_active ON public.user_role_assignments USING btree (user_id, status);


--
-- Name: announcements announcements_district_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.geo_districts(id);


--
-- Name: announcements announcements_published_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_published_by_fkey FOREIGN KEY (published_by) REFERENCES public.users(id);


--
-- Name: approved_external_devices approved_external_devices_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.approved_external_devices
    ADD CONSTRAINT approved_external_devices_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.users(id);


--
-- Name: approved_external_devices approved_external_devices_centre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.approved_external_devices
    ADD CONSTRAINT approved_external_devices_centre_id_fkey FOREIGN KEY (centre_id) REFERENCES public.sios_centres(id);


--
-- Name: assessment_questions assessment_questions_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessment_questions
    ADD CONSTRAINT assessment_questions_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.assessments(id) ON DELETE CASCADE;


--
-- Name: assessment_submissions assessment_submissions_assessment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessment_submissions
    ADD CONSTRAINT assessment_submissions_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.assessments(id) ON DELETE CASCADE;


--
-- Name: assessment_submissions assessment_submissions_enrolment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessment_submissions
    ADD CONSTRAINT assessment_submissions_enrolment_id_fkey FOREIGN KEY (enrolment_id) REFERENCES public.student_enrolments(id) ON DELETE CASCADE;


--
-- Name: assessment_submissions assessment_submissions_graded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessment_submissions
    ADD CONSTRAINT assessment_submissions_graded_by_fkey FOREIGN KEY (graded_by) REFERENCES public.users(id);


--
-- Name: assessments assessments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: assessments assessments_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id);


--
-- Name: assessments assessments_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.assessments
    ADD CONSTRAINT assessments_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id);


--
-- Name: chatbot_messages chatbot_messages_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.chatbot_messages
    ADD CONSTRAINT chatbot_messages_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.chatbot_sessions(id) ON DELETE CASCADE;


--
-- Name: chatbot_sessions chatbot_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.chatbot_sessions
    ADD CONSTRAINT chatbot_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: classroom_timetables classroom_timetables_centre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.classroom_timetables
    ADD CONSTRAINT classroom_timetables_centre_id_fkey FOREIGN KEY (centre_id) REFERENCES public.sios_centres(id) ON DELETE CASCADE;


--
-- Name: classroom_timetables classroom_timetables_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.classroom_timetables
    ADD CONSTRAINT classroom_timetables_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id);


--
-- Name: classroom_timetables classroom_timetables_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.classroom_timetables
    ADD CONSTRAINT classroom_timetables_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id);


--
-- Name: classroom_timetables classroom_timetables_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.classroom_timetables
    ADD CONSTRAINT classroom_timetables_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.users(id);


--
-- Name: content_stage_reviews content_stage_reviews_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.content_stage_reviews
    ADD CONSTRAINT content_stage_reviews_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON DELETE CASCADE;


--
-- Name: content_stage_reviews content_stage_reviews_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.content_stage_reviews
    ADD CONSTRAINT content_stage_reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.users(id);


--
-- Name: content_stage_reviews content_stage_reviews_submitted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.content_stage_reviews
    ADD CONSTRAINT content_stage_reviews_submitted_by_fkey FOREIGN KEY (submitted_by) REFERENCES public.users(id);


--
-- Name: discussion_replies discussion_replies_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.discussion_replies
    ADD CONSTRAINT discussion_replies_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id);


--
-- Name: discussion_replies discussion_replies_thread_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.discussion_replies
    ADD CONSTRAINT discussion_replies_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES public.discussion_threads(id) ON DELETE CASCADE;


--
-- Name: discussion_threads discussion_threads_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.discussion_threads
    ADD CONSTRAINT discussion_threads_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id);


--
-- Name: discussion_threads discussion_threads_centre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.discussion_threads
    ADD CONSTRAINT discussion_threads_centre_id_fkey FOREIGN KEY (centre_id) REFERENCES public.sios_centres(id);


--
-- Name: discussion_threads discussion_threads_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.discussion_threads
    ADD CONSTRAINT discussion_threads_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id);


--
-- Name: dpdp_consent_records dpdp_consent_records_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.dpdp_consent_records
    ADD CONSTRAINT dpdp_consent_records_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: enrolment_documents enrolment_documents_enrolment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.enrolment_documents
    ADD CONSTRAINT enrolment_documents_enrolment_id_fkey FOREIGN KEY (enrolment_id) REFERENCES public.student_enrolments(id) ON DELETE CASCADE;


--
-- Name: enrolment_documents enrolment_documents_verified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.enrolment_documents
    ADD CONSTRAINT enrolment_documents_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.users(id);


--
-- Name: geo_blocks geo_blocks_district_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.geo_blocks
    ADD CONSTRAINT geo_blocks_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.geo_districts(id) ON DELETE RESTRICT;


--
-- Name: geo_districts geo_districts_state_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.geo_districts
    ADD CONSTRAINT geo_districts_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.geo_states(id) ON DELETE RESTRICT;


--
-- Name: helpdesk_tickets helpdesk_tickets_assigned_to_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.helpdesk_tickets
    ADD CONSTRAINT helpdesk_tickets_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES public.users(id);


--
-- Name: helpdesk_tickets helpdesk_tickets_centre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.helpdesk_tickets
    ADD CONSTRAINT helpdesk_tickets_centre_id_fkey FOREIGN KEY (centre_id) REFERENCES public.sios_centres(id);


--
-- Name: helpdesk_tickets helpdesk_tickets_district_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.helpdesk_tickets
    ADD CONSTRAINT helpdesk_tickets_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.geo_districts(id);


--
-- Name: helpdesk_tickets helpdesk_tickets_raised_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.helpdesk_tickets
    ADD CONSTRAINT helpdesk_tickets_raised_by_user_id_fkey FOREIGN KEY (raised_by_user_id) REFERENCES public.users(id);


--
-- Name: learner_attendance learner_attendance_centre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_attendance
    ADD CONSTRAINT learner_attendance_centre_id_fkey FOREIGN KEY (centre_id) REFERENCES public.sios_centres(id) ON DELETE CASCADE;


--
-- Name: learner_attendance learner_attendance_enrolment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_attendance
    ADD CONSTRAINT learner_attendance_enrolment_id_fkey FOREIGN KEY (enrolment_id) REFERENCES public.student_enrolments(id) ON DELETE CASCADE;


--
-- Name: learner_attendance learner_attendance_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_attendance
    ADD CONSTRAINT learner_attendance_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id);


--
-- Name: learner_attendance learner_attendance_marked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_attendance
    ADD CONSTRAINT learner_attendance_marked_by_fkey FOREIGN KEY (marked_by) REFERENCES public.users(id);


--
-- Name: learner_lesson_progress learner_lesson_progress_enrolment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_lesson_progress
    ADD CONSTRAINT learner_lesson_progress_enrolment_id_fkey FOREIGN KEY (enrolment_id) REFERENCES public.student_enrolments(id) ON DELETE CASCADE;


--
-- Name: learner_lesson_progress learner_lesson_progress_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.learner_lesson_progress
    ADD CONSTRAINT learner_lesson_progress_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON DELETE CASCADE;


--
-- Name: lesson_assets lesson_assets_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.lesson_assets
    ADD CONSTRAINT lesson_assets_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON DELETE CASCADE;


--
-- Name: lessons lessons_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.lessons
    ADD CONSTRAINT lessons_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: lessons lessons_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.lessons
    ADD CONSTRAINT lessons_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;


--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.permissions(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;


--
-- Name: sios_centres sios_centres_block_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.sios_centres
    ADD CONSTRAINT sios_centres_block_id_fkey FOREIGN KEY (block_id) REFERENCES public.geo_blocks(id) ON DELETE RESTRICT;


--
-- Name: sios_centres sios_centres_district_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.sios_centres
    ADD CONSTRAINT sios_centres_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.geo_districts(id) ON DELETE RESTRICT;


--
-- Name: sios_centres sios_centres_state_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.sios_centres
    ADD CONSTRAINT sios_centres_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.geo_states(id) ON DELETE RESTRICT;


--
-- Name: student_enrolments student_enrolments_bse_mapped_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.student_enrolments
    ADD CONSTRAINT student_enrolments_bse_mapped_by_fkey FOREIGN KEY (bse_mapped_by) REFERENCES public.users(id);


--
-- Name: student_enrolments student_enrolments_centre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.student_enrolments
    ADD CONSTRAINT student_enrolments_centre_id_fkey FOREIGN KEY (centre_id) REFERENCES public.sios_centres(id) ON DELETE RESTRICT;


--
-- Name: student_enrolments student_enrolments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.student_enrolments
    ADD CONSTRAINT student_enrolments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: student_enrolments student_enrolments_verified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.student_enrolments
    ADD CONSTRAINT student_enrolments_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.users(id);


--
-- Name: system_audit_logs system_audit_logs_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.system_audit_logs
    ADD CONSTRAINT system_audit_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id);


--
-- Name: teacher_registrations teacher_registrations_centre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_registrations
    ADD CONSTRAINT teacher_registrations_centre_id_fkey FOREIGN KEY (centre_id) REFERENCES public.sios_centres(id) ON DELETE RESTRICT;


--
-- Name: teacher_registrations teacher_registrations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_registrations
    ADD CONSTRAINT teacher_registrations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: teacher_registrations teacher_registrations_verified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_registrations
    ADD CONSTRAINT teacher_registrations_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.users(id);


--
-- Name: teacher_training_attendance teacher_training_attendance_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_training_attendance
    ADD CONSTRAINT teacher_training_attendance_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.teacher_training_batches(id) ON DELETE CASCADE;


--
-- Name: teacher_training_attendance teacher_training_attendance_teacher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_training_attendance
    ADD CONSTRAINT teacher_training_attendance_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: teacher_training_batches teacher_training_batches_district_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_training_batches
    ADD CONSTRAINT teacher_training_batches_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.geo_districts(id);


--
-- Name: teacher_training_batches teacher_training_batches_trainer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.teacher_training_batches
    ADD CONSTRAINT teacher_training_batches_trainer_id_fkey FOREIGN KEY (trainer_id) REFERENCES public.users(id);


--
-- Name: ticket_stage_history ticket_stage_history_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.ticket_stage_history
    ADD CONSTRAINT ticket_stage_history_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: ticket_stage_history ticket_stage_history_ticket_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.ticket_stage_history
    ADD CONSTRAINT ticket_stage_history_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES public.helpdesk_tickets(id) ON DELETE CASCADE;


--
-- Name: user_profiles user_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_role_assignments user_role_assignments_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.users(id);


--
-- Name: user_role_assignments user_role_assignments_block_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_block_id_fkey FOREIGN KEY (block_id) REFERENCES public.geo_blocks(id);


--
-- Name: user_role_assignments user_role_assignments_centre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_centre_id_fkey FOREIGN KEY (centre_id) REFERENCES public.sios_centres(id);


--
-- Name: user_role_assignments user_role_assignments_district_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_district_id_fkey FOREIGN KEY (district_id) REFERENCES public.geo_districts(id);


--
-- Name: user_role_assignments user_role_assignments_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE RESTRICT;


--
-- Name: user_role_assignments user_role_assignments_state_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.geo_states(id);


--
-- Name: user_role_assignments user_role_assignments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_sessions user_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: harjot
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict bCtVtGjzfWJZsZdypR1Ix0irxzzflfhI3dwkuGqOYuTe3gVfIMpbdPQnnt9dyyq

