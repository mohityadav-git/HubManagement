import { useEffect, useMemo, useState } from "react";
import {
  fetchVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
} from "../localData";

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

const STATUS_OPTIONS = [
  { value: "on_road", label: "On Road" },
  { value: "in_hub", label: "In Hub" },
  { value: "maintenance", label: "On Maintenance" },
  { value: "dco", label: "DCO Vehicle" },
  { value: "home_operated", label: "Home Operated" },
];

function StatusPill({ status }) {
  const map = {
    on_road: { label: "On Road", bg: "#dbeafe", color: "#1d4ed8" },
    in_hub: { label: "In Hub", bg: "#dcfce7", color: "#166534" },
    maintenance: { label: "Maintenance", bg: "#fef3c7", color: "#b45309" },
    dco: { label: "DCO", bg: "#ede9fe", color: "#6d28d9" },
    home_operated: { label: "Home", bg: "#e5e7eb", color: "#374151" },
  };

  const info = map[status] || { label: "In Hub", bg: "#dcfce7", color: "#166534" };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "3px 10px",
        borderRadius: 999,
        fontSize: "0.72rem",
        fontWeight: 600,
        backgroundColor: info.bg,
        color: info.color,
        border: "1px solid rgba(148,163,184,0.4)",
        minWidth: 70,
      }}
    >
      {info.label}
    </span>
  );
}

function Vehicles() {
  const [vehicles, setVehicles] = useState([]);

  const [showForm, setShowForm] = useState(false);

  const [vehicleNumber, setVehicleNumber] = useState("");
  const [status, setStatus] = useState("in_hub");

  const [pdfFile, setPdfFile] = useState(null);
  const [frontFile, setFrontFile] = useState(null);
  const [leftFile, setLeftFile] = useState(null);
  const [rightFile, setRightFile] = useState(null);
  const [backFile, setBackFile] = useState(null);
  const [odoFile, setOdoFile] = useState(null);

  const [search, setSearch] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const list = await fetchVehicles();
        const normalized = (list || []).map((v) => ({
          ...v,
          status: v.status || "in_hub",
        }));
        setVehicles(normalized);
      } catch (err) {
        console.error(err);
        alert("Failed to load vehicles from server.");
      }
    };

    load();
  }, []);

  const summary = useMemo(() => {
    let onRoad = 0,
      inHub = 0,
      maintenance = 0,
      dco = 0,
      home = 0;

    vehicles.forEach((v) => {
      if (v.status === "on_road") onRoad++;
      else if (v.status === "in_hub") inHub++;
      else if (v.status === "maintenance") maintenance++;
      else if (v.status === "dco") dco++;
      else if (v.status === "home_operated") home++;
    });

    return { total: vehicles.length, onRoad, inHub, maintenance, dco, home };
  }, [vehicles]);

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    if (!vehicleNumber.trim()) return alert("Vehicle number required");

    const vNum = vehicleNumber.trim().toUpperCase();

    if (vehicles.some((v) => v.vehicleNumber === vNum)) {
      alert("Vehicle already exists.");
      return;
    }

    const [pdfDataUrl, frontUrl, leftUrl, rightUrl, backUrl, odoUrl] =
      await Promise.all([
        fileToDataUrl(pdfFile),
        fileToDataUrl(frontFile),
        fileToDataUrl(leftFile),
        fileToDataUrl(rightFile),
        fileToDataUrl(backFile),
        fileToDataUrl(odoFile),
      ]);

    const newVehicle = {
      id: `veh-${Date.now()}`,
      vehicleNumber: vNum,
      status,
      pdfDataUrl,
      pdfName: pdfFile?.name || "",
      photos: {
        front: frontUrl,
        left: leftUrl,
        right: rightUrl,
        back: backUrl,
        odometer: odoUrl,
      },
    };

    createVehicle(newVehicle)
      .then(() => setVehicles((prev) => [...prev, newVehicle]))
      .catch((err) => {
        console.error(err);
        alert("Failed to create vehicle.");
      });

    setVehicleNumber("");
    setStatus("in_hub");
    setShowForm(false);
    setPdfFile(null);
    setFrontFile(null);
    setLeftFile(null);
    setRightFile(null);
    setBackFile(null);
    setOdoFile(null);
  };

  const handleDelete = (id) => {
    if (!window.confirm("Delete this vehicle?")) return;
    deleteVehicle(id)
      .then(() => setVehicles((prev) => prev.filter((v) => v.id !== id)))
      .catch((err) => {
        console.error(err);
        alert("Failed to delete vehicle.");
      });
  };

  const handleStatusChange = (id, newStatus) => {
    updateVehicle(id, { status: newStatus })
      .then(() => {
        setVehicles((prev) =>
          prev.map((v) => (v.id === id ? { ...v, status: newStatus } : v))
        );
      })
      .catch((err) => {
        console.error(err);
        alert("Failed to update vehicle status.");
      });
  };

  const openDataUrl = (d) => {
    if (!d) return;
    const win = window.open();
    win.document.write(
      `<iframe src="${d}" style="width:100%;height:100%;border:0;"></iframe>`
    );
  };

  const filteredVehicles = vehicles.filter((v) => {
    const term = search.toLowerCase();
    return (
      v.vehicleNumber.toLowerCase().includes(term) ||
      STATUS_OPTIONS.find((s) => s.value === v.status)
        ?.label.toLowerCase()
        .includes(term)
    );
  });

  return (
    <>
      <h2 className="page-title">Vehicles</h2>

      <div className="vehicle-dashboard-grid">
        <div className="veh-count veh-total">
          <span className="veh-label">Total</span>
          <span className="veh-value">{summary.total}</span>
        </div>
        <div className="veh-count veh-onroad">
          <span className="veh-label">On Road</span>
          <span className="veh-value">{summary.onRoad}</span>
        </div>
        <div className="veh-count veh-inhub">
          <span className="veh-label">In Hub</span>
          <span className="veh-value">{summary.inHub}</span>
        </div>
        <div className="veh-count veh-maintenance">
          <span className="veh-label">Maintenance</span>
          <span className="veh-value">{summary.maintenance}</span>
        </div>
        <div className="veh-count veh-dco">
          <span className="veh-label">DCO</span>
          <span className="veh-value">{summary.dco}</span>
        </div>
        <div className="veh-count veh-home">
          <span className="veh-label">Home</span>
          <span className="veh-value">{summary.home}</span>
        </div>
      </div>

      <div className="card" style={{ padding: "16px" }}>
        {!showForm ? (
          <button
            className="btn btn-primary"
            onClick={() => setShowForm(true)}
          >
            + Add Vehicle
          </button>
        ) : (
          <button
            className="btn btn-outline"
            onClick={() => setShowForm(false)}
          >
            Close Form
          </button>
        )}
      </div>

      {showForm && (
        <div className="card">
          <form className="form-grid" onSubmit={handleAddVehicle}>
            <div className="form-field">
              <label className="form-label">Vehicle Number *</label>
              <input
                className="form-input"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                style={{ textTransform: "uppercase" }}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Status</label>
              <select
                className="form-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">PDF</label>
              <input
                className="form-input"
                type="file"
                accept="application/pdf"
                onChange={(e) => setPdfFile(e.target.files[0])}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Front Image</label>
              <input
                className="form-input"
                type="file"
                accept="image/*"
                onChange={(e) => setFrontFile(e.target.files[0])}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Left Image</label>
              <input
                className="form-input"
                type="file"
                accept="image/*"
                onChange={(e) => setLeftFile(e.target.files[0])}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Right Image</label>
              <input
                className="form-input"
                type="file"
                accept="image/*"
                onChange={(e) => setRightFile(e.target.files[0])}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Back Image</label>
              <input
                className="form-input"
                type="file"
                accept="image/*"
                onChange={(e) => setBackFile(e.target.files[0])}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Odometer</label>
              <input
                className="form-input"
                type="file"
                accept="image/*"
                onChange={(e) => setOdoFile(e.target.files[0])}
              />
            </div>

            <div className="form-field" style={{ alignSelf: "flex-end" }}>
              <button className="btn btn-primary">Save Vehicle</button>
            </div>
          </form>
        </div>
      )}

      <div className="card" style={{ padding: "16px" }}>
        <input
          className="form-input"
          placeholder="Search by number or status…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card">
        {!filteredVehicles.length ? (
          <p>No vehicles found.</p>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Vehicle</th>
                  <th>Status</th>
                  <th>PDF</th>
                  <th>Images</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredVehicles.map((v, index) => (
                  <tr key={v.id}>
                    <td>{index + 1}</td>
                    <td>{v.vehicleNumber}</td>

                    <td>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                          maxWidth: 160,
                        }}
                      >
                        <StatusPill status={v.status} />
                        <select
                          className="form-select"
                          value={v.status}
                          onChange={(e) =>
                            handleStatusChange(v.id, e.target.value)
                          }
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>

                    <td>
                      {v.pdfDataUrl ? (
                        <button
                          className="btn btn-outline"
                          onClick={() => openDataUrl(v.pdfDataUrl)}
                        >
                          View
                        </button>
                      ) : (
                        "No PDF"
                      )}
                    </td>

                    <td>
                      <div className="vehicle-images-row">
                        {Object.values(v.photos || {})
                          .filter(Boolean)
                          .map((img, i) => (
                            <img
                              key={i}
                              src={img}
                              className="vehicle-thumb"
                              onClick={() => openDataUrl(img)}
                            />
                          ))}
                      </div>
                    </td>

                    <td>
                      <button
                        className="btn btn-outline"
                        onClick={() => handleDelete(v.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export default Vehicles;
