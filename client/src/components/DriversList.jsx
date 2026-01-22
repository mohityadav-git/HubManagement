import { useEffect, useMemo, useState } from "react";
import { fetchDrivers, createDriver, updateDriver } from "../localData";

function DriversList() {
  const [drivers, setDrivers] = useState([]);

  const [driverId, setDriverId] = useState("");
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  const [search, setSearch] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const list = await fetchDrivers();
        const normalized = (list || []).map((d) => ({
          isActive: d.isActive !== undefined ? d.isActive : true,
          ...d,
        }));
        setDrivers(normalized);
      } catch (err) {
        console.error(err);
        alert("Failed to load drivers from server.");
      }
    };
    load();
  }, []);

  const handleAddDriver = (e) => {
    e.preventDefault();

    if (!driverId.trim() || !name.trim()) {
      alert("Driver UUID/Id and Name are required.");
      return;
    }

    const idVal = driverId.trim();

    const exists = drivers.some((d) => String(d.id) === idVal);
    if (exists) {
      alert("A driver with this Id/UUID already exists.");
      return;
    }

    const newDriver = {
      id: idVal,
      name: name.trim(),
      phoneNumber: phoneNumber.trim(),
      assignedVehicle: "",
      created_at: new Date().toISOString(),
      isActive: true,
    };

    createDriver(newDriver)
      .then(() => setDrivers((prev) => [...prev, newDriver]))
      .catch((err) => {
        console.error(err);
        alert("Failed to create driver. Please try again.");
      })
      .finally(() => {
        setDriverId("");
        setName("");
        setPhoneNumber("");
      });
  };

  const handleToggleActive = (id) => {
    const driver = drivers.find((d) => d.id === id);
    if (!driver) return;
    const nextActive = !driver.isActive;

    updateDriver(id, { isActive: nextActive })
      .then(() => {
        setDrivers((prev) =>
          prev.map((d) => (d.id === id ? { ...d, isActive: nextActive } : d))
        );
      })
      .catch((err) => {
        console.error(err);
        alert("Failed to update driver status.");
      });
  };

  const handleClearAllDrivers = () => {
    alert("Bulk delete is disabled when using the backend API.");
  };

  const filteredDrivers = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return drivers;

    return drivers.filter((d) => {
      return (
        (d.id || "").toLowerCase().includes(q) ||
        (d.name || "").toLowerCase().includes(q) ||
        (d.phoneNumber || "").toLowerCase().includes(q) ||
        (d.assignedVehicle || "").toLowerCase().includes(q)
      );
    });
  }, [drivers, search]);

  return (
    <>
      <h2 className="page-title">Drivers</h2>

      <div
        className="card"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
        }}
      >
        <div style={{ fontSize: "0.9rem", color: "#4b5563" }}>
          Manage driver list for this browser. Mark drivers Active / Inactive.
        </div>
        <button
          type="button"
          className="btn btn-danger"
          onClick={handleClearAllDrivers}
        >
          Clear All Drivers
        </button>
      </div>

      <div className="card">
        <form className="form-grid" onSubmit={handleAddDriver}>
          <div className="form-field">
            <label className="form-label">Driver UUID / Id *</label>
            <input
              type="text"
              className="form-input"
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              placeholder="Your own UUID / ID"
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label">Name *</label>
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Driver name"
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label">Phone Number</label>
            <input
              type="text"
              className="form-input"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="Optional"
            />
          </div>

          <div className="form-field" style={{ alignSelf: "flex-end" }}>
            <button type="submit" className="btn btn-primary">
              Add Driver
            </button>
          </div>
        </form>
      </div>

      <div className="card" style={{ padding: "16px" }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search by Id, name, phone or vehicle..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card">
        {!filteredDrivers.length ? (
          <p style={{ fontSize: "0.9rem", color: "#6b7280" }}>
            No drivers found{search ? " for current search." : "."}
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>#</th>
                  <th>UUID / Id</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Assigned Vehicle</th>
                  <th style={{ width: 120 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredDrivers.map((d, index) => (
                  <tr key={d.id}>
                    <td>
                      <span className="badge">{index + 1}</span>
                    </td>
                    <td>{d.id}</td>
                    <td>
                      {d.name}{" "}
                      {!d.isActive && (
                        <span
                          className="badge"
                          style={{
                            marginLeft: 6,
                            backgroundColor: "#fee2e2",
                            color: "#b91c1c",
                          }}
                        >
                          Inactive
                        </span>
                      )}
                    </td>
                    <td>{d.phoneNumber || "-"}</td>
                    <td>{d.assignedVehicle || "-"}</td>
                    <td>
                      <button
                        type="button"
                        className={
                          "btn " + (d.isActive ? "btn-outline" : "btn-primary")
                        }
                        style={{ fontSize: "0.75rem", padding: "6px 10px" }}
                        onClick={() => handleToggleActive(d.id)}
                      >
                        {d.isActive ? "Set Inactive" : "Set Active"}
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

export default DriversList;
