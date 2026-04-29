import { useMemo, useState } from "react";

const APP_SCRIPT_URL = import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL || "";

const getTodayString = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const fieldGroups = [
  {
    id: "generation",
    title: "Generation Data",
    icon: "☀️",
    fields: [
      { name: "totalInvGen", label: "Total inv gen (MWh)", type: "number", step: "any" },
      { name: "totalGenMeter", label: "Total Gen meter (MWh)", type: "number", step: "any" },
      { name: "netPowerExport", label: "Net power Export", type: "number", step: "any" },
      { name: "peakPowerGenerated", label: "Peak Power Generated", type: "number", step: "any" },
      { name: "cuf", label: "CUF", type: "number", step: "any" },
      { name: "pr", label: "PR", type: "number", step: "any" },
      { name: "invYield", label: "INV Yeaild", type: "number", step: "any" }
    ]
  },
  {
    id: "consumption",
    title: "Consumption & Losses",
    icon: "🔋",
    fields: [
      { name: "auxConsumption", label: "Auxiliary Consumption (Non Generation hours)", type: "number", step: "any" },
      { name: "auxConsumptionPercentage", label: "Auxiliary Consumption Percentage", type: "number", step: "any" },
      { name: "acLosses", label: "AC Losses (Auxiliary Consumption During Generation Hours)", type: "number", step: "any" }
    ]
  },
  {
    id: "reactive",
    title: "Reactive Power",
    icon: "⚡",
    fields: [
      { name: "reactivePowerImport", label: "Reactive Power Import", type: "number", step: "any" },
      { name: "reactivePowerExport", label: "Reactive Power Export", type: "number", step: "any" }
    ]
  },
  {
    id: "environmental",
    title: "Environmental Data",
    icon: "🌤️",
    fields: [
      { name: "moduleTemperature", label: "Module Temperature", type: "number", step: "any" },
      { name: "ambientTemperature", label: "Ambience Temperature", type: "number", step: "any" },
      { name: "windSpeed", label: "Wind Speed (m/s)", type: "number", step: "any" },
      { name: "irridiation", label: "Irridiation", type: "number", step: "any" },
      { name: "giiWms1", label: "GII WMS 1", type: "number", step: "any" },
      { name: "giiWms2", label: "GII WMS 2", type: "number", step: "any" },
      { name: "giiWms3", label: "GII WMS 3", type: "number", step: "any" },
      { name: "giiAvg", label: "GII Avg (avg of 1,2,3)", type: "number", step: "any", readOnly: true }
    ]
  },
  {
    id: "grid",
    title: "Grid & Time",
    icon: "🕒",
    fields: [
      { name: "avgFrequency", label: "Avg Frequency", type: "number", step: "any" },
      { name: "sunRiseTime", label: "Sun rise Time", type: "time" },
      { name: "sunSetTime", label: "Sun Set Time", type: "time" }
    ]
  }
];

const initialForm = fieldGroups.reduce((acc, group) => {
  group.fields.forEach((field) => {
    acc[field.name] = "";
  });
  return acc;
}, { entryDate: getTodayString() });

function App() {
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ kind: "", message: "" });
  const [submittedDates, setSubmittedDates] = useState(() =>
    JSON.parse(localStorage.getItem("submittedDates") || "[]")
  );

  const numericFieldNames = useMemo(
    () =>
      fieldGroups
        .flatMap((group) => group.fields)
        .filter((field) => field.type === "number")
        .map((field) => field.name),
    []
  );

  const isFormIncomplete = Object.values(form).some((val) => val === "");
  const isDuplicateDate = submittedDates.includes(form.entryDate);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };

      // Auto-calculate GII Avg
      if (["giiWms1", "giiWms2", "giiWms3"].includes(name)) {
        const v1 = parseFloat(next.giiWms1) || 0;
        const v2 = parseFloat(next.giiWms2) || 0;
        const v3 = parseFloat(next.giiWms3) || 0;
        const isAnyFilled = next.giiWms1 !== "" || next.giiWms2 !== "" || next.giiWms3 !== "";
        next.giiAvg = isAnyFilled ? ((v1 + v2 + v3) / 3).toFixed(2) : "";
      }

      return next;
    });
  };

  const validate = () => {
    if (isFormIncomplete) {
      setStatus({
        kind: "error",
        message: "Please fill out all fields before submitting."
      });
      return false;
    }

    if (isDuplicateDate) {
      setStatus({
        kind: "error",
        message: "Data for this date has already been submitted."
      });
      return false;
    }

    const invalidField = numericFieldNames.find((name) => {
      const value = form[name];
      return value !== "" && Number.isNaN(Number(value));
    });

    if (invalidField) {
      setStatus({
        kind: "error",
        message: "Please enter valid numeric values in all number fields."
      });
      return false;
    }

    return true;
  };

  const handleReset = () => {
    setForm(initialForm);
    setStatus({ kind: "", message: "" });
  };

  const handleUnlockDate = () => {
    const updatedDates = submittedDates.filter(d => d !== form.entryDate);
    setSubmittedDates(updatedDates);
    localStorage.setItem("submittedDates", JSON.stringify(updatedDates));
    setStatus({ kind: "success", message: `Unlocked ${form.entryDate} for resubmission.` });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus({ kind: "", message: "" });

    if (!validate()) return;

    if (!APP_SCRIPT_URL) {
      setStatus({
        kind: "error",
        message: "Set VITE_GOOGLE_APPS_SCRIPT_URL in .env to enable Google Sheets submission."
      });
      return;
    }

    setLoading(true);

    const [year, month, day] = form.entryDate.split("-");
    const formattedDate = `${day}/${month}/${year}`;

    const payload = {
      timestamp: new Date().toISOString(),
      date: formattedDate,
      ...Object.fromEntries(
        Object.entries(form)
          .filter(([key]) => key !== "entryDate")
          .map(([key, value]) => [key, numericFieldNames.includes(key) && value !== "" ? Number(value) : value])
      )
    };

    try {
      // Google Apps Script doesn't support CORS preflight.
      // Use no-cors + text/plain to avoid OPTIONS preflight request.
      await fetch(APP_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(payload)
      });

      // With no-cors the response is opaque — if fetch didn't throw, the
      // request reached the server successfully.
      
      const updatedDates = [...submittedDates, form.entryDate];
      setSubmittedDates(updatedDates);
      localStorage.setItem("submittedDates", JSON.stringify(updatedDates));

      setStatus({
        kind: "success",
        message: "✅ Data Successfully Saved to Google Sheets!"
      });
      setForm(initialForm);
    } catch (error) {
      setStatus({
        kind: "error",
        message: "❌ Network error — check your internet connection and try again."
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="floating-solar">☀️</div>
      <main className="app-shell">
        <div className="logo-bar">
          <img
            src="https://www.continuumenergy.in/img/continum-logo.jpg"
            alt="Continuum Logo"
            className="company-logo"
          />
          <div className="company-info">
            <span className="company-name" style={{ fontSize: '1.4rem', fontWeight: 800, color: '#3B2D8F' }}>Watsun 55 MW Solar Power Plant</span>
            <span className="company-tagline" style={{ display: 'block', fontSize: '0.9rem', color: '#666' }}>Daily Generation & Environmental Monitoring</span>
          </div>
        </div>

        <header className="hero">
          <img
            src="https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1400&q=80"
            alt="Solar panel field in daylight"
            className="hero-image"
          />
          <div className="hero-overlay">
            <h1>WATSUN 55 MW SOLAR POWER PLANT</h1>
            <p className="site-location">Daily Generation & Environmental Monitoring System</p>
            <p style={{ marginTop: "12px", fontSize: "1.1rem", fontWeight: 700, color: "#2b6cb0" }}>
              Installed DC Capacity: 78.8 MWp
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="form-grid">
          {/* Column 1: Left */}
          <div className="form-column">
            {[ "generation", "reactive" ].map((id) => {
              const group = fieldGroups.find(g => g.id === id);
              return (
                <section key={group.id} className="glass-card">
                  <h2>
                    <span>{group.icon}</span> {group.title}
                  </h2>
                  <div className="fields">
                    {group.fields.map((field) => (
                      <label key={field.name} className="input-wrap">
                        <span>{field.label}</span>
                        <input
                          type={field.type}
                          name={field.name}
                          value={form[field.name]}
                          onChange={handleChange}
                          step={field.step}
                          inputMode={field.type === "number" ? "decimal" : undefined}
                          required={false}
                          readOnly={field.readOnly}
                          className={field.readOnly ? "readonly-input" : ""}
                        />
                      </label>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Column 2: Middle */}
          <div className="form-column">
            {[ "environmental", "grid" ].map((id) => {
              const group = fieldGroups.find(g => g.id === id);
              return (
                <section key={group.id} className="glass-card">
                  <h2>
                    <span>{group.icon}</span> {group.title}
                  </h2>
                  <div className="fields">
                    {group.fields.map((field) => (
                      <label key={field.name} className="input-wrap">
                        <span>{field.label}</span>
                        <input
                          type={field.type}
                          name={field.name}
                          value={form[field.name]}
                          onChange={handleChange}
                          step={field.step}
                          inputMode={field.type === "number" ? "decimal" : undefined}
                          required={false}
                          readOnly={field.readOnly}
                          className={field.readOnly ? "readonly-input" : ""}
                        />
                      </label>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Column 3: Right Top (Consumption) + Action Panel */}
          <div className="form-column">
            {[ "consumption" ].map((id) => {
              const group = fieldGroups.find(g => g.id === id);
              return (
                <section key={group.id} className="glass-card">
                  <h2>
                    <span>{group.icon}</span> {group.title}
                  </h2>
                  <div className="fields">
                    {group.fields.map((field) => (
                      <label key={field.name} className="input-wrap">
                        <span>{field.label}</span>
                        <input
                          type={field.type}
                          name={field.name}
                          value={form[field.name]}
                          onChange={handleChange}
                          step={field.step}
                          inputMode={field.type === "number" ? "decimal" : undefined}
                          required={false}
                          readOnly={field.readOnly}
                          className={field.readOnly ? "readonly-input" : ""}
                        />
                      </label>
                    ))}
                  </div>
                </section>
              );
            })}

          <aside className="glass-card sidebar-card">
            <h2>
              <span>🛠️</span> Action Panel
            </h2>
            
            <div className="fields" style={{ marginBottom: "8px" }}>
              <label className="input-wrap">
                <span>Date of Entry</span>
                <input
                  type="date"
                  name="entryDate"
                  value={form.entryDate}
                  onChange={handleChange}
                />
              </label>
            </div>

            <div className="validation-badges">
              {isDuplicateDate && (
                <div className="badge badge-error" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span>⚠️ Date already exists locally</span>
                  <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8rem', width: '100%' }} onClick={handleUnlockDate}>
                    Allow Resubmission
                  </button>
                </div>
              )}
              {isFormIncomplete && (
                <div className="badge badge-warning">ℹ️ All fields required</div>
              )}
            </div>

            <div className="actions">
              <button 
                type="submit" 
                className="btn btn-primary" 
                disabled={loading || isFormIncomplete || isDuplicateDate}
              >
                {loading ? <span className="spinner" /> : null}
                {loading ? "Saving..." : "Submit Data"}
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleReset} disabled={loading}>
                Reset Form
              </button>
            </div>
            {status.message ? (
              <div className={`toast ${status.kind === "success" ? "toast-success" : "toast-error"}`}>{status.message}</div>
            ) : null}
          </aside>
          </div>
        </form>
      </main>
    </div>
  );
}

export default App;
