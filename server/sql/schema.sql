
-- Run inside the studentdashboard database.
-- Safe to rerun: does not drop tables or existing data.

CREATE TABLE IF NOT EXISTS students (
    student_id VARCHAR(4) PRIMARY KEY,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    major VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
    course_code VARCHAR(20) PRIMARY KEY,
    course_name VARCHAR(100) NOT NULL,
    credit_hours INTEGER NOT NULL,
    description TEXT,

    CONSTRAINT valid_credit_hours
        CHECK (credit_hours >= 0)
);

CREATE TABLE IF NOT EXISTS enrollments (
    enrollment_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id VARCHAR(4) NOT NULL,
    course_code VARCHAR(20) NOT NULL,
    semester VARCHAR(30) NOT NULL,
    grade VARCHAR(2),

    CONSTRAINT enrollments_student_id_fkey
        FOREIGN KEY (student_id)
        REFERENCES students(student_id)
        ON DELETE CASCADE,

    CONSTRAINT enrollments_course_code_fkey
        FOREIGN KEY (course_code)
        REFERENCES courses(course_code)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS teaching_schedule (
    schedule_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    teacher_id VARCHAR(4) NOT NULL,
    course_code VARCHAR(20) NOT NULL,
    day_of_week VARCHAR(10) NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room VARCHAR(20),

    CONSTRAINT valid_class_time
        CHECK (end_time > start_time),

    CONSTRAINT schedule_course_code_fkey
        FOREIGN KEY (course_code)
        REFERENCES courses(course_code)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

