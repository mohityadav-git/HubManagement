import { useEffect, useMemo, useState } from "react";
import { fetchDrivers, fetchAttendance, fetchVehicles } from "../localData";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  LabelList,
} from "recharts";

const PIE_COLORS = ["#16a34a", "#2563eb", "#dc2626"];

function AnimatedNumber({ value, duration = 500 }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    let frameId;
    const start = display;
    const diff = value - start;
    if (diff === 0) return;

    const startTime = performance.now();

    const animate = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(start + diff * eased);
      setDisplay(current);
      if (t < 1) {
        frameId = requestAnimationFrame(animate);
      }
    };

    frameId = requestAnimationFrame(animate);

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [value]);

  return <span>{display}</span>;
}

function Dashboard() {
  const [drivers, setDrivers] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [vehicles, setVehicles] = useState([]);

  const [date, setDate] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });

  useEffect(() => {
    const load = async () => {
      try {
        const [dList, aList, vList] = await Promise.all([
          fetchDrivers(),
          fetchAttendance(),
          fetchVehicles(),
        ]);
        setDrivers(dList || []);
        setAttendance(aList || []);
        setVehicles(vList || []);
      } catch (err) {
        console.error(err);
        alert("Failed to load dashboard data.");
      }
    };

    load();
  }, []);

  const summary = useMemo(() => {
    let present = 0;
    let pwc = 0;
    let leave = 0;

    drivers.forEach((driver) => {
      const driverId = driver.id;
      const records = attendance.filter((row) => {
        if (row.driver_id !== driverId) return false;
        const rowDate = (row.date || "").slice(0, 10);
        return rowDate === date;
      });

      if (!records.length) {
        leave += 1;
        return;
      }

      const latest = records.reduce((acc, r) => {
        const tAcc = acc.updated_at || acc.created_at || "";
        const tR = r.updated_at || r.created_at || "";
        return tR > tAcc ? r : acc;
      });

      if (latest.status === "present") present += 1;
      else if (latest.status === "pwc") pwc += 1;
      else leave += 1;
    });

    return {
      total: drivers.length,
      present,
      pwc,
      leave,
    };
  }, [drivers, attendance, date]);

  const chartData = useMemo(
    () => [
      { name: "Present", value: summary.present },
      { name: "PWC", value: summary.pwc },
      { name: "Leave", value: summary.leave },
    ],
    [summary]
  );

  return (
    <>
      <h2 className="page-title">Dashboard</h2>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="form-grid">
          <div className="form-field" style={{ maxWidth: 220 }}>
            <label className="form-label">Attendance Date</label>
            <input
              type="date"
              className="form-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-metrics">
          <div className="dash-count dash-total">
            <div className="dash-icon">ƒ%­</div>
            <span className="dash-label">Total Drivers</span>
            <span className="dash-value">
              <AnimatedNumber value={summary.total} />
            </span>
            <span className="dash-sub">
              All drivers registered in the system
            </span>
          </div>

          <div className="dash-count dash-present">
            <div className="dash-icon">P</div>
            <span className="dash-label">Present</span>
            <span className="dash-value">
              <AnimatedNumber value={summary.present} />
            </span>
            <span className="dash-sub">Marked as Present for the day</span>
          </div>

          <div className="dash-count dash-pwc">
            <div className="dash-icon">W</div>
            <span className="dash-label">PWC</span>
            <span className="dash-value">
              <AnimatedNumber value={summary.pwc} />
            </span>
            <span className="dash-sub">On PWC with assigned vehicle</span>
          </div>

          <div className="dash-count dash-leave">
            <div className="dash-icon">L</div>
            <span className="dash-label">Leave</span>
            <span className="dash-value">
              <AnimatedNumber value={summary.leave} />
            </span>
            <span className="dash-sub">Absent / not marked present</span>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-title">Attendance Breakdown</div>
          <div className="chart-subtitle">
            Present vs PWC vs Leave for selected date
          </div>

          <div className="chart-wrapper">
            {summary.total === 0 ? (
              <div className="chart-empty">
                No drivers found. Add drivers first.
              </div>
            ) : summary.present === 0 &&
              summary.pwc === 0 &&
              summary.leave === 0 ? (
              <div className="chart-empty">
                No attendance marked for this date.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="50%"
                    outerRadius="80%"
                    paddingAngle={3}
                    label={(entry) => {
                      const total =
                        summary.present + summary.pwc + summary.leave;
                      if (total === 0) return "";
                      const pct = ((entry.value / total) * 100).toFixed(1);
                      return `${pct}%`;
                    }}
                    labelStyle={{
                      fontSize: "12px",
                      fill: "#111827",
                      fontWeight: 600,
                    }}
                  >
                    {chartData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

     
    </>
  );
}

export default Dashboard;
