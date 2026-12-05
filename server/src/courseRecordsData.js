const columns = `c.crn, c.coursetitle AS "courseTitle",
  c.sectionnumber AS "sectionNumber", c.instructor, c.enrollment,
  c.seats, c.coursematerials AS "courseMaterials"`

const table = 'public.courses c'

export function createCoursesRecordsData(database) {
  return {
    async listCourses() {
      const result = await database.query(
        `SELECT ${columns} FROM ${table} ORDER BY c.crn`,
      )
      return result.rows
    },
    async getCourse(id) {
      const result = await database.query(
        `SELECT ${columns} FROM ${table} WHERE c.crn = $1`,
        [id],
      )
      return result.rows[0]
    },
    async createCourse(course) {
      const result = await database.query(
        `INSERT INTO public.courses
          (coursetitle, sectionnumber, instructor, enrollment, seats, coursematerials)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING crn, coursetitle AS "courseTitle",
          sectionnumber AS "sectionNumber", instructor, enrollment, seats,
          coursematerials AS "courseMaterials"`,
        [course.courseTitle, course.sectionNumber, course.instructor, course.enrollment,
          course.enrollment, course.seats, course.courseMaterials],
      )
      return result.rows[0]
    },
    async updateCourse(id, course) {
      const result = await database.query(
        `UPDATE public.courses
        SET coursetitle = $1, sectionnumber = $2, instructor = $3, crn = $4,
          enrollment = $5, seats = $6, coursematerials = $7
        WHERE crn = $8
        RETURNING crn, coursetitle AS "courseTitle",
          sectionnumber AS "sectionNumber", instructor, enrollment,
          seats AS "seats", coursematerials AS "courseMaterials"`,
        [course.courseTitle, course.sectionNumber, course.instructor,
          course.enrollment, course.seats, course.courseMaterials, id],
      )
      return result.rows[0]
    },
    async deleteCourse(id) {
      const result = await database.query(
        'DELETE FROM public.courses WHERE crn = $1 RETURNING crn',
        [id],
      )
      return result.rowCount > 0
    },
  }
}
