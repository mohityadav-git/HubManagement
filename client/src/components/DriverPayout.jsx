import { useEffect, useMemo, useState } from "react";
import { fetchDrivers } from "../localData";

function DriverPayout() {
  const [drivers, setDrivers] = useState([]);
  const [entries, setEntries] = useState({});
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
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
        alert("Failed to load drivers for payout.");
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

  const getNumber = (value) => {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  };

  const totals = useMemo(() => {
    let payoutTotal = 0;
    rows.forEach((driver) => {
      payoutTotal += getNumber(entries[driver.id]?.payout);
    });
    return { payoutTotal };
  }, [rows, entries]);

  return (
    <>
      <h2 className="page-title">Driver Payout</h2>

      <div className="card">
        <div className="form-grid">
          <div className="form-field">
            <label className="form-label">From</label>
            <input
              type="date"
              className="form-input"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">To</label>
            <input
              type="date"
              className="form-input"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Search</label>
            <input
              type="text"
              className="form-input"
              placeholder="Search by UUID, name, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="form-field" style={{ alignSelf: "flex-end" }}>
            <button type="button" className="btn btn-outline" disabled>
              Apply Filters (soon)
            </button>
          </div>
        </div>
        <div className="crm-filter-hint">
          Date range, totals, and pending calculations will be wired in later.
        </div>
      </div>

      <div className="card">
        <div className="crm-stats-row">
          <div className="crm-stat">
            <div className="crm-stat-label">Total Payout</div>
            <div className="crm-stat-value">{totals.payoutTotal}</div>
            <div className="crm-stat-sub">Current view</div>
          </div>
          <div className="crm-stat">
            <div className="crm-stat-label">Pending</div>
            <div className="crm-stat-value">0</div>
            <div className="crm-stat-sub">Calculation pending</div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>UUID</th>
                <th>Name</th>
                <th>Phone Number</th>
                <th>Payout</th>
                <th>Pending</th>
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
                  const payout = getNumber(entries[driver.id]?.payout);
                  const pending = 0;

                  return (
                    <tr key={driver.id}>
                      <td>{driver.id}</td>
                      <td>{driver.name}</td>
                      <td>{driver.phoneNumber || "-"}</td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={entries[driver.id]?.payout || ""}
                          onChange={(e) =>
                            handleEntryChange(
                              driver.id,
                              "payout",
                              e.target.value
                            )
                          }
                          placeholder="0"
                        />
                      </td>
                      <td style={{ fontWeight: 700 }}>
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

export default DriverPayout;
