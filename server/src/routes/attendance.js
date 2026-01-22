const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

router.post("/", async (req, res) => {
  try {
    const { driver_id, date, status, assigned_vehicle } = req.body;

    if (!driver_id || !date || !status) {
      return res.status(400).json({ message: "driver_id, date, status required" });
    }

    await poolConnect;
    const request = pool.request();

    request.input("driverId", sql.NVarChar(50), driver_id);
    request.input("date", sql.Date, date);
    request.input("status", sql.NVarChar(20), status);
    request.input("assignedVehicle", sql.NVarChar(50), assigned_vehicle || null);

    await request.query(`
      MERGE dbo.Attendance AS tgt
      USING (SELECT @driverId AS DriverId, @date AS [Date]) AS src
      ON tgt.DriverId = src.DriverId AND tgt.[Date] = src.[Date]
      WHEN MATCHED THEN
        UPDATE SET Status = @status,
                   AssignedVehicle = @assignedVehicle,
                   UpdatedAt = SYSDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (DriverId, [Date], Status, AssignedVehicle, CreatedAt, UpdatedAt)
        VALUES (@driverId, @date, @status, @assignedVehicle, SYSDATETIME(), SYSDATETIME());
    `);

    res.status(201).json({ message: "Attendance saved" });
  } catch (err) {
    console.error("Error saving attendance:", err);
    res.status(500).json({ message: "Error saving attendance" });
  }
});

router.get("/", async (req, res) => {
  try {
    const { from, to } = req.query;
    await poolConnect;

    const request = pool.request();
    if (from) request.input("from", sql.Date, from);
    if (to) request.input("to", sql.Date, to);

    const where =
      from && to
        ? "WHERE a.[Date] BETWEEN @from AND @to"
        : from
        ? "WHERE a.[Date] >= @from"
        : to
        ? "WHERE a.[Date] <= @to"
        : "";

    const result = await request.query(`
      SELECT
        a.Id AS id,
        a.DriverId AS driver_id,
        d.Name AS driver_name,
        d.PhoneNumber AS phone_number,
        d.AssignedVehicle AS assigned_vehicle,
        a.[Date] AS date,
        a.Status AS status,
        a.CreatedAt AS created_at,
        a.UpdatedAt AS updated_at
      FROM dbo.Attendance a
      JOIN dbo.Drivers d ON a.DriverId = d.Id
      ${where}
      ORDER BY a.[Date] DESC, a.UpdatedAt DESC
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("Error fetching attendance:", err);
    res.status(500).json({ message: "Error fetching attendance" });
  }
});

module.exports = router;
