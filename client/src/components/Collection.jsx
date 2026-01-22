import { useEffect, useState, useMemo } from "react";
import * as XLSX from "xlsx";
import {
  fetchVehicles,
  fetchDrivers,
  fetchKmLogs,
  upsertKmLog,
  updateVehicle,
} from "../localData";

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function StatusPill({ status }) {
  const map = {
    on_road: { label: "On Road", bg: "#dbeafe", color: "#1d4ed8" },
    in_hub: { label: "In Hub", bg: "#dcfce7", color: "#166534" },
    maintenance: { label: "Maintenance", bg: "#fef3c7", color: "#b45309" },
    dco: { label: "DCO", bg: "#ede9fe", color: "#6d28d9" },
    home_operated: { label: "Home", bg: "#e5e7eb", color: "#374151" },
  };

  const info =
    map[status] || { label: "In Hub", bg: "#dcfce7", color: "#166534" };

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

function Collection() {
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [kmLogs, setKmLogs] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => todayISO());
  const [rate, setRate] = useState("");
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [vList, dList, logs] = await Promise.all([
          fetchVehicles(),
          fetchDrivers(),
          fetchKmLogs(),
        ]);
        setVehicles(vList || []);
        setDrivers(dList || []);
        setKmLogs(logs || []);

        const firstRate = (logs || []).find(
          (l) => l.rate !== null && l.rate !== undefined
        );
        if (firstRate) setRate(String(firstRate.rate));
      } catch (err) {
        console.error(err);
        alert("Failed to load collection data from server.");
      }
    };

    load();
  }, []);

  const rateNumber = parseFloat(rate) || 0;

  const updateVehicleStatus = (vehicleNumber, newStatus) => {
    setVehicles((prev) => {
      const vehicle = prev.find((v) => v.vehicleNumber === vehicleNumber);
      if (!vehicle) return prev;

      const current = vehicle.status || "in_hub";
      if (
        current === "maintenance" ||
        current === "dco" ||
        current === "home_operated" ||
        current === newStatus
      ) {
        return prev;
      }

      updateVehicle(vehicle.id, { status: newStatus }).catch((err) => {
        console.error(err);
      });

      return prev.map((v) =>
        v.vehicleNumber === vehicleNumber ? { ...v, status: newStatus } : v
      );
    });
  };

  const dateEntries = useMemo(() => {
    const map = {};
    kmLogs
      .filter((log) => (log.date || "").slice(0, 10) === selectedDate)
      .forEach((log) => {
        const shiftKeyRaw = (log.shift || "morning").toLowerCase();
        const shiftKey = shiftKeyRaw === "evening" ? "evening" : "morning";
        if (!map[log.vehicleNumber]) {
          map[log.vehicleNumber] = {
            morning: { opening: "", closing: "", rate: "" },
            evening: { opening: "", closing: "", rate: "" },
          };
        }
        map[log.vehicleNumber][shiftKey] = {
          opening: log.openingKm ?? "",
          closing: log.closingKm ?? "",
          rate: log.rate ?? "",
        };
      });
    return map;
  }, [kmLogs, selectedDate]);

  const allRowsForDate = useMemo(() => {
    return vehicles.map((v, index) => {
      const data =
        dateEntries[v.vehicleNumber] || {
          morning: { opening: "", closing: "", rate: "" },
          evening: { opening: "", closing: "", rate: "" },
        };

      const morningOpening =
        data.morning.opening === 0
          ? 0
          : data.morning.opening !== ""
          ? Number(data.morning.opening)
          : "";
      const morningClosing =
        data.morning.closing === 0
          ? 0
          : data.morning.closing !== ""
          ? Number(data.morning.closing)
          : "";
      const eveningOpening =
        data.evening.opening === 0
          ? 0
          : data.evening.opening !== ""
          ? Number(data.evening.opening)
          : "";
      const eveningClosing =
        data.evening.closing === 0
          ? 0
          : data.evening.closing !== ""
          ? Number(data.evening.closing)
          : "";

      const morningKm =
        data.morning.opening !== "" && data.morning.closing !== ""
          ? morningClosing - morningOpening
          : "";
      const eveningKm =
        data.evening.opening !== "" && data.evening.closing !== ""
          ? eveningClosing - eveningOpening
          : "";

      const morningVal = morningKm !== "" ? morningKm : 0;
      const eveningVal = eveningKm !== "" ? eveningKm : 0;
      const hasKm = morningKm !== "" || eveningKm !== "";
      const totalKm = hasKm ? morningVal + eveningVal : "";

      const entryRateSource =
        data.morning.rate !== "" && !isNaN(Number(data.morning.rate))
          ? Number(data.morning.rate)
          : data.evening.rate !== "" && !isNaN(Number(data.evening.rate))
          ? Number(data.evening.rate)
          : rateNumber;
      const entryRate = entryRateSource;
      const earnings =
        totalKm !== "" && entryRate > 0 ? totalKm * entryRate : "";

      const status = v.status || "in_hub";
      const isAssigned = drivers.some(
        (d) => d.assignedVehicle === v.vehicleNumber
      );

      return {
        index: index + 1,
        vehicleId: v.id,
        vehicleNumber: v.vehicleNumber,
        morningOpening: data.morning.opening ?? "",
        morningClosing: data.morning.closing ?? "",
        eveningOpening: data.evening.opening ?? "",
        eveningClosing: data.evening.closing ?? "",
        morningKm,
        eveningKm,
        totalKm,
        earnings,
        status,
        isAssigned,
      };
    });
  }, [vehicles, dateEntries, rateNumber, drivers]);

  const rows = allRowsForDate.filter((r) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      r.vehicleNumber.toLowerCase().includes(q) ||
      (r.morningOpening + "").toLowerCase().includes(q) ||
      (r.morningClosing + "").toLowerCase().includes(q) ||
      (r.eveningOpening + "").toLowerCase().includes(q) ||
      (r.eveningClosing + "").toLowerCase().includes(q)
    );
  });

  const currentTotals = useMemo(() => {
    let totalKm = 0;
    let totalEarnings = 0;
    rows.forEach((r) => {
      if (r.totalKm !== "" && !isNaN(r.totalKm)) totalKm += r.totalKm;
      if (r.earnings !== "" && !isNaN(r.earnings)) totalEarnings += r.earnings;
    });
    return { totalKm, totalEarnings };
  }, [rows]);

  const updateKm = (vehicleNumber, shift, field, value, isAssigned) => {
    if (!isAssigned) return;

    const numVal = value === "" ? null : Number(value);
    const existing = kmLogs.find(
      (l) =>
        l.vehicleNumber === vehicleNumber &&
        (l.date || "").slice(0, 10) === selectedDate &&
        (l.shift || "morning") === shift
    );

    const nextLog = {
      ...existing,
      vehicleNumber,
      date: selectedDate,
      shift,
      openingKm:
        field === "opening"
          ? numVal
          : existing && existing.openingKm !== undefined
          ? existing.openingKm
          : null,
      closingKm:
        field === "closing"
          ? numVal
          : existing && existing.closingKm !== undefined
          ? existing.closingKm
          : null,
      rate:
        rateNumber ||
        (existing && existing.rate !== undefined ? existing.rate : null),
    };

    let eveningPayload = null;

    upsertKmLog({
      vehicleNumber,
      date: selectedDate,
      shift,
      openingKm: nextLog.openingKm,
      closingKm: nextLog.closingKm,
      rate: nextLog.rate,
    }).catch((err) => {
      console.error(err);
      alert("Failed to save KM log.");
    });

    setKmLogs((prev) => {
      const updated = prev.filter(
        (l) =>
          !(
            l.vehicleNumber === vehicleNumber &&
            (l.date || "").slice(0, 10) === selectedDate &&
            (l.shift || "morning") === shift
          )
      );
      updated.push(nextLog);

      if (
        shift === "morning" &&
        field === "closing" &&
        value !== "" &&
        value !== null &&
        !Number.isNaN(Number(value))
      ) {
        const existingEvening = updated.find(
          (l) =>
            l.vehicleNumber === vehicleNumber &&
            (l.date || "").slice(0, 10) === selectedDate &&
            (l.shift || "morning") === "evening"
        );

        const needsOpening =
          !existingEvening ||
          existingEvening.openingKm === null ||
          existingEvening.openingKm === undefined ||
          existingEvening.openingKm === "";

        if (needsOpening) {
          const eveningLog = {
            vehicleNumber,
            date: selectedDate,
            shift: "evening",
            openingKm: numVal,
            closingKm:
              existingEvening && existingEvening.closingKm !== undefined
                ? existingEvening.closingKm
                : null,
            rate:
              rateNumber ||
              (existingEvening && existingEvening.rate !== undefined
                ? existingEvening.rate
                : null),
          };

          eveningPayload = eveningLog;

          const withoutEvening = updated.filter(
            (l) =>
              !(
                l.vehicleNumber === vehicleNumber &&
                (l.date || "").slice(0, 10) === selectedDate &&
                (l.shift || "morning") === "evening"
              )
          );
          withoutEvening.push(eveningLog);
          updated.splice(0, updated.length, ...withoutEvening);
        }
      }

      if (field === "opening" && value !== "" && value !== null) {
        updateVehicleStatus(vehicleNumber, "on_road");
      }
      if (field === "closing") {
        const hasClosing =
          value !== "" && value !== null && !Number.isNaN(Number(value));
        updateVehicleStatus(vehicleNumber, hasClosing ? "in_hub" : "on_road");
      }

      return updated;
    });

    if (eveningPayload) {
      upsertKmLog(eveningPayload).catch((err) => {
        console.error(err);
        alert("Failed to save evening opening KM.");
      });
    }
  };

  const handleRateChange = (value) => {
    setRate(value);
  };

  const dailySummary = useMemo(() => {
    const summaryMap = {};

    kmLogs.forEach((log) => {
      const dateKey = (log.date || "").slice(0, 10);
      if (!dateKey) return;
      if (!summaryMap[dateKey]) summaryMap[dateKey] = 0;

      if (
        log.openingKm !== null &&
        log.openingKm !== undefined &&
        log.closingKm !== null &&
        log.closingKm !== undefined
      ) {
        const o = Number(log.openingKm);
        const c = Number(log.closingKm);
        if (!isNaN(o) && !isNaN(c) && c >= o) {
          summaryMap[dateKey] += c - o;
        }
      }
    });

    const list = Object.entries(summaryMap).map(([date, totalKm]) => ({
      date,
      totalKm,
      totalEarnings: rateNumber > 0 ? totalKm * rateNumber : 0,
    }));

    list.sort((a, b) => (a.date < b.date ? -1 : 1));
    return list;
  }, [kmLogs, rateNumber]);

  const maxKmInSummary = useMemo(
    () =>
      dailySummary.reduce(
        (max, d) => (d.totalKm > max ? d.totalKm : max),
        0
      ),
    [dailySummary]
  );

  const handleExport = () => {
    try {
      setExporting(true);

      if (!kmLogs.length) {
        alert("No collection data to export.");
        return;
      }

      const detailRows = kmLogs.map((log) => {
        const dateKey = (log.date || "").slice(0, 10);
        const opening = log.openingKm === 0 ? 0 : log.openingKm ?? "";
        const closing = log.closingKm === 0 ? 0 : log.closingKm ?? "";
        const totalKm =
          log.openingKm !== null &&
          log.openingKm !== undefined &&
          log.closingKm !== null &&
          log.closingKm !== undefined
            ? Number(log.closingKm) - Number(log.openingKm)
            : "";
        const entryRate =
          log.rate !== null && log.rate !== undefined
            ? Number(log.rate)
            : rateNumber;
        const earnings =
          totalKm !== "" && entryRate > 0 ? totalKm * entryRate : "";

        return {
          Date: dateKey,
          "Vehicle Number": log.vehicleNumber,
          Shift: log.shift || "morning",
          "Opening KM": opening,
          "Closing KM": closing,
          "Total KM": totalKm,
          "Per KM Rate": entryRate || "",
          Earnings: earnings === "" ? "" : earnings,
        };
      });

      const summaryRows = dailySummary.map((d) => ({
        Date: d.date,
        "Total KM": d.totalKm,
        "Per KM Rate": rateNumber || "",
        "Total Earnings": d.totalEarnings
          ? d.totalEarnings.toFixed(2)
          : "",
      }));

      const wb = XLSX.utils.book_new();
      const wsDetail = XLSX.utils.json_to_sheet(detailRows);
      XLSX.utils.book_append_sheet(wb, wsDetail, "Detail");

      const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
      XLSX.utils.book_append_sheet(wb, wsSummary, "Daily Summary");

      XLSX.writeFile(wb, "collection_km_datewise.xlsx");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <h2 className="page-title">Collection (KM Tracking)</h2>

      <div className="card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 16,
            alignItems: "flex-end",
            justifyContent: "space-between",
            marginBottom: 12,
          }}
        >
          <div className="form-field" style={{ maxWidth: 200 }}>
            <label className="form-label">Collection Date</label>
            <input
              type="date"
              className="form-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          <div className="form-field" style={{ maxWidth: 250 }}>
            <label className="form-label">Search Vehicle / KM</label>
            <input
              type="text"
              className="form-input"
              placeholder="Search by number or KM"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="form-field" style={{ maxWidth: 160 }}>
            <label className="form-label">Per KM Rate</label>
            <input
              type="number"
              className="form-input"
              placeholder="e.g. 12"
              value={rate}
              onChange={(e) => handleRateChange(e.target.value)}
            />
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: 4,
              minWidth: 190,
            }}
          >
            <button
              className="btn btn-outline"
              onClick={handleExport}
              disabled={exporting}
            >
              {exporting ? "Exporting..." : "Export Excel (All Dates)"}
            </button>
            <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
              Date {selectedDate}:{" "}
              <strong>{currentTotals.totalKm} km</strong>
              {rateNumber > 0 && (
                <>
                  {" "}
                  | Rs{" "}
                  <strong>
                    {currentTotals.totalEarnings.toFixed(2)}
                  </strong>
                </>
              )}
            </div>
            <div style={{ fontSize: "0.7rem", color: "#9ca3af" }}>
              KM can be entered only when vehicle is assigned to a driver.
              Status auto-switches between <strong>On Road</strong> and{" "}
              <strong>In Hub</strong> based on Closing KM.
            </div>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Vehicle</th>
                <th>Status</th>
                <th>Morning Opening</th>
                <th>Morning Closing</th>
                <th>Morning KM</th>
                <th>Evening Opening</th>
                <th>Evening Closing</th>
                <th>Evening KM</th>
                <th>Total KM</th>
                {rateNumber > 0 && <th>Earnings (Rs)</th>}
              </tr>
            </thead>
            <tbody>
              {!vehicles.length ? (
                <tr className="empty-row">
                  <td colSpan={rateNumber > 0 ? 11 : 10}>
                    No vehicles available.
                  </td>
                </tr>
              ) : !rows.length ? (
                <tr className="empty-row">
                  <td colSpan={rateNumber > 0 ? 11 : 10}>
                    No vehicles match search for this date.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const disabled = !r.isAssigned;
                  const disabledStyle = disabled
                    ? {
                        backgroundColor: "#f9fafb",
                        cursor: "not-allowed",
                      }
                    : {};

                  return (
                    <tr key={r.vehicleNumber}>
                      <td>{r.index}</td>
                      <td>{r.vehicleNumber}</td>
                      <td>
                        <StatusPill status={r.status} />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={r.morningOpening}
                          placeholder={
                            r.isAssigned ? "Opening" : "Assign driver first"
                          }
                          disabled={disabled}
                          style={disabledStyle}
                          onChange={(e) =>
                            updateKm(
                              r.vehicleNumber,
                              "morning",
                              "opening",
                              e.target.value,
                              r.isAssigned
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={r.morningClosing}
                          placeholder={
                            r.isAssigned ? "Closing" : "Assign driver first"
                          }
                          disabled={disabled}
                          style={disabledStyle}
                          onChange={(e) =>
                            updateKm(
                              r.vehicleNumber,
                              "morning",
                              "closing",
                              e.target.value,
                              r.isAssigned
                            )
                          }
                        />
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {r.morningKm !== "" ? r.morningKm : "-"}
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={r.eveningOpening}
                          placeholder={
                            r.isAssigned ? "Opening" : "Assign driver first"
                          }
                          disabled={disabled}
                          style={disabledStyle}
                          onChange={(e) =>
                            updateKm(
                              r.vehicleNumber,
                              "evening",
                              "opening",
                              e.target.value,
                              r.isAssigned
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={r.eveningClosing}
                          placeholder={
                            r.isAssigned ? "Closing" : "Assign driver first"
                          }
                          disabled={disabled}
                          style={disabledStyle}
                          onChange={(e) =>
                            updateKm(
                              r.vehicleNumber,
                              "evening",
                              "closing",
                              e.target.value,
                              r.isAssigned
                            )
                          }
                        />
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {r.eveningKm !== "" ? r.eveningKm : "-"}
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {r.totalKm !== "" ? r.totalKm : "-"}
                      </td>
                      {rateNumber > 0 && (
                        <td style={{ fontWeight: 600 }}>
                          {r.earnings !== ""
                            ? r.earnings.toFixed(2)
                            : "-"}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3
          style={{
            marginTop: 0,
            marginBottom: 8,
            fontSize: "0.95rem",
            fontWeight: 600,
          }}
        >
          Daily Earnings Summary
        </h3>
        <p style={{ fontSize: "0.78rem", color: "#6b7280", marginTop: 0 }}>
          Total KM and earnings per day based on saved entries and current rate.
        </p>

        {!dailySummary.length ? (
          <div
            style={{
              fontSize: "0.82rem",
              color: "#9ca3af",
              padding: "8px 0",
            }}
          >
            No data yet. Fill KM for any date to see summary.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {dailySummary.map((d) => {
              const widthPct =
                maxKmInSummary > 0
                  ? Math.max(8, Math.round((d.totalKm / maxKmInSummary) * 100))
                  : 0;

              return (
                <div
                  key={d.date}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: "0.8rem",
                  }}
                >
                  <div
                    style={{
                      width: 90,
                      color: "#4b5563",
                      fontWeight: d.date === selectedDate ? 700 : 500,
                    }}
                  >
                    {d.date}
                  </div>
                  <div
                    style={{
                      flex: 1,
                      background: "#e5e7eb",
                      borderRadius: 999,
                      overflow: "hidden",
                      height: 8,
                    }}
                  >
                    <div
                      style={{
                        width: `${widthPct}%`,
                        height: "100%",
                        background:
                          d.date === selectedDate ? "#1d4ed8" : "#10b981",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      width: 140,
                      textAlign: "right",
                      color: "#374151",
                    }}
                  >
                    {d.totalKm} km
                    {rateNumber > 0 && d.totalEarnings > 0 && (
                      <>
                        {" "}
                        | Rs {d.totalEarnings.toFixed(0)}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

export default Collection;
