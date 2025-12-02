// src/controllers/notificacionesController.js
const db = require('../config/database');

/**
 * Helper reutilizable para crear notificaciones desde otros controladores
 * 
 * @param {number} idUsuario   id_usuario en tabla usuarios
 * @param {string} tipo        código de tipo (SOLICITUD_NUEVA, SERVICIO_ACEPTADO, etc.)
 * @param {string} titulo      título corto
 * @param {string} mensaje     descripción de la notificación
 * @param {object|null} data   objeto opcional con info extra (id_servicio, etc.)
 */
async function crearNotificacion(idUsuario, tipo, titulo, mensaje, data = null) {
  try {
    await db.executeQuery(
      `
      INSERT INTO notificaciones 
        (id_usuario, tipo, titulo, mensaje, data)
      VALUES (?, ?, ?, ?, ?)
      `,
      [
        idUsuario,
        tipo,
        titulo,
        mensaje,
        data ? JSON.stringify(data) : null
      ]
    );
  } catch (error) {
    console.error('Error al crear notificación:', error);
    // OJO: no lanzamos el error para no romper el flujo del resto del controlador
  }
}

// 🔹 Listar notificaciones del usuario logueado
async function getNotificaciones(req, res) {
  try {
    const idUsuario = req.user.id_usuario;

    const rows = await db.executeQuery(
      `
      SELECT 
        id_notificacion,
        tipo,
        titulo,
        mensaje,
        data,
        leido,
        created_at
      FROM notificaciones
      WHERE id_usuario = ?
      ORDER BY created_at DESC
      `,
      [idUsuario]
    );

    res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Error en getNotificaciones:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener notificaciones.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// 🔹 Marcar UNA notificación como leída
async function marcarComoLeida(req, res) {
  try {
    const { id_notificacion } = req.params;
    const idUsuario = req.user.id_usuario;

    const result = await db.executeQuery(
      `
      UPDATE notificaciones
      SET leido = 1
      WHERE id_notificacion = ? AND id_usuario = ?
      `,
      [id_notificacion, idUsuario]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notificación no encontrada.'
      });
    }

    res.json({
      success: true,
      message: 'Notificación marcada como leída.'
    });
  } catch (error) {
    console.error('Error en marcarComoLeida:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar notificación.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

// 🔹 Marcar TODAS las notificaciones como leídas
async function marcarTodasComoLeidas(req, res) {
  try {
    const idUsuario = req.user.id_usuario;

    await db.executeQuery(
      `
      UPDATE notificaciones
      SET leido = 1
      WHERE id_usuario = ?
      `,
      [idUsuario]
    );

    res.json({
      success: true,
      message: 'Todas las notificaciones marcadas como leídas.'
    });
  } catch (error) {
    console.error('Error en marcarTodasComoLeidas:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar notificaciones.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}

module.exports = {
  crearNotificacion,       // usado desde otros controladores
  getNotificaciones,
  marcarComoLeida,
  marcarTodasComoLeidas,
};
