import { useEffect, useState } from "react";
import axios from "axios";
import "./ReportsCard.css";

interface Course {
  course_code: string;
  course_name: string;
  credit_hours: number;
}

const API_URL = "http://localhost:3000/api/courses";

export default function ReportsCard() {

  const [courses, setCourses] = useState<Course[]>([]);
  const [semester, setSemester] = useState("Fall 2026");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(API_URL)
    .then((response) => {
      setCourses(response.data.courses);
    })
    .catch(() => {
      setError("Unable to load courses.");
    })
    .finally(() => {
      setLoading(false);
    });
  }, []);

  // Generate consistent mock reporting data
  const reports = courses.map((course) => {

    const seed = Array.from(
      course.course_code + semester
    ).reduce(
    (total, character) =>
    total + character.charCodeAt(0),
    0
    );

    const enrollment = 15 + (seed % 30);
    const attendance = 80 + (seed % 20);
    const passRate = 85 + (seed % 15);
    const averageGrade = 75 + (seed % 25);

    return {
      ...course,
      enrollment,
      attendance,
      passRate,
      averageGrade
    };
  });

  const totalEnrollment = reports.reduce(
    (total, course) => total + course.enrollment,
      0
  );

  const averageAttendance = reports.length > 0
    ? reports.reduce(
      (total, course) => total + course.attendance,
        0
    ) / reports.length
      : 0;

      const averagePassRate = reports.length > 0
        ? reports.reduce(
          (total, course) => total + course.passRate,
            0
        ) / reports.length
          : 0;

          const maxEnrollment = Math.max(
            1,
            ...reports.map(course => course.enrollment)
          );

          if (loading) {
            return <p>Loading reports...</p>;
          }

          if (error) {
            return <p>{error}</p>;
          }

          return (
            <div className="reports-card">

            <div className="reports-header">
            <h2>Campus Reports</h2>

            <select
            value={semester}
            onChange={(e) =>
              setSemester(e.target.value)
            }
            >
            <option>Fall 2026</option>
            <option>Spring 2026</option>
            <option>Fall 2025</option>
            <option>Spring 2025</option>
            </select>
            </div>

            <p className="reports-notice">
            Demonstration data — not actual student records.
              </p>

            <div className="reports-summary">

            <div className="report-stat">
            <span>Total Enrollments</span>
            <h2>{totalEnrollment}</h2>
            </div>

            <div className="report-stat">
            <span>Active Courses</span>
            <h2>{reports.length}</h2>
            </div>

            <div className="report-stat">
            <span>Average Attendance</span>
            <h2>
            {averageAttendance.toFixed(1)}%
            </h2>
            </div>

            <div className="report-stat">
            <span>Average Pass Rate</span>
            <h2>
            {averagePassRate.toFixed(1)}%
            </h2>
            </div>

            </div>

            <h3>Enrollment by Course and Term</h3>

            <div className="enrollment-chart">

            {reports.map((course) => (
              <div
              className="enrollment-row"
              key={course.course_code}
              >
              <span className="course-label">
              {course.course_code}
              </span>

              <div className="enrollment-track">
              <div
              className="enrollment-bar"
              style={{
                width: `${
                  course.enrollment /
                    maxEnrollment * 100
                }%`
              }}
              />
              </div>

              <span>{course.enrollment}</span>
              </div>
            ))}

            </div>

            <h3>Attendance and Academic Outcomes</h3>

            <div className="reports-table-container">
            <table className="reports-table">
            <thead>
            <tr>
            <th>Course Code</th>
            <th>Course Name</th>
            <th>Enrollment</th>
            <th>Attendance</th>
            <th>Pass Rate</th>
            <th>Average Grade</th>
            </tr>
            </thead>

            <tbody>
            {reports.map((course) => (
              <tr key={course.course_code}>
              <td>{course.course_code}</td>
              <td>{course.course_name}</td>
              <td>{course.enrollment}</td>

              <td className={
                course.attendance >= 90
                  ? "report-good"
                  : "report-warning"
              }>
              {course.attendance}%
              </td>

              <td>{course.passRate}%</td>
              <td>{course.averageGrade}%</td>
              </tr>
            ))}
            </tbody>
            </table>
            </div>

            </div>
          );
}

