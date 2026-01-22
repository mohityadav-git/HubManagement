const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

router.get("/", async (_req, res) => {
  try {
    await poolConnect;

    const result = await pool.request().query(`
      SELECT
        Id AS id,
        Name AS name,
        PhoneNumber AS phoneNumber,
        AssignedVehicle AS assignedVehicle,
        LicenseNumber AS licenseNumber,
        IsActive AS isActive,
        CreatedAt AS created_at
      FROM dbo.Drivers
      ORDER BY Name
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("Error fetching drivers:", err);
    res.status(500).json({ message: "Error fetching drivers" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { id, name, phoneNumber, licenseNumber, isActive = true } = req.body;
    if (!id || !name) {
      return res.status(400).json({ message: "id and name required" });
    }

    await poolConnect;
    const request = pool.request();
    request.input("id", sql.NVarChar(50), id);
    request.input("name", sql.NVarChar(100), name);
    request.input("phoneNumber", sql.NVarChar(20), phoneNumber || null);
    request.input("licenseNumber", sql.NVarChar(50), licenseNumber || null);
    request.input("isActive", sql.Bit, isActive ? 1 : 0);

    await request.query(`
      INSERT INTO dbo.Drivers (Id, Name, PhoneNumber, LicenseNumber, IsActive)
      VALUES (@id, @name, @phoneNumber, @licenseNumber, @isActive)
    `);

    res.status(201).json({ message: "Driver created" });
  } catch (err) {
    console.error("Error creating driver:", err);
    res.status(500).json({ message: "Error creating driver" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phoneNumber, licenseNumber, isActive, assignedVehicle } =
      req.body;

    await poolConnect;
    const request = pool.request();
    request.input("id", sql.NVarChar(50), id);
    request.input("name", sql.NVarChar(100), name || null);
    request.input("phoneNumber", sql.NVarChar(20), phoneNumber || null);
    request.input("licenseNumber", sql.NVarChar(50), licenseNumber || null);
    request.input(
      "isActive",
      sql.Bit,
      typeof isActive === "boolean" ? (isActive ? 1 : 0) : null
    );
    request.input("assignedVehicle", sql.NVarChar(50), assignedVehicle || null);

    await request.query(`
      UPDATE dbo.Drivers
      SET
        Name = COALESCE(@name, Name),
        PhoneNumber = COALESCE(@phoneNumber, PhoneNumber),
        LicenseNumber = COALESCE(@licenseNumber, LicenseNumber),
        IsActive = COALESCE(@isActive, IsActive),
        AssignedVehicle = @assignedVehicle
      WHERE Id = @id
    `);

    res.json({ message: "Driver updated" });
  } catch (err) {
    console.error("Error updating driver:", err);
    res.status(500).json({ message: "Error updating driver" });
  }
});

module.exports = router;
