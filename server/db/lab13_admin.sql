-- Lab 13: administrator accounts and section capacity.
-- Run AFTER schema.sql, seed.sql, and lab12_faculty.sql:
--   psql -h localhost -U postgres -d csc425_practice -f server/db/lab13_admin.sql
-- Safe to run again: existing tables and rows are kept.
-- Every person, account, and password here is fictional and for class demos only.

-- Administrators who manage accounts, sections, and enrollments.
CREATE TABLE IF NOT EXISTS student_dashboard.administrators (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_number varchar(10)  NOT NULL UNIQUE CHECK (employee_number ~ '^A[0-9]{4}$'),
  first_name      varchar(60)  NOT NULL CHECK (btrim(first_name) <> ''),
  last_name       varchar(60)  NOT NULL CHECK (btrim(last_name) <> ''),
  email           varchar(254) NOT NULL UNIQUE CHECK (email = lower(email))
);

-- An admin account links to an administrators row, the same way a faculty
-- account links to a faculty row.
ALTER TABLE student_dashboard.app_users
  ADD COLUMN IF NOT EXISTS admin_id integer UNIQUE REFERENCES student_dashboard.administrators (id) ON DELETE CASCADE;

-- Replace the Lab 12 role checks (student and faculty only) with checks that
-- also allow admin. Dropping by name first keeps this file safe to run again.
ALTER TABLE student_dashboard.app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
ALTER TABLE student_dashboard.app_users DROP CONSTRAINT IF EXISTS app_users_check;
ALTER TABLE student_dashboard.app_users DROP CONSTRAINT IF EXISTS app_users_role_valid;
ALTER TABLE student_dashboard.app_users DROP CONSTRAINT IF EXISTS app_users_role_link;
ALTER TABLE student_dashboard.app_users
  ADD CONSTRAINT app_users_role_valid CHECK (role IN ('student', 'faculty', 'admin'));
-- Each account links to exactly one person row that matches its role.
ALTER TABLE student_dashboard.app_users
  ADD CONSTRAINT app_users_role_link CHECK (
       (role = 'student' AND student_id IS NOT NULL AND faculty_id IS NULL AND admin_id IS NULL)
    OR (role = 'faculty' AND faculty_id IS NOT NULL AND student_id IS NULL AND admin_id IS NULL)
    OR (role = 'admin'   AND admin_id   IS NOT NULL AND student_id IS NULL AND faculty_id IS NULL));

-- How many students a section can hold. Existing sections get 30 seats.
ALTER TABLE student_dashboard.course_sections
  ADD COLUMN IF NOT EXISTS capacity integer NOT NULL DEFAULT 30 CHECK (capacity BETWEEN 1 AND 300);

-- ---------- Sample data (fictional) ----------

INSERT INTO student_dashboard.administrators (employee_number, first_name, last_name, email) VALUES
  ('A1001', 'Jamie', 'Rivera', 'jamie.rivera@example.edu')
ON CONFLICT (employee_number) DO NOTHING;

INSERT INTO student_dashboard.app_users (login_email, password_hash, role, admin_id)
SELECT 'jamie.rivera@example.edu', crypt('AdminDemo1!', gen_salt('bf')), 'admin', a.id
FROM student_dashboard.administrators a WHERE a.employee_number = 'A1001'
ON CONFLICT (login_email) DO NOTHING;

-- Check that the data was saved:
SELECT u.login_email, u.role, u.is_active,
       COALESCE(a.first_name || ' ' || a.last_name, f.first_name || ' ' || f.last_name,
                s.first_name || ' ' || s.last_name) AS name
FROM student_dashboard.app_users u
LEFT JOIN student_dashboard.administrators a ON a.id = u.admin_id
LEFT JOIN student_dashboard.faculty f ON f.id = u.faculty_id
LEFT JOIN student_dashboard.students s ON s.id = u.student_id
ORDER BY u.role, u.login_email;
