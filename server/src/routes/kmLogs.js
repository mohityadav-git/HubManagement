const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

router.post("/", async (req, res) => {
  try {
    const { vehicleNumber, date, openingKm, closingKm, rate, shift } = req.body;

    if (!vehicleNumber || !date) {
      return res
        .status(400)
        .json({ message: "vehicleNumber and date required" });
    }

    const shiftValue = (shift || "morning").toLowerCase();
    if (!["morning", "evening"].includes(shiftValue)) {
      return res.status(400).json({ message: "shift must be morning or evening" });
    }

    await poolConnect;
    const request = pool.request();
    request.input("vehicleNumber", sql.NVarChar(30), vehicleNumber.toUpperCase());
    request.input("date", sql.Date, date);
    request.input("openingKm", sql.Decimal(18, 2), openingKm ?? null);
    request.input("closingKm", sql.Decimal(18, 2), closingKm ?? null);
    request.input("rate", sql.Decimal(18, 2), rate ?? null);
    request.input("shift", sql.NVarChar(20), shiftValue);

    await request.query(`
      MERGE dbo.KmLogs AS tgt
      USING (SELECT @vehicleNumber AS VehicleNumber, @date AS [Date], @shift AS Shift) AS src
      ON tgt.VehicleNumber = src.VehicleNumber AND tgt.[Date] = src.[Date] AND tgt.Shift = src.Shift
      WHEN MATCHED THEN
        UPDATE SET OpeningKm=@openingKm, ClosingKm=@closingKm, Rate=@rate, UpdatedAt=SYSDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (VehicleNumber, [Date], Shift, OpeningKm, ClosingKm, Rate, CreatedAt, UpdatedAt)
        VALUES (@vehicleNumber, @date, @shift, @openingKm, @closingKm, @rate, SYSDATETIME(), SYSDATETIME());
    `);

    res.status(201).json({ message: "KM log saved" });
  } catch (err) {
    console.error("Error saving KM log:", err);
    res.status(500).json({ message: "Error saving KM log" });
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
        ? "WHERE [Date] BETWEEN @from AND @to"
        : from
        ? "WHERE [Date] >= @from"
        : to
        ? "WHERE [Date] <= @to"
        : "";

    const result = await request.query(`
      SELECT
        Id AS id,
        VehicleNumber AS vehicleNumber,
        [Date] AS date,
        Shift AS shift,
        OpeningKm AS openingKm,
        ClosingKm AS closingKm,
        Rate AS rate,
        CreatedAt AS created_at,
        UpdatedAt AS updated_at
      FROM dbo.KmLogs
      ${where}
      ORDER BY [Date] DESC, VehicleNumber
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("Error fetching KM logs:", err);
    res.status(500).json({ message: "Error fetching KM logs" });
  }
});

module.exports = router;
