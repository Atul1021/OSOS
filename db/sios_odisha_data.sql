-- ============================================================================
-- SIOS ODISHA - DIRECT DATABASE DATA LOAD (NO JS/TS SEED FILES)
-- Target DB: sios_odisha_v2
-- Covers: 30 Odisha Districts, Sample Blocks & Centres, 13 Roles + Full
--         Permissions Matrix, Users, DPDP Consents, External Device Approvals,
--         Student Enrolments (10+ Doc Types, USID, BSE Roll), Teachers,
--         300-Lesson Subject Catalog, 4-Stage Content Reviews, LMS Attendance,
--         Assessments w/ Scaffolding, Helpdesk L1/L2/L3 + SLAs, Training,
--         VSK/BSE/SMS/WhatsApp Integration Logs.
-- ============================================================================

BEGIN;

-- 1. STATE & ALL 30 DISTRICTS OF ODISHA
INSERT INTO geo_states (code, name_en, name_or)
VALUES ('OD', 'Odisha', 'ଓଡ଼ିଶା')
ON CONFLICT (code) DO NOTHING;

WITH st AS (SELECT id FROM geo_states WHERE code = 'OD')
INSERT INTO geo_districts (state_id, code, name_en, name_or)
SELECT st.id, d.code, d.name_en, d.name_or
FROM st
CROSS JOIN (VALUES
  ('OD-ANG', 'Angul', 'ଅନୁଗୋଳ'),
  ('OD-BAL', 'Balangir', 'ବଲାଙ୍ଗୀର'),
  ('OD-BLS', 'Balasore', 'ବାଲେଶ୍ୱର'),
  ('OD-BAR', 'Bargarh', 'ବରଗଡ଼'),
  ('OD-BHD', 'Bhadrak', 'ଭଦ୍ରକ'),
  ('OD-BOU', 'Boudh', 'ବୌଦ୍ଧ'),
  ('OD-CTC', 'Cuttack', 'କଟକ'),
  ('OD-DEO', 'Deogarh', 'ଦେବଗଡ଼'),
  ('OD-DHE', 'Dhenkanal', 'ଢେଙ୍କାନାଳ'),
  ('OD-GAJ', 'Gajapati', 'ଗଜପତି'),
  ('OD-GAN', 'Ganjam', 'ଗଞ୍ଜାମ'),
  ('OD-JAG', 'Jagatsinghpur', 'ଜଗତସିଂହପୁର'),
  ('OD-JAJ', 'Jajpur', 'ଯାଜପୁର'),
  ('OD-JHA', 'Jharsuguda', 'ଝାରସୁଗୁଡ଼ା'),
  ('OD-KAL', 'Kalahandi', 'କଳାହାଣ୍ଡି'),
  ('OD-KAN', 'Kandhamal', 'କନ୍ଧମାଳ'),
  ('OD-KEN', 'Kendrapara', 'କେନ୍ଦ୍ରାପଡ଼ା'),
  ('OD-KEO', 'Keonjhar', 'କେନ୍ଦୁଝର'),
  ('OD-KHO', 'Khordha', 'ଖୋର୍ଦ୍ଧା'),
  ('OD-KOR', 'Koraput', 'କୋରାପୁଟ'),
  ('OD-MAL', 'Malkangiri', 'ମାଲକାନଗିରି'),
  ('OD-MAY', 'Mayurbhanj', 'ମୟୂରଭଞ୍ଜ'),
  ('OD-NAB', 'Nabarangpur', 'ନବରଙ୍ଗପୁର'),
  ('OD-NAY', 'Nayagarh', 'ନୟାଗଡ଼'),
  ('OD-NUA', 'Nuapada', 'ନୂଆପଡ଼ା'),
  ('OD-PUR', 'Puri', 'ପୁରୀ'),
  ('OD-RAY', 'Rayagada', 'ରାୟଗଡ଼ା'),
  ('OD-SAM', 'Sambalpur', 'ସମ୍ବଲପୁର'),
  ('OD-SUB', 'Subarnapur', 'ସୁବର୍ଣ୍ଣପୁର'),
  ('OD-SUN', 'Sundargarh', 'ସୁନ୍ଦରଗଡ଼')
) AS d(code, name_en, name_or)
ON CONFLICT (code) DO NOTHING;

-- 2. SAMPLE BLOCKS & SIOS STUDY CENTRES
INSERT INTO geo_blocks (district_id, code, name_en)
SELECT d.id, b.code, b.name_en
FROM (VALUES
  ('OD-KHO', 'BLK-KHO-01', 'Bhubaneswar Block'),
  ('OD-CTC', 'BLK-CTC-01', 'Cuttack Sadar Block'),
  ('OD-PUR', 'BLK-PUR-01', 'Puri Sadar Block'),
  ('OD-GAN', 'BLK-GAN-01', 'Berhampur Block'),
  ('OD-SAM', 'BLK-SAM-01', 'Sambalpur Sadar Block'),
  ('OD-KOR', 'BLK-KOR-01', 'Koraput Block')
) AS b(dist_code, code, name_en)
JOIN geo_districts d ON d.code = b.dist_code
ON CONFLICT (code) DO NOTHING;

INSERT INTO sios_centres (centre_code, udise_code, name_en, state_id, district_id, block_id, address, headmaster_name, headmaster_email, has_hard_drive_pack, hard_drive_synced_at, readiness_status)
SELECT c.centre_code, c.udise_code, c.name_en, st.id, d.id, blk.id, c.address, c.hm_name, c.hm_email, c.hdd, now() - interval '2 days', c.readiness
FROM (VALUES
  ('SIOS-KHO-001', '21170100101', 'SIOS Study Centre Khordha-01 (Unit-V)', 'OD-KHO', 'BLK-KHO-01', 'Shiksha Soudha Campus, Unit-V, Bhubaneswar', 'Ramesh Chandra Panda', 'hm.kho01@sios.odisha.gov.in', TRUE, 'READY'),
  ('SIOS-CTC-004', '21120100402', 'SIOS Study Centre Cuttack-04 (Sadar)', 'OD-CTC', 'BLK-CTC-01', 'Ranihat High School Campus, Cuttack', 'Sujata Mohapatra', 'hm.ctc04@sios.odisha.gov.in', TRUE, 'READY'),
  ('SIOS-PUR-002', '21180100203', 'SIOS Study Centre Puri-02 (Sadar)', 'OD-PUR', 'BLK-PUR-01', 'Zilla School Road, Puri', 'Bikash Kumar Swain', 'hm.pur02@sios.odisha.gov.in', FALSE, 'PARTIALLY_READY'),
  ('SIOS-SAM-001', '21030100105', 'SIOS Study Centre Sambalpur-01', 'OD-SAM', 'BLK-SAM-01', 'Modipada Govt High School, Sambalpur', 'Anjali Behera', 'hm.sam01@sios.odisha.gov.in', TRUE, 'READY')
) AS c(centre_code, udise_code, name_en, dist_code, blk_code, address, hm_name, hm_email, hdd, readiness)
JOIN geo_states st ON st.code = 'OD'
JOIN geo_districts d ON d.code = c.dist_code
JOIN geo_blocks blk ON blk.code = c.blk_code
ON CONFLICT (centre_code) DO NOTHING;

-- 3. GRANULAR PERMISSIONS (MODULE + SCREEN + ACTION) & 13-ROLE PERMISSION MATRIX
INSERT INTO permissions (module, screen_code, action, code, description) VALUES
  ('users',     'user-management',     'VIEW',    'users:view',            'View user directory & role assignments'),
  ('users',     'user-management',     'ADD',     'users:add',             'Create new user accounts'),
  ('users',     'user-management',     'EDIT',    'users:edit',            'Edit user profiles, lock/unlock & reset passwords'),
  ('users',     'user-management',     'DELETE',  'users:delete',          'Deactivate/archive user accounts'),
  ('users',     'user-management',     'EXPORT',  'users:export',          'Export user directory'),
  ('roles',     'role-management',     'VIEW',    'roles:view',            'View roles, permissions & audit history'),
  ('roles',     'role-management',     'ADD',     'roles:add',             'Create new roles & permissions'),
  ('roles',     'role-management',     'EDIT',    'roles:edit',            'Modify role permissions & assign roles to users'),
  ('roles',     'role-management',     'DELETE',  'roles:delete',          'Archive custom roles or revoke assignments'),
  ('roles',     'role-management',     'EXPORT',  'roles:export',          'Export RBAC matrix & audit history'),
  ('security',  'security-settings',   'VIEW',    'security:view',         'View DPDP consent & external device approvals'),
  ('security',  'security-settings',   'EDIT',    'security:edit',         'Manage DPDP, password policies & external devices'),
  ('audit',     'audit-trails',        'VIEW',    'audit:view',            'View immutable system activity & permission logs'),
  ('audit',     'audit-trails',        'EXPORT',  'audit:export',          'Export audit trail reports'),
  ('centres',   'school-registry',     'VIEW',    'centres:view',          'View SIOS centres & hierarchy'),
  ('centres',   'school-registry',     'ADD',     'centres:add',           'Add or bulk import SIOS centres'),
  ('centres',   'school-registry',     'EDIT',    'centres:edit',          'Edit SIOS centre details & readiness'),
  ('enrolment', 'enrolment-usid',      'VIEW',    'enrolment:view',        'View student & teacher registration records'),
  ('enrolment', 'enrolment-usid',      'ADD',     'enrolment:add',         'Submit student registration & documents'),
  ('enrolment', 'enrolment-usid',      'APPROVE', 'enrolment:approve',     'Verify documents & issue USID'),
  ('enrolment', 'enrolment-usid',      'REJECT',  'enrolment:reject',      'Reject or request revision on enrolment documents'),
  ('enrolment', 'bse-mapping',         'EDIT',    'enrolment:bse_map',     'Map USID to BSE Roll No.'),
  ('content',   'content-library',     'VIEW',    'content:view',          'View Grade 10 e-content & offline packs'),
  ('content',   'content-library',     'ADD',     'content:add',           'Create storyboards, scripts, drafts & raw assets'),
  ('content',   'content-library',     'EDIT',    'content:edit',          'Edit e-content metadata & assets'),
  ('content',   'content-approvals',   'APPROVE', 'content:approve',       'Approve 4-stage content & publish'),
  ('content',   'content-approvals',   'REJECT',  'content:reject',        'Reject or request changes on content drafts'),
  ('lms',       'my-learning',         'VIEW',    'lms:view',              'Access LMS player, timetable & attendance'),
  ('lms',       'assessments',         'ADD',     'lms:add',               'Create timetables, assignments & assessments'),
  ('lms',       'assessments',         'EDIT',    'lms:edit',              'Mark attendance, auto-grade & override scores'),
  ('comms',     'communication',       'VIEW',    'comms:view',            'View announcements, forums & use AI/WhatsApp chatbot'),
  ('comms',     'communication',       'ADD',     'comms:add',             'Post announcements, forum replies & manage FAQs'),
  ('helpdesk',  'helpdesk',            'VIEW',    'helpdesk:view',         'View helpdesk tickets & SLA analytics'),
  ('helpdesk',  'helpdesk',            'ADD',     'helpdesk:add',          'Raise support tickets & grievances'),
  ('helpdesk',  'helpdesk',            'EDIT',    'helpdesk:edit',         'Triage, escalate L1/L2/L3 & resolve tickets'),
  ('helpdesk',  'helpdesk',            'EXPORT',  'helpdesk:export',       'Export grievance & SLA reports'),
  ('reports',   'mis-reports',         'VIEW',    'reports:view',          'View multi-level real-time dashboards'),
  ('reports',   'mis-reports',         'EXPORT',  'reports:export',        'Export MIS & VSK reports'),
  ('vsk',       'vsk-sync',            'EDIT',    'vsk:manage',            'Trigger & monitor VSK, BSE & API integrations')
ON CONFLICT (code) DO NOTHING;

WITH rp(role_code, perm_code) AS (
  VALUES
    -- 1. SUPER_ADMIN (all permissions)
    ('SUPER_ADMIN','users:view'),('SUPER_ADMIN','users:add'),('SUPER_ADMIN','users:edit'),('SUPER_ADMIN','users:delete'),('SUPER_ADMIN','users:export'),
    ('SUPER_ADMIN','roles:view'),('SUPER_ADMIN','roles:add'),('SUPER_ADMIN','roles:edit'),('SUPER_ADMIN','roles:delete'),('SUPER_ADMIN','roles:export'),
    ('SUPER_ADMIN','security:view'),('SUPER_ADMIN','security:edit'),('SUPER_ADMIN','audit:view'),('SUPER_ADMIN','audit:export'),
    ('SUPER_ADMIN','centres:view'),('SUPER_ADMIN','centres:add'),('SUPER_ADMIN','centres:edit'),
    ('SUPER_ADMIN','enrolment:view'),('SUPER_ADMIN','enrolment:add'),('SUPER_ADMIN','enrolment:approve'),('SUPER_ADMIN','enrolment:reject'),('SUPER_ADMIN','enrolment:bse_map'),
    ('SUPER_ADMIN','content:view'),('SUPER_ADMIN','content:add'),('SUPER_ADMIN','content:edit'),('SUPER_ADMIN','content:approve'),('SUPER_ADMIN','content:reject'),
    ('SUPER_ADMIN','lms:view'),('SUPER_ADMIN','lms:add'),('SUPER_ADMIN','lms:edit'),
    ('SUPER_ADMIN','comms:view'),('SUPER_ADMIN','comms:add'),
    ('SUPER_ADMIN','helpdesk:view'),('SUPER_ADMIN','helpdesk:add'),('SUPER_ADMIN','helpdesk:edit'),('SUPER_ADMIN','helpdesk:export'),
    ('SUPER_ADMIN','reports:view'),('SUPER_ADMIN','reports:export'),('SUPER_ADMIN','vsk:manage'),
    -- 2. STATE_DEPT_OFFICER
    ('STATE_DEPT_OFFICER','users:view'),('STATE_DEPT_OFFICER','users:add'),('STATE_DEPT_OFFICER','users:edit'),
    ('STATE_DEPT_OFFICER','roles:view'),('STATE_DEPT_OFFICER','roles:edit'),('STATE_DEPT_OFFICER','security:view'),('STATE_DEPT_OFFICER','security:edit'),
    ('STATE_DEPT_OFFICER','audit:view'),('STATE_DEPT_OFFICER','centres:view'),('STATE_DEPT_OFFICER','centres:add'),('STATE_DEPT_OFFICER','centres:edit'),
    ('STATE_DEPT_OFFICER','enrolment:view'),('STATE_DEPT_OFFICER','enrolment:approve'),('STATE_DEPT_OFFICER','enrolment:reject'),('STATE_DEPT_OFFICER','enrolment:bse_map'),
    ('STATE_DEPT_OFFICER','content:view'),('STATE_DEPT_OFFICER','content:approve'),('STATE_DEPT_OFFICER','content:reject'),
    ('STATE_DEPT_OFFICER','lms:view'),('STATE_DEPT_OFFICER','comms:view'),('STATE_DEPT_OFFICER','comms:add'),
    ('STATE_DEPT_OFFICER','helpdesk:view'),('STATE_DEPT_OFFICER','helpdesk:edit'),('STATE_DEPT_OFFICER','helpdesk:export'),
    ('STATE_DEPT_OFFICER','reports:view'),('STATE_DEPT_OFFICER','reports:export'),('STATE_DEPT_OFFICER','vsk:manage'),
    -- 3. DISTRICT_ADMIN
    ('DISTRICT_ADMIN','users:view'),('DISTRICT_ADMIN','centres:view'),('DISTRICT_ADMIN','centres:edit'),
    ('DISTRICT_ADMIN','enrolment:view'),('DISTRICT_ADMIN','enrolment:bse_map'),('DISTRICT_ADMIN','content:view'),
    ('DISTRICT_ADMIN','lms:view'),('DISTRICT_ADMIN','comms:view'),('DISTRICT_ADMIN','comms:add'),
    ('DISTRICT_ADMIN','helpdesk:view'),('DISTRICT_ADMIN','helpdesk:edit'),('DISTRICT_ADMIN','reports:view'),('DISTRICT_ADMIN','reports:export'),
    -- 4. BLOCK_ADMIN
    ('BLOCK_ADMIN','centres:view'),('BLOCK_ADMIN','enrolment:view'),('BLOCK_ADMIN','content:view'),
    ('BLOCK_ADMIN','lms:view'),('BLOCK_ADMIN','comms:view'),('BLOCK_ADMIN','comms:add'),
    ('BLOCK_ADMIN','helpdesk:view'),('BLOCK_ADMIN','helpdesk:edit'),('BLOCK_ADMIN','reports:view'),('BLOCK_ADMIN','reports:export'),
    -- 5. CENTRE_ADMIN
    ('CENTRE_ADMIN','centres:view'),('CENTRE_ADMIN','enrolment:view'),('CENTRE_ADMIN','enrolment:add'),
    ('CENTRE_ADMIN','enrolment:approve'),('CENTRE_ADMIN','enrolment:reject'),('CENTRE_ADMIN','content:view'),
    ('CENTRE_ADMIN','lms:view'),('CENTRE_ADMIN','comms:view'),('CENTRE_ADMIN','comms:add'),
    ('CENTRE_ADMIN','helpdesk:view'),('CENTRE_ADMIN','helpdesk:add'),('CENTRE_ADMIN','reports:view'),
    -- 6. TEACHER
    ('TEACHER','centres:view'),('TEACHER','enrolment:view'),('TEACHER','content:view'),
    ('TEACHER','lms:view'),('TEACHER','lms:add'),('TEACHER','lms:edit'),
    ('TEACHER','comms:view'),('TEACHER','comms:add'),('TEACHER','helpdesk:view'),('TEACHER','helpdesk:add'),('TEACHER','reports:view'),
    -- 7. STUDENT
    ('STUDENT','enrolment:view'),('STUDENT','enrolment:add'),('STUDENT','content:view'),
    ('STUDENT','lms:view'),('STUDENT','comms:view'),('STUDENT','comms:add'),
    ('STUDENT','helpdesk:view'),('STUDENT','helpdesk:add'),('STUDENT','reports:view'),
    -- 8. CONTENT_ADMIN
    ('CONTENT_ADMIN','content:view'),('CONTENT_ADMIN','content:add'),('CONTENT_ADMIN','content:edit'),
    ('CONTENT_ADMIN','lms:view'),('CONTENT_ADMIN','helpdesk:add'),('CONTENT_ADMIN','reports:view'),
    -- 9. CONTENT_APPROVER
    ('CONTENT_APPROVER','content:view'),('CONTENT_APPROVER','content:approve'),('CONTENT_APPROVER','content:reject'),
    ('CONTENT_APPROVER','lms:view'),('CONTENT_APPROVER','reports:view'),
    -- 10. ASSESSMENT_ADMIN
    ('ASSESSMENT_ADMIN','content:view'),('ASSESSMENT_ADMIN','lms:view'),('ASSESSMENT_ADMIN','lms:add'),('ASSESSMENT_ADMIN','lms:edit'),
    ('ASSESSMENT_ADMIN','reports:view'),('ASSESSMENT_ADMIN','reports:export'),
    -- 11. HELPDESK_EXEC
    ('HELPDESK_EXEC','centres:view'),('HELPDESK_EXEC','enrolment:view'),('HELPDESK_EXEC','comms:view'),('HELPDESK_EXEC','comms:add'),
    ('HELPDESK_EXEC','helpdesk:view'),('HELPDESK_EXEC','helpdesk:add'),('HELPDESK_EXEC','helpdesk:edit'),('HELPDESK_EXEC','helpdesk:export'),
    ('HELPDESK_EXEC','reports:view'),
    -- 12. TECH_SUPPORT_ADMIN
    ('TECH_SUPPORT_ADMIN','audit:view'),('TECH_SUPPORT_ADMIN','centres:view'),('TECH_SUPPORT_ADMIN','enrolment:view'),
    ('TECH_SUPPORT_ADMIN','content:view'),('TECH_SUPPORT_ADMIN','lms:view'),('TECH_SUPPORT_ADMIN','helpdesk:view'),
    ('TECH_SUPPORT_ADMIN','helpdesk:edit'),('TECH_SUPPORT_ADMIN','reports:view'),('TECH_SUPPORT_ADMIN','vsk:manage'),
    -- 13. SYSTEM_AUDITOR
    ('SYSTEM_AUDITOR','users:view'),('SYSTEM_AUDITOR','roles:view'),('SYSTEM_AUDITOR','security:view'),
    ('SYSTEM_AUDITOR','audit:view'),('SYSTEM_AUDITOR','audit:export'),('SYSTEM_AUDITOR','centres:view'),
    ('SYSTEM_AUDITOR','enrolment:view'),('SYSTEM_AUDITOR','content:view'),('SYSTEM_AUDITOR','helpdesk:view'),
    ('SYSTEM_AUDITOR','reports:view'),('SYSTEM_AUDITOR','reports:export')
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM rp
JOIN roles r ON r.code = rp.role_code
JOIN permissions p ON p.code = rp.perm_code
ON CONFLICT DO NOTHING;

-- 4. SAMPLE USERS FOR KEY ROLES + DPDP CONSENT + EXTERNAL DEVICE APPROVAL
INSERT INTO users (username, email, password_hash, status) VALUES
  ('state.director',  'director@sios.odisha.gov.in',     '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$01', 'ACTIVE'),
  ('ocac.sysadmin',   'ocac.admin@sios.odisha.gov.in',   '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$02', 'ACTIVE'),
  ('kho.centre01',    'centre.kho01@sios.odisha.gov.in', '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$03', 'ACTIVE'),
  ('debasis.teacher', 'debasis.m@sios.odisha.gov.in',    '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$04', 'ACTIVE'),
  ('subham.learner',  'subham.b@learner.sios.odisha.in', '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$05', 'ACTIVE'),
  ('prativa.learner', 'prativa.n@learner.sios.odisha.in','$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$06', 'ACTIVE'),
  ('author.odia',     'author.odia@sios.odisha.gov.in',  '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$07', 'ACTIVE'),
  ('bse.committee',   'bse.review@sios.odisha.gov.in',   '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$08', 'ACTIVE'),
  ('helpdesk.l1',     'helpdesk01@sios.odisha.gov.in',   '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$09', 'ACTIVE'),
  ('tech.l3',         'techsupport@sios.odisha.gov.in',  '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$10', 'ACTIVE'),
  ('trainer.odisha',  'training@sios.odisha.gov.in',     '$argon2id$v=19$m=65536,t=3,p=1$placeholderhash$11', 'ACTIVE')
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_profiles (user_id, first_name, last_name, display_name, unique_staff_id, designation, preferred_language)
SELECT u.id, p.fn, p.ln, p.dn, p.uid, p.desig, p.lang
FROM (VALUES
  ('director@sios.odisha.gov.in',      'Satyabrata', 'Sahu',     'Satyabrata Sahu (State Director)', 'SIOS-ST-0001', 'Director, SIOS Odisha', 'or'),
  ('ocac.admin@sios.odisha.gov.in',    'Manoj',      'Rout',     'Manoj Rout (OCAC Admin)',          'OCAC-ADM-001', 'System & Security Admin', 'en'),
  ('centre.kho01@sios.odisha.gov.in',  'Ramesh',     'Panda',    'Ramesh Panda (Khordha-01)',        'SIOS-CTR-001', 'Centre Operator / HM', 'or'),
  ('debasis.m@sios.odisha.gov.in',     'Debasis',    'Mohanty',  'Debasis Mohanty (Teacher)',        'OD-TCH-2026-00019', 'Grade 10 Math & Science Teacher', 'or'),
  ('subham.b@learner.sios.odisha.in',  'Subham',     'Behera',   'Subham Behera',                    NULL, 'SIOS Grade 10 Learner', 'or'),
  ('prativa.n@learner.sios.odisha.in', 'Prativa',    'Nayak',    'Prativa Nayak',                    NULL, 'SIOS Grade 10 Learner', 'or'),
  ('author.odia@sios.odisha.gov.in',   'Lopamudra',  'Das',      'Lopamudra Das (Content Author)',   'SIOS-AUT-012', 'Subject Matter Expert (Odia)', 'or'),
  ('bse.review@sios.odisha.gov.in',    'Prakash',    'Tripathy', 'Dr. Prakash Tripathy (BSE)',       'BSE-COM-004',  'BSE Special Committee Member', 'en'),
  ('helpdesk01@sios.odisha.gov.in',    'Smita',      'Pattnayak','Smita Pattnayak (Helpdesk L1)',    'SIOS-HD-001',  'Helpdesk Support Associate', 'or'),
  ('techsupport@sios.odisha.gov.in',   'Abhishek',   'Senapati', 'Abhishek Senapati (Tech L3)',      'SIOS-TS-002',  'Technical Support Associate', 'en'),
  ('training@sios.odisha.gov.in',      'Kalyani',    'Mishra',   'Kalyani Mishra (Trainer)',         'SIOS-TRN-001', 'State Training Coordinator', 'or')
) AS p(email, fn, ln, dn, uid, desig, lang)
JOIN users u ON u.email = p.email
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO user_role_assignments (user_id, role_id, geo_level, state_id, centre_id, is_primary)
SELECT u.id, r.id,
  CASE WHEN c.id IS NOT NULL THEN 'CENTRE'::geo_level_enum ELSE 'STATE'::geo_level_enum END,
  st.id, c.id, TRUE
FROM (VALUES
  ('director@sios.odisha.gov.in',      'STATE_DEPT_OFFICER', NULL),
  ('ocac.admin@sios.odisha.gov.in',    'SUPER_ADMIN',        NULL),
  ('centre.kho01@sios.odisha.gov.in',  'CENTRE_ADMIN',       'SIOS-KHO-001'),
  ('debasis.m@sios.odisha.gov.in',     'TEACHER',            'SIOS-KHO-001'),
  ('subham.b@learner.sios.odisha.in',  'STUDENT',            'SIOS-KHO-001'),
  ('prativa.n@learner.sios.odisha.in', 'STUDENT',            'SIOS-CTC-004'),
  ('author.odia@sios.odisha.gov.in',   'CONTENT_ADMIN',      NULL),
  ('bse.review@sios.odisha.gov.in',    'CONTENT_APPROVER',   NULL),
  ('helpdesk01@sios.odisha.gov.in',    'HELPDESK_EXEC',      NULL),
  ('techsupport@sios.odisha.gov.in',   'TECH_SUPPORT_ADMIN', NULL),
  ('training@sios.odisha.gov.in',      'ASSESSMENT_ADMIN',   NULL),
  ('director@sios.odisha.gov.in',      'SYSTEM_AUDITOR',     NULL)
) AS m(email, rcode, ccode)
JOIN users u ON u.email = m.email
JOIN roles r ON r.code = m.rcode
JOIN geo_states st ON st.code = 'OD'
LEFT JOIN sios_centres c ON c.centre_code = m.ccode;

INSERT INTO dpdp_consent_records (user_id, consent_version, purpose, granted)
SELECT id, 'DPDP-2023-v1.0', 'SIOS Odisha Enrolment, LMS & Assessment Processing', TRUE
FROM users;

INSERT INTO approved_external_devices (centre_id, device_serial, device_type, approved_by, approval_order_no)
SELECT c.id, 'HDD-OCAC-KHO-2026-001', 'HARD_DRIVE', u.id, 'SIOS/OD/2026/DEV-014'
FROM sios_centres c, users u
WHERE c.centre_code = 'SIOS-KHO-001' AND u.email = 'director@sios.odisha.gov.in'
ON CONFLICT (device_serial) DO NOTHING;

-- 5. STUDENT ENROLMENTS (USID + BSE ROLL), DOCUMENTS & TEACHER REGISTRATION
INSERT INTO student_enrolments (user_id, centre_id, applicant_name, dob_encrypted, gender, guardian_name, usid, usid_issued_at, bse_roll_no, bse_mapped_at, status, verified_by, verified_at)
SELECT u.id, c.id, e.name, e.dob_enc, e.gender, e.guardian, e.usid,
  CASE WHEN e.usid IS NOT NULL THEN now() - interval '5 days' ELSE NULL END,
  e.bse_roll,
  CASE WHEN e.bse_roll IS NOT NULL THEN now() - interval '2 days' ELSE NULL END,
  e.status::enrolment_status_enum,
  CASE WHEN e.usid IS NOT NULL THEN ver.id ELSE NULL END,
  CASE WHEN e.usid IS NOT NULL THEN now() - interval '5 days' ELSE NULL END
FROM (VALUES
  ('subham.b@learner.sios.odisha.in',  'SIOS-KHO-001', 'Subham Behera', 'enc:2010-04-12', 'MALE',   'Bijay Behera',  'OD-SIOS-2026-00104', 'BSE-26-10482', 'BSE_MAPPED'),
  ('prativa.n@learner.sios.odisha.in', 'SIOS-CTC-004', 'Prativa Nayak', 'enc:2010-08-19', 'FEMALE', 'Suresh Nayak',  NULL,                 NULL,           'SUBMITTED')
) AS e(email, ccode, name, dob_enc, gender, guardian, usid, bse_roll, status)
JOIN users u ON u.email = e.email
JOIN sios_centres c ON c.centre_code = e.ccode
JOIN users ver ON ver.email = 'centre.kho01@sios.odisha.gov.in'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO enrolment_documents (enrolment_id, document_type, document_ref_enc, document_ref_mask, file_object_key, file_mime_type, verified_status)
SELECT se.id,
  CASE WHEN se.usid IS NOT NULL THEN 'APAAR'::document_type_enum ELSE 'CLASS_4_TC'::document_type_enum END,
  'enc:DOC-REF-2026',
  CASE WHEN se.usid IS NOT NULL THEN 'APAAR-XXXX-2093' ELSE 'TC-CTC-XXXX-771' END,
  'ocac-sdc/enrolments/' || se.id || '/primary-doc.pdf',
  'application/pdf',
  CASE WHEN se.usid IS NOT NULL THEN 'APPROVED'::approval_decision_enum ELSE 'PENDING'::approval_decision_enum END
FROM student_enrolments se;

INSERT INTO teacher_registrations (user_id, centre_id, teacher_uid, id_proof_type, id_proof_ref_enc, udise_teacher_code, subjects_taught, verified_at)
SELECT u.id, c.id, 'OD-TCH-2026-00019', 'UDISE'::document_type_enum, 'enc:TCH-UDISE-211801', '21170100101-T04', '["MATH","PHY_SCI"]'::jsonb, now() - interval '10 days'
FROM users u, sios_centres c
WHERE u.email = 'debasis.m@sios.odisha.gov.in' AND c.centre_code = 'SIOS-KHO-001'
ON CONFLICT (user_id) DO NOTHING;

-- 6. SAMPLE LESSONS, CHUNKED ASSETS & 4-STAGE REVIEWS
INSERT INTO lessons (subject_id, chapter_number, title_en, title_or, learning_outcome_code, learning_outcome_desc, primary_language, total_duration_mins, tripartite_intro, tripartite_explain, has_isl_interpreter, has_captions, current_stage, approval_cert_no, published_at, created_by)
SELECT s.id, l.ch, l.t_en, l.t_or, l.lo_code, l.lo_desc, l.lang, l.dur, l.intro, l.expl, TRUE, TRUE, l.stage::content_stage_enum, l.cert,
  CASE WHEN l.stage = 'PUBLISHED' THEN now() - interval '3 days' ELSE NULL END,
  u.id
FROM (VALUES
  ('MATH',     1, 'Linear Equations in Two Variables', 'ଦୁଇଟି ଚଳରାଶି ବିଶିଷ୍ଟ ରୈଖିକ ସମୀକରଣ', 'LO-MA-10.4', 'Solve linear equations using substitution and elimination in real-life word problems.', 'or', 20, 'Daily market budgeting and distance-time examples.', 'Step-by-step elimination method + common sign-reversal misconceptions.', 'PUBLISHED', 'SIOS-BSE-CERT-2026-001'),
  ('ODIA',     1, 'Sarala Gadya O Vyakarana', 'ସରଳ ଗଦ୍ୟ ଓ ବ୍ୟାକରଣ', 'LO-OR-10.1', 'Analyse prose structure, Sandhi and Samasa in Odia literature.', 'or', 15, 'Everyday Odia idioms and storytelling context.', 'Detailed breakdown of Samasa types with literary examples.', 'PUBLISHED', 'SIOS-BSE-CERT-2026-002'),
  ('LIFE_SCI', 1, 'Nutrition and Respiration', 'ପୋଷଣ ଓ ଶ୍ୱସନ', 'LO-LS-10.5', 'Explain autotrophic/heterotrophic nutrition and cellular respiration.', 'or', 20, 'How plants and humans convert food into energy.', 'Animated 3D diagram of photosynthesis and ATP cycle.', 'CONTENT_DRAFT', NULL)
) AS l(scode, ch, t_en, t_or, lo_code, lo_desc, lang, dur, intro, expl, stage, cert)
JOIN subjects s ON s.code = l.scode
JOIN users u ON u.email = 'author.odia@sios.odisha.gov.in';

INSERT INTO lesson_assets (lesson_id, chunk_order, chunk_duration_mins, media_type, file_format, raw_file_key, final_file_key, offline_ready, low_ram_compat)
SELECT l.id, 1, 10, 'VIDEO_2D_ANIMATION'::media_type_enum, 'MP4',
  'ocac-sdc/raw/' || l.id || '/part1.prproj',
  'ocac-sdc/final/' || l.id || '/part1-hd-isl.mp4',
  TRUE, TRUE
FROM lessons l;

INSERT INTO content_stage_reviews (lesson_id, stage, submitted_by, sla_due_at, reviewer_id, decision, written_approval_ref, feedback_notes, reviewed_at)
SELECT l.id, l.current_stage, auth.id, now() + interval '3 days', rev.id,
  CASE WHEN l.current_stage = 'PUBLISHED' THEN 'APPROVED'::approval_decision_enum ELSE 'PENDING'::approval_decision_enum END,
  l.approval_cert_no,
  CASE WHEN l.current_stage = 'PUBLISHED' THEN 'Approved by SIOS/BSE Special Committee with ISL & captions verified.' ELSE 'Under 4-day review.' END,
  CASE WHEN l.current_stage = 'PUBLISHED' THEN now() - interval '3 days' ELSE NULL END
FROM lessons l, users auth, users rev
WHERE auth.email = 'author.odia@sios.odisha.gov.in' AND rev.email = 'bse.review@sios.odisha.gov.in';

-- 7. LMS: TIMETABLE, ATTENDANCE, PROGRESS, ASSESSMENTS & AUTO-GRADING
INSERT INTO classroom_timetables (centre_id, teacher_id, subject_id, lesson_id, day_of_week, start_time, end_time, mode)
SELECT c.id, t.id, s.id, l.id, 1, '10:00', '10:45', 'BLENDED'
FROM sios_centres c, users t, subjects s, lessons l
WHERE c.centre_code = 'SIOS-KHO-001' AND t.email = 'debasis.m@sios.odisha.gov.in' AND s.code = 'MATH' AND l.subject_id = s.id
LIMIT 1;

INSERT INTO learner_attendance (enrolment_id, centre_id, lesson_id, session_date, status, marked_by)
SELECT se.id, se.centre_id, l.id, CURRENT_DATE, 'PRESENT', t.id
FROM student_enrolments se, lessons l, users t
WHERE se.usid = 'OD-SIOS-2026-00104' AND l.learning_outcome_code = 'LO-MA-10.4' AND t.email = 'debasis.m@sios.odisha.gov.in'
ON CONFLICT DO NOTHING;

INSERT INTO learner_lesson_progress (enrolment_id, lesson_id, progress_pct, last_position_sec, offline_synced, completed_at)
SELECT se.id, l.id, 100, 600, TRUE, now() - interval '1 day'
FROM student_enrolments se, lessons l
WHERE se.usid = 'OD-SIOS-2026-00104' AND l.learning_outcome_code = 'LO-MA-10.4'
ON CONFLICT DO NOTHING;

INSERT INTO assessments (subject_id, lesson_id, title, assessment_type, bloom_level, total_marks, auto_grade, created_by)
SELECT s.id, l.id, 'Linear Equations Check-for-Understanding (Grade 10)', 'CHECK_FOR_UNDERSTANDING', 'Apply & Analyze', 10, TRUE, t.id
FROM subjects s, lessons l, users t
WHERE s.code = 'MATH' AND l.subject_id = s.id AND t.email = 'debasis.m@sios.odisha.gov.in'
LIMIT 1;

INSERT INTO assessment_questions (assessment_id, question_order, question_type, prompt_en, prompt_or, options_json, correct_answer, scaffolding_hints, explanation_fb, marks)
SELECT a.id, 1, 'MCQ', 'Solve for x: 2x + 4 = 14', 'x ର ମୂଲ୍ୟ ନିର୍ଣ୍ଣୟ କର: 2x + 4 = 14',
  '["3","5","7","9"]'::jsonb, '1'::jsonb,
  '["Subtract 4 from both sides first.","Divide both sides by 2."]'::jsonb,
  '2x + 4 = 14 -> 2x = 10 -> x = 5.', 5
FROM assessments a LIMIT 1;

INSERT INTO assessment_submissions (assessment_id, enrolment_id, responses_json, auto_score, final_score, feedback_text, graded_at)
SELECT a.id, se.id, '{"q1":1}'::jsonb, 5.00, 5.00, 'Auto-graded: Correct! Good mastery of linear balancing.', now() - interval '1 day'
FROM assessments a, student_enrolments se
WHERE se.usid = 'OD-SIOS-2026-00104'
LIMIT 1;

-- 8. COMMUNICATION, HELPDESK (L1/L2/L3 + SLAs), TRAINING & INTEGRATIONS
INSERT INTO announcements (title, body, audience, published_by)
SELECT 'Grade 10 SIOS Term-1 E-Content Live (Odia & English)',
  'Chunked 5–20 min videos with ISL interpreter and offline <2GB RAM ePUB packs are live across all 344 centres.',
  'ALL', u.id
FROM users u WHERE u.email = 'director@sios.odisha.gov.in';

INSERT INTO helpdesk_faqs (category, question_en, answer_en, sort_order) VALUES
  ('Enrolment', 'Which documents are accepted for SIOS Grade 10 registration?', 'Aadhaar, PAN, Voter ID, Driving License, Class 4 Pass TC, Local MLC Undertaking, Parent Request + Parent Govt ID, UDISE, APAAR, or State Student Registry.', 1),
  ('SLA', 'What are the helpdesk SLA timelines?', 'Acknowledgement within 24 working hours; query resolution within 2 working days; grievance resolution within 7 working days.', 2);

INSERT INTO helpdesk_tickets (ticket_no, raised_by_user_id, centre_id, district_id, channel, category, severity, escalation_level, assigned_to, title, description, status, resolution_mode, ack_due_at, acknowledged_at, sla_due_at, resolved_at)
SELECT t.tno, u.id, c.id, c.district_id, t.chan::ticket_channel_enum, t.cat::ticket_category_enum, t.sev::ticket_severity_enum,
  t.lvl::escalation_level_enum, asg.id, t.title, t.descr, t.stat::ticket_status_enum, t.rmode::resolution_mode_enum,
  now() + interval '24 hours', now() - interval '10 hours', now() + interval '48 hours',
  CASE WHEN t.stat = 'RESOLVED' THEN now() - interval '2 hours' ELSE NULL END
FROM (VALUES
  ('SIOS-HD-1001', 'SIOS-KHO-001', 'WEB_PORTAL', 'SOFTWARE', 'MEDIUM', 'L1_HELPDESK',  'RESOLVED',    'REMOTE',    'Offline ePUB sync timeout on 2GB tablet', 'Learner reported ePUB timeout on 2GB Android tablet; resolved remotely via cache clear.'),
  ('SIOS-HD-1002', 'SIOS-CTC-004', 'SMS',        'HARDWARE', 'HIGH',   'L2_FUNCTIONAL','ESCALATED',   'ON_GROUND', 'Projector HDMI port issue in blended class', 'Centre requested on-ground hardware support for classroom projector.'),
  ('SIOS-HD-1003', 'SIOS-PUR-002', 'PHONE',      'BSE_MAPPING','HIGH', 'L3_TECHNICAL', 'IN_PROGRESS', 'REMOTE',    'BSE Roll mapping API validation timeout', 'Batch CSV validation timed out on 450 records; L3 investigating.')
) AS t(tno, ccode, chan, cat, sev, lvl, stat, rmode, title, descr)
JOIN sios_centres c ON c.centre_code = t.ccode
JOIN users u ON u.email = 'centre.kho01@sios.odisha.gov.in'
JOIN users asg ON asg.email = CASE WHEN t.lvl = 'L3_TECHNICAL' THEN 'techsupport@sios.odisha.gov.in' ELSE 'helpdesk01@sios.odisha.gov.in' END
ON CONFLICT (ticket_no) DO NOTHING;

INSERT INTO teacher_training_batches (title, training_type, district_id, trainer_id, scheduled_on, sop_languages, status)
SELECT 'Khordha District Blended Classroom & LMS Induction', 'ANNUAL', d.id, u.id, now() + interval '7 days', 'or,en', 'SCHEDULED'
FROM geo_districts d, users u
WHERE d.code = 'OD-KHO' AND u.email = 'training@sios.odisha.gov.in';

INSERT INTO integration_sync_logs (provider, operation, direction, correlation_id, request_summary, response_code, status) VALUES
  ('VSK_ODISHA',       'SYNC_DAILY_ATTENDANCE_OUTCOMES', 'OUTBOUND', 'vsk-20261218-01', '{"centres":344,"learners":12500}'::jsonb, 200, 'SUCCESS'),
  ('BSE_ODISHA',       'MAP_USID_TO_ROLL_NO',            'OUTBOUND', 'bse-20261218-01', '{"mappedCount":1}'::jsonb, 200, 'SUCCESS'),
  ('WHATSAPP_BUSINESS','INBOUND_FAQ_QUERY',              'INBOUND',  'wa-20261218-01',  '{"query":"USID","lang":"or"}'::jsonb, 200, 'SUCCESS');

INSERT INTO sms_dispatch_logs (template_code, recipient_hash, dnd_bypass, provider_msg_id, status) VALUES
  ('USID_ISSUED', 'sha256:sample-learner-mobile-hash-01', TRUE, 'sms-gw-20261218-001', 'SUCCESS');

INSERT INTO system_audit_logs (actor_user_id, active_role, module, action, entity_type, entity_id, metadata)
SELECT u.id, 'STATE_DEPT_OFFICER', 'SECURITY', 'APPROVED_EXTERNAL_DEVICE', 'approved_external_devices', 'HDD-OCAC-KHO-2026-001',
  '{"orderNo":"SIOS/OD/2026/DEV-014","compliance":"DPDP_2023"}'::jsonb
FROM users u WHERE u.email = 'director@sios.odisha.gov.in';

COMMIT;
