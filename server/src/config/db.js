const sql = require("mssql");

const rawServer = process.env.DB_SERVER || "";
const [baseServer, instanceName] = rawServer.includes("\\")
  ? rawServer.split("\\", 2)
  : [rawServer, undefined];

const pool = new sql.ConnectionPool({
  server: baseServer,
  database: process.env.DB_NAME,
  user:
    process.env.DB_TRUSTED_CONNECTION === "true"
      ? undefined
      : process.env.DB_USER,
  password:
    process.env.DB_TRUSTED_CONNECTION === "true"
      ? undefined
      : process.env.DB_PASSWORD,
  port: instanceName ? undefined : Number(process.env.DB_PORT) || 1433,
  options: {
    encrypt: false,
    trustServerCertificate: true,
    instanceName,
  },
});

const poolConnect = pool.connect();

pool.on("error", (err) => {
  console.error("SQL pool error", err);
});

module.exports = { sql, pool, poolConnect };
