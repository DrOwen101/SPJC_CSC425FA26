
import { useEffect, useState } from "react";
import axios from "axios";
import "./SystemStatusCard.css";

const API_URL = "http://localhost:3000";

const pages = [
  {
    name: "Home Page",
    url: "/"
  },
  {
    name: "Student Dashboard",
    url: "/student"
  },
  {
    name: "Faculty Dashboard",
    url: "/faculty"
  },
  {
    name: "Admin Dashboard",
    url: "/admin"
  },
  {
    name: "Student Management API",
    url: `${API_URL}/api/students`
  },
  {
    name: "Course Management API",
    url: `${API_URL}/api/courses`
  },
  {
    name: "Teaching Schedule API",
    url: `${API_URL}/api/teaching-schedule`
  },
  {
    name: "Server and Database",
    url: `${API_URL}/api/status`
  }
];

export default function SystemStatusCard() {

  const [statuses, setStatuses] = useState<
  Record<string, boolean>
  >({});

  const [lastChecked, setLastChecked] = useState("");

  const checkStatuses = async () => {

    const results = await Promise.all(
      pages.map(async (page) => {
        try {
          await axios.get(page.url, {
            timeout: 5000
          });

          return {
            name: page.name,
            online: true
          };

        } catch {
          return {
            name: page.name,
            online: false
          };
        }
      })
    );

    const newStatuses: Record<string, boolean> = {};

    results.forEach((result) => {
      newStatuses[result.name] = result.online;
    });

    setStatuses(newStatuses);

    setLastChecked(
      new Date().toLocaleTimeString()
    );
  };

  useEffect(() => {

    checkStatuses();

    const interval = setInterval(
      checkStatuses,
      30000
    );

    return () => clearInterval(interval);

  }, []);

  return (
    <div className="system-status-card">

    <h2>System Status</h2>

    {pages.map((page) => (
      <div
      className="system-status-row"
      key={page.name}
      >
      <span
      className={`status-dot ${
        statuses[page.name] === undefined
          ? "checking"
          : statuses[page.name]
            ? "online"
            : "offline"
      }`}
      />

      <a
      href={page.url}
      target="_blank"
      rel="noopener noreferrer"
      >
      {page.name}
      </a>

      <span className="status-label">
      {statuses[page.name] === undefined
        ? "Checking..."
        : statuses[page.name]
          ? "Online"
          : "Offline"}
          </span>
          </div>
    ))}

    <div className="status-footer">
    <small>
    Last checked: {lastChecked}
    </small>

    <button onClick={checkStatuses}>
    Refresh
    </button>
    </div>

    </div>
  );
}

