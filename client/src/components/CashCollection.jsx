import { useEffect, useMemo, useState } from "react";
import { fetchDrivers } from "../localData";

function CashCollection() {
  const [drivers, setDrivers] = useState([]);
  const [entries, setEntries] = useState({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const list = await fetchDrivers();
        const normalized = (list || []).map((d) => ({
          isActive: d.isActive !== undefined ? d.isActive : true,
          ...d,
        }));
        setDrivers(normalized);
      } catch (err) {
        console.error(err);
        alert("Failed to load drivers for cash collection.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const handleEntryChange = (driverId, field, value) => {
    setEntries((prev) => ({
      ...prev,
      [driverId]: {
        ...(prev[driverId] || {}),
        [field]: value,
      },
    }));
  };

  const rows = useMemo(() => {
    const q = search.toLowerCase().trim();
    return drivers.filter((d) => {
      if (!q) return true;
      return (
        (d.id || "").toLowerCase().includes(q) ||
        (d.name || "").toLowerCase().includes(q) ||
        (d.assignedVehicle || "").toLowerCase().includes(q)
      );
    });
  }, [drivers, search]);

  const getNumber = (value) => {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  };

  return (
    <>
      <h2 className="page-title">Cash Collection</h2>

      <div className="card" style={{ padding: "16px" }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search by UUID, name, vehicle..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>UUID</th>
                <th>Name</th>
                <th>Mobile</th>
                <th>Vehicle</th>
                <th>Uber Collection</th>
                <th>Deposit On TID</th>
                <th>CNG</th>
                <th>Pending</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length ? (
                <tr className="empty-row">
                  <td colSpan={8}>
                    {loading ? "Loading..." : "No drivers found."}
                  </td>
                </tr>
              ) : (
                rows.map((driver, index) => {
                  const entry = entries[driver.id] || {};
                  const uber = getNumber(entry.uberCollection);
                  const deposit = getNumber(entry.depositOnTid);
                  const cng = getNumber(entry.cng);
                  const pending = uber - deposit - cng;

                  return (
                    <tr key={driver.id}>
                      <td>{driver.id}</td>
                      <td>{driver.name}</td>
                      <td>{driver.phoneNumber || "-"}</td>
                      <td>{driver.assignedVehicle || "-"}</td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={entry.uberCollection || ""}
                          onChange={(e) =>
                            handleEntryChange(
                              driver.id,
                              "uberCollection",
                              e.target.value
                            )
                          }
                          placeholder="0"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={entry.depositOnTid || ""}
                          onChange={(e) =>
                            handleEntryChange(
                              driver.id,
                              "depositOnTid",
                              e.target.value
                            )
                          }
                          placeholder="0"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={entry.cng || ""}
                          onChange={(e) =>
                            handleEntryChange(
                              driver.id,
                              "cng",
                              e.target.value
                            )
                          }
                          placeholder="0"
                        />
                      </td>
                      <td style={{ fontWeight: 700, color: pending < 0 ? "#b91c1c" : "#0f172a" }}>
                        {Number.isFinite(pending) ? pending : 0}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default CashCollection;
