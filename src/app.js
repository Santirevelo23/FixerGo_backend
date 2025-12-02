// src/app.js
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

// Importar middleware de errores
const errorHandler = require('./middleware/errorHandler');

// 🔹 Rutas
const authRoutes = require('./routes/auth');
const profesionalRoutes = require('./routes/profesionales');
const servicioRoutes = require('./routes/servicios');
const categoriaRoutes = require('./routes/categorias');
const mensajeRoutes = require('./routes/mensajes');
const resenaRoutes = require('./routes/resenas');
// 🔹 NUEVA RUTA DE NOTIFICACIONES
const notificacionRoutes = require('./routes/notificaciones');

// Configurar Socket.IO
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  }
});

// Middleware de seguridad
app.use(helmet());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Middleware CORS más específico
app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://192.168.20.8:3000',
    'http://192.168.20.8',
    'http://localhost',
    'http://127.0.0.1:3000',
    'http://192.168.20.15:3000',
    'http://192.168.20.15'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 🔹 Usar rutas
app.use('/api/auth', authRoutes);
app.use('/api/profesionales', profesionalRoutes);
app.use('/api/servicios', servicioRoutes);
app.use('/api/categorias', categoriaRoutes);
app.use('/api/mensajes', mensajeRoutes);
app.use('/api/resenas', resenaRoutes);
// ✅ NUEVA RUTA REGISTRADA
app.use('/api/notificaciones', notificacionRoutes);

// Socket.IO para chat en tiempo real
const chatSocket = require('./sockets/chatSocket');
chatSocket(io);

// Ruta específica para /api
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: '🚀 FixerGo API está funcionando!',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
    endpoints: {
      home: '/',
      health: '/health',
      auth: '/api/auth',
      professionals: '/api/profesionales',
      services: '/api/servicios',
      categories: '/api/categorias',
      messages: '/api/mensajes',
      reviews: '/api/resenas',
      notifications: '/api/notificaciones' // 👈 agregado
    }
  });
});

// Ruta de prueba mejorada
app.get('/', (req, res) => {
  res.json({
    message: 'FixerGo API funcionando correctamente',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

// Ruta para health check mejorada
app.get('/health', async (req, res) => {
  const { testConnection } = require('./config/database');
  const dbStatus = await testConnection();

  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    database: dbStatus ? 'connected' : 'disconnected',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime()
  });
});

// Manejo de errores 404 (DEBE ir antes del errorHandler)
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Ruta no encontrada',
    path: req.originalUrl,
    method: req.method
  });
});

// ✅ MIDDLEWARE DE ERRORES (DEBE ser el último)
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`🚀 Servidor FixerGo corriendo en puerto ${PORT}`);
  console.log(`🌍 Ambiente: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 CORS Origin: ${process.env.CORS_ORIGIN || 'http://localhost:3000'}`);
  console.log(`⏰ Iniciado: ${new Date().toISOString()}`);
});

// Manejo graceful de shutdown
process.on('SIGTERM', () => {
  console.log('🛑 Recibido SIGTERM, cerrando servidor gracefully...');
  server.close(() => {
    console.log('✅ Servidor cerrado');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('🛑 Recibido SIGINT, cerrando servidor gracefully...');
  server.close(() => {
    console.log('✅ Servidor cerrado');
    process.exit(0);
  });
});

module.exports = { app, server };
