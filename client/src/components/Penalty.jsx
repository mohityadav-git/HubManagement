import { useEffect, useMemo, useState } from "react";
import { fetchDrivers } from "../localData";

function Penalty() {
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
        alert("Failed to load drivers for penalty list.");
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
        (d.phoneNumber || "").toLowerCase().includes(q)
      );
    });
  }, [drivers, search]);

  return (
    <>
      <h2 className="page-title">Penalty</h2>

      <div className="card" style={{ padding: "16px" }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search by UUID, name, phone..."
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
                <th>Phone Number</th>
                <th>Penalty Amount</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length ? (
                <tr className="empty-row">
                  <td colSpan={5}>
                    {loading ? "Loading..." : "No drivers found."}
                  </td>
                </tr>
              ) : (
                rows.map((driver) => {
                  const entry = entries[driver.id] || {};

                  return (
                    <tr key={driver.id}>
                      <td>{driver.id}</td>
                      <td>{driver.name}</td>
                      <td>{driver.phoneNumber || "-"}</td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={entry.penaltyAmount || ""}
                          onChange={(e) =>
                            handleEntryChange(
                              driver.id,
                              "penaltyAmount",
                              e.target.value
                            )
                          }
                          placeholder="0"
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="form-input"
                          value={entry.remarks || ""}
                          onChange={(e) =>
                            handleEntryChange(
                              driver.id,
                              "remarks",
                              e.target.value
                            )
                          }
                          placeholder="Optional"
                        />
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

export default Penalty;
