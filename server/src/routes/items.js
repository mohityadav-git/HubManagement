const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

router.get("/", async (req, res) => {
  try {
    const { from, to, driverId } = req.query;
    await poolConnect;

    const request = pool.request();
    if (from) request.input("from", sql.Date, from);
    if (to) request.input("to", sql.Date, to);
    if (driverId) request.input("driverId", sql.NVarChar(50), driverId);

    const whereParts = [];
    if (from && to) {
      whereParts.push("i.[Date] BETWEEN @from AND @to");
    } else if (from) {
      whereParts.push("i.[Date] >= @from");
    } else if (to) {
      whereParts.push("i.[Date] <= @to");
    }
    if (driverId) {
      whereParts.push("i.DriverId = @driverId");
    }
    const where = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";

    const result = await request.query(`
      SELECT
        i.Id AS id,
        i.DriverId AS driver_id,
        d.Name AS driver_name,
        d.AssignedVehicle AS assigned_vehicle,
        i.[Date] AS date,
        i.ItemType AS item_type,
        i.Quantity AS quantity,
        i.Status AS status,
        i.Notes AS notes,
        i.CreatedAt AS created_at,
        i.UpdatedAt AS updated_at
      FROM dbo.IssuedItems i
      JOIN dbo.Drivers d ON i.DriverId = d.Id
      ${where}
      ORDER BY i.[Date] DESC, i.UpdatedAt DESC
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("Error fetching issued items:", err);
    res.status(500).json({ message: "Error fetching issued items" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { driver_id, date, item_type, quantity, status = "issued", notes } =
      req.body;

    if (!driver_id || !date || !item_type || quantity === undefined) {
      return res
        .status(400)
        .json({ message: "driver_id, date, item_type, quantity required" });
    }

    await poolConnect;
    const request = pool.request();
    request.input("driverId", sql.NVarChar(50), driver_id);
    request.input("date", sql.Date, date);
    request.input("itemType", sql.NVarChar(50), item_type);
    request.input("quantity", sql.Int, Number(quantity));
    request.input("status", sql.NVarChar(20), status);
    request.input("notes", sql.NVarChar(200), notes || null);

    const result = await request.query(`
      INSERT INTO dbo.IssuedItems (DriverId, [Date], ItemType, Quantity, Status, Notes)
      OUTPUT
        inserted.Id AS id,
        inserted.DriverId AS driver_id,
        inserted.[Date] AS date,
        inserted.ItemType AS item_type,
        inserted.Quantity AS quantity,
        inserted.Status AS status,
        inserted.Notes AS notes,
        inserted.CreatedAt AS created_at,
        inserted.UpdatedAt AS updated_at
      VALUES (@driverId, @date, @itemType, @quantity, @status, @notes)
    `);

    res.status(201).json(result.recordset[0]);
  } catch (err) {
    console.error("Error creating issued item:", err);
    res.status(500).json({ message: "Error creating issued item" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { driver_id, date, item_type, quantity, status, notes } = req.body;

    await poolConnect;
    const request = pool.request();
    request.input("id", sql.Int, Number(id));
    request.input("driverId", sql.NVarChar(50), driver_id || null);
    request.input("date", sql.Date, date || null);
    request.input("itemType", sql.NVarChar(50), item_type || null);
    request.input(
      "quantity",
      sql.Int,
      quantity !== undefined && quantity !== null ? Number(quantity) : null
    );
    request.input("status", sql.NVarChar(20), status || null);
    request.input("notes", sql.NVarChar(200), notes || null);

    const result = await request.query(`
      UPDATE dbo.IssuedItems
      SET
        DriverId = COALESCE(@driverId, DriverId),
        [Date] = COALESCE(@date, [Date]),
        ItemType = COALESCE(@itemType, ItemType),
        Quantity = COALESCE(@quantity, Quantity),
        Status = COALESCE(@status, Status),
        Notes = COALESCE(@notes, Notes),
        UpdatedAt = SYSDATETIME()
      WHERE Id = @id;

      SELECT
        Id AS id,
        DriverId AS driver_id,
        [Date] AS date,
        ItemType AS item_type,
        Quantity AS quantity,
        Status AS status,
        Notes AS notes,
        CreatedAt AS created_at,
        UpdatedAt AS updated_at
      FROM dbo.IssuedItems
      WHERE Id = @id;
    `);

    res.json(result.recordset[0]);
  } catch (err) {
    console.error("Error updating issued item:", err);
    res.status(500).json({ message: "Error updating issued item" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await poolConnect;
    const request = pool.request();
    request.input("id", sql.Int, Number(req.params.id));
    await request.query(`DELETE FROM dbo.IssuedItems WHERE Id = @id`);
    res.json({ message: "Issued item deleted" });
  } catch (err) {
    console.error("Error deleting issued item:", err);
    res.status(500).json({ message: "Error deleting issued item" });
  }
});

module.exports = router;
