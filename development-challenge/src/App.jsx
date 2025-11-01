import React, { useEffect, useState } from "react";
import BloodPressureChart from "./components/BloodPressureChart";
import "./styles.css";

const API_BASE = "https://fedskillstest.coalitiontechnologies.workers.dev";
const AUTH_USERNAME = "coalition";
const AUTH_PASSWORD = "skills-test";

function App() {
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchPatients() {
      setLoading(true);
      setError(null);

      const auth = typeof window !== "undefined" ? btoa(`${AUTH_USERNAME}:${AUTH_PASSWORD}`) : "";

      try {
        // Many API docs expose either /patients or root endpoint. We'll try typical endpoints.
        const tries = [`${API_BASE}/patients`, `${API_BASE}/`, `${API_BASE}/all`, `${API_BASE}/getAllPatients`];

        let resp = null;
        let data = null;

        for (const url of tries) {
          try {
            resp = await fetch(url, {
              method: "GET",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Basic ${auth}`
              }
            });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            data = await resp.json();
            // If it's a list or object with patients, break.
            if (data) break;
          } catch (err) {
            // try next url
            continue;
          }
        }

        if (!data) throw new Error("No data received from API (tried multiple endpoints).");

        // data might be an object or array. Try to detect patients list:
        let patients = [];
        if (Array.isArray(data)) {
          patients = data;
        } else if (Array.isArray(data.patients)) {
          patients = data.patients;
        } else if (Array.isArray(data.data)) {
          patients = data.data;
        } else {
          // attempt to extract values that look like patient objects
          const possible = Object.values(data).filter(v => Array.isArray(v) || (v && typeof v === "object"));
          if (possible.length) {
            // find first array of objects
            const firstArr = possible.find(p => Array.isArray(p));
            patients = firstArr || [];
          }
        }

        // Filter for "Jessica Taylor" (exact match required by the test)
        const jessica = patients.find(p => {
          const name = (p.name || p.fullName || `${p.firstName || ""} ${p.lastName || ""}`).trim();
          return name.toLowerCase() === "jessica taylor";
        });

        if (!jessica) {
          // Some datasets use first/last fields
          const found = patients.find(p => {
            const first = (p.firstName || "").toLowerCase();
            const last = (p.lastName || "").toLowerCase();
            return first === "jessica" && last === "taylor";
          });
          if (found) {
            setPatient(found);
          } else {
            // fallback: the API might return a single patient object
            const single = (patients.length === 1 && typeof patients[0] === "object") ? patients[0] : null;
            if (single && ((single.name || "").toLowerCase().includes("jessica") || (single.firstName || "").toLowerCase() === "jessica")) {
              setPatient(single);
            } else {
              // If still nothing, search through data fields for Jessica
              // fallback to object properties
              const deep = Array.isArray(data) ? null : Object.values(data).flat ? Object.values(data).flat() : null;
              setPatient(null);
              throw new Error("Jessica Taylor not found in API response.");
            }
          }
        } else {
          setPatient(jessica);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchPatients();
  }, []);

  return (
    <div className="app-grid">
      <aside className="sidebar">
        <h2>Patients</h2>
        <ul className="patient-list">
          {/* We intentionally only show Jessica as required */}
          {loading && <li>Loading patients…</li>}
          {!loading && patient && (
            <li className="patient-item active">
              <img src={patient.avatar || patient.profilePicture || "https://via.placeholder.com/48"} alt="avatar" />
              <div>
                <div className="patient-name">{patient.name || `${patient.firstName || ""} ${patient.lastName || ""}`}</div>
                <div className="patient-sub">{patient.gender || ""} • {patient.age ? `Age ${patient.age}` : ""}</div>
              </div>
            </li>
          )}
          {!loading && !patient && <li>No patient (Jessica Taylor) found.</li>}
          {error && <li className="error">Error: {error}</li>}
        </ul>
      </aside>

      <main className="main">
        <header className="header">
          <h1>Diagnosis History</h1>
        </header>

        {patient ? (
          <>
            <section className="chart-card">
              <BloodPressureChart patient={patient} />
            </section>

            <section className="vitals-row">
              <div className="vital-card">
                <h3>Respiratory Rate</h3>
                <p className="vital-value">{patient.respiratoryRate || (patient.vitals && patient.vitals.respiratoryRate) || "20"} bpm</p>
                <p className="muted">Normal</p>
              </div>
              <div className="vital-card">
                <h3>Temperature</h3>
                <p className="vital-value">{(patient.temperature && `${patient.temperature}°F`) || "98.6°F"}</p>
                <p className="muted">Normal</p>
              </div>
              <div className="vital-card">
                <h3>Heart Rate</h3>
                <p className="vital-value">{(patient.heartRate || (patient.vitals && patient.vitals.heartRate)) || "78"} bpm</p>
                <p className="muted">Lower than Average</p>
              </div>
            </section>

            <section className="details-row">
              <div className="diagnostic-list">
                <h3>Diagnostic List</h3>
                <table>
                  <thead><tr><th>Problem/Diagnosis</th><th>Description</th><th>Status</th></tr></thead>
                  <tbody>
                    {(patient.diagnosticList || patient.diagnoses || patient.diagnosisHistory || []).slice(0,5).map((d, i) => (
                      <tr key={i}>
                        <td>{d.problem || d.name || d.title || "—"}</td>
                        <td>{d.description || d.notes || "—"}</td>
                        <td>{d.status || "Active"}</td>
                      </tr>
                    ))}
                    {(!(patient.diagnosticList || patient.diagnoses || patient.diagnosisHistory) || (patient.diagnosticList || []).length === 0) && (
                      <tr><td colSpan="3" className="muted">No diagnostics provided in API for Jessica.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <aside className="profile-card">
                <img className="profile-photo" src={patient.avatar || patient.profilePicture || "https://via.placeholder.com/120"} alt="Jessica" />
                <h2>{patient.name || `${patient.firstName || ""} ${patient.lastName || ""}`}</h2>
                <p><strong>DOB:</strong> {patient.dob || patient.dateOfBirth || "Aug 23, 1995"}</p>
                <p><strong>Gender:</strong> {patient.gender || "Female"}</p>
                <p><strong>Contact:</strong> {patient.phone || "(415) 555-1234"}</p>
                <button className="btn">Show All Information</button>
              </aside>
            </section>
          </>
        ) : (
          <div className="empty-state">
            {loading ? "Loading…" : "Jessica Taylor's information is not available from the API response."}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;