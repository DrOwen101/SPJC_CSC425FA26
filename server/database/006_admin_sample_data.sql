INSERT INTO student_dashboard.admins (first_name, last_name, email, password_hash)
VALUES ('Fred', 'Heffley', 'fred.heffley@example.test', crypt('admin-demo-1', gen_salt('bf')))
ON CONFLICT (email) DO NOTHING;

INSERT INTO student_dashboard.attendance_records (enrollment_id, class_date, status, recorded_by)
SELECT e.id, dates.d::date, 'absent', cs.faculty_id
FROM student_dashboard.enrollments e
JOIN student_dashboard.course_sections cs ON cs.id = e.section_id
JOIN student_dashboard.courses c ON c.id = cs.course_id
CROSS JOIN (VALUES ('2026-10-06'), ('2026-10-13'), ('2026-10-20')) AS dates(d)
WHERE c.code = 'TOU150' AND e.student_id = (SELECT min(id) FROM student_dashboard.students)
ON CONFLICT (enrollment_id, class_date) DO NOTHING;

WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY section_id ORDER BY student_id) AS rn
  FROM student_dashboard.enrollments
)
UPDATE student_dashboard.enrollments e
SET final_grade = CASE r.rn WHEN 1 THEN 'B' WHEN 2 THEN 'A' WHEN 3 THEN 'D' ELSE 'C' END,
    grade_posted_at = now(), updated_at = now()
FROM ranked r
WHERE r.id = e.id AND e.final_grade IS NULL;

SELECT id, email, is_active FROM student_dashboard.admins;