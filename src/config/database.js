const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'fixergo_db',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

// Función para verificar conexión
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Base de datos conectada exitosamente');
    connection.release();
    return true;
  } catch (err) {
    console.error('❌ Error al conectar a la base de datos:', err.message);
    return false;
  }
}

// Función helper para ejecutar consultas (MEJORADA)
async function executeQuery(sql, params = []) {
  try {
    const [results] = await pool.execute(sql, params);
    return results;
  } catch (error) {
    console.error('❌ Error en la consulta SQL:', {
      sql: sql,
      params: params,
      error: error.message
    });
    throw error;
  }
}

// Verificar conexión al iniciar
testConnection().catch(console.error);

module.exports = {
  pool,
  testConnection,
  executeQuery
};