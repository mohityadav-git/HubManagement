const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

router.get("/", async (_req, res) => {
  try {
    await poolConnect;
    const result = await pool.request().query(`
      SELECT
        Id AS id,
        VehicleNumber AS vehicleNumber,
        Status AS status,
        PdfUrl AS pdfUrl,
        PdfName AS pdfName,
        Photos AS photos,
        CreatedAt AS created_at
      FROM dbo.Vehicles
      ORDER BY VehicleNumber
    `);

    const rows = result.recordset.map((row) => ({
      ...row,
      photos: row.photos ? JSON.parse(row.photos) : {},
    }));

    res.json(rows);
  } catch (err) {
    console.error("Error fetching vehicles:", err);
    res.status(500).json({ message: "Error fetching vehicles" });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      id,
      vehicleNumber,
      status = "in_hub",
      pdfDataUrl,
      pdfName,
      photos = {},
    } = req.body;

    if (!id || !vehicleNumber) {
      return res.status(400).json({ message: "id and vehicleNumber required" });
    }

    await poolConnect;
    const request = pool.request();
    request.input("id", sql.NVarChar(50), id);
    request.input("vehicleNumber", sql.NVarChar(30), vehicleNumber.toUpperCase());
    request.input("status", sql.NVarChar(20), status);
    request.input("pdfUrl", sql.NVarChar(sql.MAX), pdfDataUrl || null);
    request.input("pdfName", sql.NVarChar(200), pdfName || null);
    request.input("photos", sql.NVarChar(sql.MAX), JSON.stringify(photos || {}));

    await request.query(`
      INSERT INTO dbo.Vehicles (Id, VehicleNumber, Status, PdfUrl, PdfName, Photos)
      VALUES (@id, @vehicleNumber, @status, @pdfUrl, @pdfName, @photos)
    `);

    res.status(201).json({ message: "Vehicle created" });
  } catch (err) {
    console.error("Error creating vehicle:", err);
    res.status(500).json({ message: "Error creating vehicle" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { status, pdfDataUrl, pdfName, photos } = req.body;

    await poolConnect;
    const request = pool.request();
    request.input("id", sql.NVarChar(50), id);
    request.input("status", sql.NVarChar(20), status || null);
    request.input("pdfUrl", sql.NVarChar(sql.MAX), pdfDataUrl || null);
    request.input("pdfName", sql.NVarChar(200), pdfName || null);
    request.input(
      "photos",
      sql.NVarChar(sql.MAX),
      photos ? JSON.stringify(photos) : null
    );

    await request.query(`
      UPDATE dbo.Vehicles
      SET
        Status = COALESCE(@status, Status),
        PdfUrl = COALESCE(@pdfUrl, PdfUrl),
        PdfName = COALESCE(@pdfName, PdfName),
        Photos = COALESCE(@photos, Photos)
      WHERE Id = @id
    `);

    res.json({ message: "Vehicle updated" });
  } catch (err) {
    console.error("Error updating vehicle:", err);
    res.status(500).json({ message: "Error updating vehicle" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await poolConnect;
    await pool
      .request()
      .input("id", sql.NVarChar(50), req.params.id)
      .query(`DELETE FROM dbo.Vehicles WHERE Id = @id`);

    res.json({ message: "Vehicle deleted" });
  } catch (err) {
    console.error("Error deleting vehicle:", err);
    res.status(500).json({ message: "Error deleting vehicle" });
  }
});

module.exports = router;
