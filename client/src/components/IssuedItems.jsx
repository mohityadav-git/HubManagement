import { useEffect, useMemo, useState } from "react";
import {
  fetchDrivers,
  fetchIssuedItems,
  createIssuedItem,
  updateIssuedItem,
  deleteIssuedItem,
} from "../localData";

const ITEM_OPTIONS = [
  { value: "tissue", label: "Tissue" },
  { value: "umbrella", label: "Umbrella" },
  { value: "dustbin", label: "Dustbin" },
  { value: "water_bottle", label: "Water Bottles" },
];

const STATUS_OPTIONS = [
  { value: "issued", label: "Issued" },
  { value: "returned", label: "Returned" },
  { value: "lost", label: "Lost" },
];

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function IssuedItems() {
  const [drivers, setDrivers] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [driversLoading, setDriversLoading] = useState(false);

  const [driverId, setDriverId] = useState("");
  const [date, setDate] = useState(() => todayISO());
  const [itemType, setItemType] = useState("tissue");
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState("issued");
  const [notes, setNotes] = useState("");

  const [filterStatus, setFilterStatus] = useState("all");
  const [filterDriver, setFilterDriver] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [quickAddTarget, setQuickAddTarget] = useState("");

  const loadDrivers = async () => {
    setDriversLoading(true);
    try {
      const dList = await fetchDrivers();
      const normalizedDrivers = (dList || []).map((d) => ({
        isActive: d.isActive !== undefined ? d.isActive : true,
        ...d,
      }));
      setDrivers(normalizedDrivers);
    } catch (err) {
      console.error(err);
      alert("Failed to load drivers for issued items.");
    } finally {
      setDriversLoading(false);
    }
  };

  const loadItems = async (params = {}) => {
    setLoading(true);
    try {
      const itemList = await fetchIssuedItems(params);
      setItems(itemList || []);
    } catch (err) {
      console.error(err);
      alert("Failed to load issued items.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDrivers();
    loadItems();
  }, []);

  const driverNameMap = useMemo(() => {
    const map = {};
    drivers.forEach((d) => {
      map[d.id] = { name: d.name, vehicle: d.assignedVehicle };
    });
    return map;
  }, [drivers]);

  const filteredItems = useMemo(() => {
    return (items || []).filter((row) => {
      if (filterStatus !== "all" && row.status !== filterStatus) return false;
      if (filterDriver && row.driver_id !== filterDriver) return false;
      if (fromDate && (row.date || "").slice(0, 10) < fromDate) return false;
      if (toDate && (row.date || "").slice(0, 10) > toDate) return false;
      const q = search.toLowerCase().trim();
      if (!q) return true;
      const itemLabel =
        ITEM_OPTIONS.find((o) => o.value === row.item_type)?.label ||
        row.item_type;
      const driverName = row.driver_name || driverNameMap[row.driver_id]?.name;
      return (
        (driverName || "").toLowerCase().includes(q) ||
        (itemLabel || "").toLowerCase().includes(q)
      );
    });
  }, [
    items,
    filterStatus,
    filterDriver,
    fromDate,
    toDate,
    search,
    driverNameMap,
  ]);

  const itemTotals = useMemo(() => {
    const totals = {};
    ITEM_OPTIONS.forEach((o) => (totals[o.value] = 0));
    filteredItems.forEach((row) => {
      if (row.status === "issued" && row.item_type in totals) {
        totals[row.item_type] += Number(row.quantity || 0);
      }
    });
    return totals;
  }, [filteredItems]);

  const driverRows = useMemo(() => {
    const map = {};
    drivers.forEach((d) => {
      map[d.id] = {
        uuid: d.id,
        name: d.name,
        tissue: 0,
        umbrella: 0,
        dustbin: 0,
        water_bottle: 0,
      };
    });

    filteredItems.forEach((item) => {
      const id = item.driver_id;
      if (!id) return;
      if (!map[id]) {
        const fallbackName =
          item.driver_name || driverNameMap[id]?.name || "Unknown";
        map[id] = {
          uuid: id,
          name: fallbackName,
          tissue: 0,
          umbrella: 0,
          dustbin: 0,
          water_bottle: 0,
        };
      }
      if (map[id][item.item_type] !== undefined) {
        map[id][item.item_type] += Number(item.quantity || 0);
      }
    });

    return Object.values(map);
  }, [drivers, filteredItems, driverNameMap]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!driverId || !date || !itemType || quantity === "") {
      alert("Driver, date, item, and quantity are required.");
      return;
    }
    try {
      const payload = {
        driver_id: driverId,
        date,
        item_type: itemType,
        quantity: Number(quantity),
        status,
        notes: notes || null,
      };
      const created = await createIssuedItem(payload);
      const driverInfo = driverNameMap[created.driver_id] || {};
      const merged = {
        ...created,
        driver_name: created.driver_name || driverInfo.name || "",
        assigned_vehicle: created.assigned_vehicle || driverInfo.vehicle || "",
      };
      setItems((prev) => [merged, ...(prev || [])]);
      setQuantity(1);
      setStatus("issued");
      setNotes("");
    } catch (err) {
      console.error(err);
      alert("Failed to add issued item.");
    }
  };

  const handleQuickAdd = async (targetDriverId, targetItemType) => {
    if (!targetDriverId || !targetItemType) return;
    const targetKey = `${targetDriverId}:${targetItemType}`;
    setQuickAddTarget(targetKey);
    try {
      const payload = {
        driver_id: targetDriverId,
        date: todayISO(),
        item_type: targetItemType,
        quantity: 1,
        status: "issued",
        notes: null,
      };
      const created = await createIssuedItem(payload);
      const driverInfo = driverNameMap[created.driver_id] || {};
      const merged = {
        ...created,
        driver_name: created.driver_name || driverInfo.name || "",
        assigned_vehicle: created.assigned_vehicle || driverInfo.vehicle || "",
      };
      setItems((prev) => [merged, ...(prev || [])]);
      if (filterStatus !== "all" && filterStatus !== "issued") {
        setFilterStatus("issued");
      }
    } catch (err) {
      console.error(err);
      alert("Failed to add item from the table.");
    } finally {
      setQuickAddTarget("");
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      const updated = await updateIssuedItem(id, { status: newStatus });
      const driverInfo = driverNameMap[updated.driver_id] || {};
      setItems((prev) =>
        prev.map((row) =>
          row.id === id
            ? {
                ...row,
                ...updated,
                driver_name: row.driver_name || driverInfo.name || "",
                assigned_vehicle:
                  row.assigned_vehicle || driverInfo.vehicle || "",
              }
            : row
        )
      );
    } catch (err) {
      console.error(err);
      alert("Failed to update status.");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this record?")) return;
    try {
      await deleteIssuedItem(id);
      setItems((prev) => prev.filter((row) => row.id !== id));
    } catch (err) {
      console.error(err);
      alert("Failed to delete record.");
    }
  };

  const applyFilters = () => {
    loadItems({
      from: fromDate || undefined,
      to: toDate || undefined,
      driverId: filterDriver || undefined,
    });
  };

  return (
    <>
      <div className="crm-toolbar">
        <div>
          <h2 className="page-title" style={{ marginBottom: 4 }}>
            Issued Items
          </h2>
          <div className="crm-subtitle">Track handovers per driver like a mini CRM</div>
        </div>
      </div>

      <div className="card crm-stats-row">
        {ITEM_OPTIONS.map((o) => (
          <div key={o.value} className="crm-stat">
            <div className="crm-stat-label">{o.label}</div>
            <div className="crm-stat-value">{itemTotals[o.value]}</div>
            <div className="crm-stat-sub">Currently issued</div>
          </div>
        ))}
      </div>

      <div className="card">
        <form className="form-grid" onSubmit={handleCreate}>
          <div className="form-field">
            <label className="form-label">Driver</label>
            <select
              className="form-input"
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              required
            >
              <option value="">Select driver</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.assignedVehicle ? `(${d.assignedVehicle})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Date</label>
            <input
              type="date"
              className="form-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label">Item</label>
            <select
              className="form-input"
              value={itemType}
              onChange={(e) => setItemType(e.target.value)}
              required
            >
              {ITEM_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Quantity</label>
            <input
              type="number"
              className="form-input"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label">Status</label>
            <select
              className="form-input"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              required
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Notes</label>
            <input
              type="text"
              className="form-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional"
            />
          </div>

          <div className="form-field" style={{ alignSelf: "flex-end" }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Saving..." : "Add Record"}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="form-grid" style={{ marginBottom: 10 }}>
          <div className="form-field">
            <label className="form-label">Status Filter</label>
            <select
              className="form-input"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="all">All</option>
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Driver Filter</label>
            <select
              className="form-input"
              value={filterDriver}
              onChange={(e) => setFilterDriver(e.target.value)}
            >
              <option value="">All drivers</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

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
              placeholder="Search by driver or item"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="form-field" style={{ alignSelf: "flex-end" }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={applyFilters}
              disabled={loading}
            >
              {loading ? "Loading..." : "Apply Filters"}
            </button>
            {driversLoading && (
              <div className="crm-filter-hint">Loading drivers...</div>
            )}
          </div>
        </div>

        <div className="crm-filter-hint">
          Use filters to drill down by date, driver, and status. Totals refresh when you apply filters.
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>UUID</th>
                <th>Name</th>
                {ITEM_OPTIONS.map((o) => (
                  <th key={o.value}>{o.label}</th>
                ))}
                <th>Add</th>
              </tr>
            </thead>
            <tbody>
              {!driverRows.length ? (
                <tr className="empty-row">
                  <td colSpan={ITEM_OPTIONS.length + 3}>
                    {loading ? "Loading..." : "No drivers or issued items found."}
                  </td>
                </tr>
              ) : (
                driverRows.map((row) => (
                  <tr key={row.uuid}>
                    <td>{row.uuid}</td>
                    <td>{row.name || "Unknown driver"}</td>
                    {ITEM_OPTIONS.map((o) => {
                      const targetKey = `${row.uuid}:${o.value}`;
                      const busy = quickAddTarget === targetKey;
                      return (
                        <td key={o.value}>
                          <div className="issued-cell">
                            <span className="issued-count">
                              {row[o.value] || 0}
                            </span>
                            <button
                              type="button"
                              className="btn btn-outline btn-compact"
                              onClick={() =>
                                handleQuickAdd(row.uuid, o.value)
                              }
                              disabled={busy}
                            >
                              {busy ? "Adding..." : "Add"}
                            </button>
                          </div>
                        </td>
                      );
                    })}
                    <td>
                      <button
                        type="button"
                        className="btn btn-primary btn-compact"
                        onClick={() => {
                          setDriverId(row.uuid);
                          setDate(todayISO());
                        }}
                      >
                        Prefill Form
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="crm-filter-hint">
          Detailed issued items log for status updates and notes.
        </div>
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Driver</th>
                <th>Item</th>
                <th>Qty</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {!filteredItems.length ? (
                <tr className="empty-row">
                  <td colSpan={7}>
                    {loading ? "Loading..." : "No records match filters."}
                  </td>
                </tr>
              ) : (
                filteredItems.map((row) => {
                  const itemLabel =
                    ITEM_OPTIONS.find((o) => o.value === row.item_type)?.label ||
                    row.item_type;
                  const driverName =
                    row.driver_name || driverNameMap[row.driver_id]?.name || "";
                  return (
                    <tr key={row.id}>
                      <td>{(row.date || "").slice(0, 10)}</td>
                      <td>{driverName}</td>
                      <td>{itemLabel}</td>
                      <td>{row.quantity}</td>
                      <td>
                        <select
                          className="form-input"
                          value={row.status}
                          onChange={(e) =>
                            handleStatusChange(row.id, e.target.value)
                          }
                        >
                          {STATUS_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>{row.notes || "-"}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => handleDelete(row.id)}
                        >
                          Delete
                        </button>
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

export default IssuedItems;
