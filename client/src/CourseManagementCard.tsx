
import { useEffect, useState } from "react";
import axios from "axios";
import "./CourseManagementCard.css";

interface Course {
  course_code: string;
  course_name: string;
  credit_hours: number;
  description: string;
}

const API_URL = "http://localhost:3000/api/courses";

const emptyCourse: Course = {
  course_code: "",
  course_name: "",
  credit_hours: 3,
  description: ""
};

export default function CourseManagementCard() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [form, setForm] = useState<Course>(emptyCourse);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");

  // READ
  const fetchCourses = async () => {
    try {
      const response = await axios.get(API_URL);
      setCourses(response.data.courses);
    } catch (error) {
      console.error(error);
      setMessage("Failed to load courses.");
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  // CREATE and UPDATE
  const saveCourse = async () => {
    if (!form.course_code.trim() || !form.course_name.trim()) {
      setMessage("Course code and name are required.");
      return;
    }

    try {
      if (editing) {
        await axios.put(
          `${API_URL}/${encodeURIComponent(form.course_code)}`,
          form
        );
        setMessage("Course updated.");
      } else {
        await axios.post(API_URL, form);
        setMessage("Course created.");
      }

      clearForm();
      await fetchCourses();
    } catch (error) {
      console.error(error);
      setMessage("Failed to save course.");
    }
  };

  // Load selected course into form
  const editCourse = (course: Course) => {
    setForm({ ...course });
    setEditing(true);
    setMessage("");
  };

  // DELETE
  const deleteCourse = async (courseCode: string) => {
    if (!window.confirm(`Delete ${courseCode}?`)) {
      return;
    }

    try {
      await axios.delete(
        `${API_URL}/${encodeURIComponent(courseCode)}`
      );

      if (form.course_code === courseCode) {
        clearForm();
      }

      setMessage("Course deleted.");
      await fetchCourses();
    } catch (error) {
      console.error(error);
      setMessage("Failed to delete course.");
    }
  };

  const clearForm = () => {
    setForm({ ...emptyCourse });
    setEditing(false);
  };

  return (
    <div className="course-management-card">
    <h2>Course Management</h2>

    <form
    className="course-form"
    onSubmit={(event) => {
      event.preventDefault();
      saveCourse();
    }}
    >
    <input
    placeholder="Course Code"
    value={form.course_code}
    disabled={editing}
    required
    maxLength={20}
    onChange={(e) =>
      setForm({
        ...form,
        course_code: e.target.value
      })
    }
    />

    <input
    placeholder="Course Name"
    value={form.course_name}
    required
    maxLength={100}
    onChange={(e) =>
      setForm({
        ...form,
        course_name: e.target.value
      })
    }
    />

    <input
    type="number"
    placeholder="Credit Hours"
    min={0}
    step={1}
    required
    value={form.credit_hours}
    onChange={(e) =>
      setForm({
        ...form,
        credit_hours: Number(e.target.value)
      })
    }
    />

    <input
    placeholder="Description"
    value={form.description}
    onChange={(e) =>
      setForm({
        ...form,
        description: e.target.value
      })
    }
    />

    <button type="submit">
    {editing ? "Update Course" : "Add Course"}
    </button>

    <button type="button" onClick={clearForm}>
    Clear
    </button>
    </form>

    {message && <p>{message}</p>}

    <div className="course-table-container">
    <table>
    <thead>
    <tr>
    <th>Course Code</th>
    <th>Course Name</th>
    <th>Credit Hours</th>
    <th>Description</th>
    <th>Actions</th>
    </tr>
    </thead>

    <tbody>
    {courses.map((course) => (
      <tr key={course.course_code}>
      <td>{course.course_code}</td>
      <td>{course.course_name}</td>
      <td>{course.credit_hours}</td>
      <td>{course.description}</td>
      <td>
      <button className="course-edit-button"
      onClick={() => editCourse(course)}
      >
      Edit
      </button>

      <button className="course-delete-button"
      onClick={() =>
        deleteCourse(course.course_code)
      }
      >
      Delete
      </button>
      </td>
      </tr>
    ))}
    </tbody>
    </table>
    </div>
    </div>
  );
}

