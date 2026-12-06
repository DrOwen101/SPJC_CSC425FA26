const columns = `s.id,
    s.course_id,
    s.term_id,
    s.section_number,
    s.instructor_id,
    s.grading_scheme_id,
    s.course_code_snapshot,
    s.title_snapshot,
    s.credit_hours::double precision AS credit_hours,
    s.capacity,
    s.delivery_mode`

const courseTable = 'student_dashboard.course_sections s'

export function createCourse(database) {
    return {
        async listCourses() {
            const result = await database.query(
                `SELECT ${columns} FROM ${courseTable}
                ORDER BY s.course_id`)
            return result.rows
        },

        async getCourse(id) {
            const result = await database.query(
                `SELECT ${columns} FROM ${courseTable} WHERE s.id = $1`,
                [id]
            )
            return result.rows[0]
        },
        async createCourse(course){
            const result = await database.query(
                `INSERT INTO student_dashboard.course_sections
                    (course_id, term_id, section_number, instructor_id, grading_scheme_id,
                     course_code_snapshot, title_snapshot, credit_hours, capacity, delivery_mode)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 RETURNING id, course_id, term_id, section_number, instructor_id, grading_scheme_id,
                     course_code_snapshot, title_snapshot, credit_hours::double precision AS credit_hours,
                     capacity, delivery_mode`,
                [course.course_id, course.term_id, course.section_number, course.instructor_id,
                 course.grading_scheme_id, course.course_code_snapshot, course.title_snapshot,
                 course.credit_hours, course.capacity, course.delivery_mode]
            )
            return result.rows[0]
        },
        
        async updateCourse(id, course){
            const result = await database.query(
                `UPDATE student_dashboard.course_sections
                 SET course_id = $1, term_id = $2, section_number = $3, instructor_id = $4,
                     grading_scheme_id = $5, course_code_snapshot = $6, title_snapshot = $7,
                     credit_hours = $8, capacity = $9, delivery_mode = $10,
                     updated_at = clock_timestamp()
                 WHERE id = $11
                 RETURNING id, course_id, term_id, section_number, instructor_id, grading_scheme_id,
                     course_code_snapshot, title_snapshot, credit_hours::double precision AS credit_hours,
                     capacity, delivery_mode`,
                [course.course_id, course.term_id, course.section_number, course.instructor_id,
                 course.grading_scheme_id, course.course_code_snapshot, course.title_snapshot,
                 course.credit_hours, course.capacity, course.delivery_mode, id]
            )
            return result.rows[0]
        },
        async deleteCourse(id){
            const result = await database.query(
                'DELETE FROM student_dashboard.course_sections WHERE id = $1 RETURNING id',
                [id]
            )
            return result.rowCount > 0
        }
    }
}