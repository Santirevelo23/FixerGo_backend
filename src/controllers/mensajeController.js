const db = require('../config/database');

// Obtener mensajes de un servicio
exports.getMensajesPorServicio = async (req, res) => {
  try {
    const { id_servicio } = req.params;
    const id_usuario = req.user.id_usuario;

    // Verificar que el usuario sea parte del servicio
    const servicio = await db.executeQuery(
      `
      SELECT 
        s.id_cliente,
        p.id_usuario as id_profesional_usuario
      FROM servicios s
      INNER JOIN profesionales p ON s.id_profesional = p.id_profesional
      WHERE s.id_servicio = ?
      `,
      [id_servicio]
    );

    if (servicio.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Servicio no encontrado.'
      });
    }

    // Verificar que el usuario sea el cliente o el profesional
    const esParticipante =
      servicio[0].id_cliente === id_usuario ||
      servicio[0].id_profesional_usuario === id_usuario;

    if (!esParticipante) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permiso para ver estos mensajes.'
      });
    }

    const mensajes = await db.executeQuery(
      `
      SELECT 
        m.*,
        u.nombre as nombre_emisor,
        u.foto_perfil as foto_emisor
      FROM mensajes m
      INNER JOIN usuarios u ON m.id_emisor = u.id_usuario
      WHERE m.id_servicio = ?
      ORDER BY m.fecha_envio ASC
      `,
      [id_servicio]
    );

    res.json({
      success: true,
      data: mensajes
    });
  } catch (error) {
    console.error('Error en getMensajesPorServicio:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener mensajes.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Enviar mensaje (HTTP - respaldo)
exports.enviarMensaje = async (req, res) => {
  try {
    const { id_servicio, contenido } = req.body;
    const id_emisor = req.user.id_usuario;

    if (!contenido || contenido.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'El mensaje no puede estar vacío.'
      });
    }

    // Verificar que el servicio exista y obtener participantes
    const servicio = await db.executeQuery(
      `
      SELECT 
        s.*,
        p.id_usuario as id_profesional_usuario
      FROM servicios s
      INNER JOIN profesionales p ON s.id_profesional = p.id_profesional
      WHERE s.id_servicio = ?
      `,
      [id_servicio]
    );

    if (servicio.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Servicio no encontrado.'
      });
    }

    // Solo se puede chatear si el servicio está aceptado o en proceso
    if (
      servicio[0].estado !== 'aceptado' &&
      servicio[0].estado !== 'en_proceso'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Solo puedes enviar mensajes en servicios aceptados o en proceso.'
      });
    }

    // Verificar que el emisor sea parte del servicio
    const esCliente = servicio[0].id_cliente === id_emisor;
    const esProfesional = servicio[0].id_profesional_usuario === id_emisor;

    if (!esCliente && !esProfesional) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permiso para enviar mensajes en este servicio.'
      });
    }

    // 🚨 IMPORTANTE: NO CONFIAR EN id_receptor DEL BODY
    // Calculamos el receptor en el backend según quién es el emisor
    let id_receptor;

    if (esCliente) {
      id_receptor = servicio[0].id_profesional_usuario;
    } else if (esProfesional) {
      id_receptor = servicio[0].id_cliente;
    } else {
      // No debería llegar aquí por la validación previa, pero por seguridad:
      return res.status(403).json({
        success: false,
        message: 'No se pudo determinar el receptor del mensaje.'
      });
    }

    const result = await db.executeQuery(
      `
      INSERT INTO mensajes (id_servicio, id_emisor, id_receptor, contenido)
      VALUES (?, ?, ?, ?)
      `,
      [id_servicio, id_emisor, id_receptor, contenido.trim()]
    );

    // Obtener el mensaje completo
    const mensaje = await db.executeQuery(
      `
      SELECT 
        m.*,
        u.nombre as nombre_emisor,
        u.foto_perfil as foto_emisor
      FROM mensajes m
      INNER JOIN usuarios u ON m.id_emisor = u.id_usuario
      WHERE m.id_mensaje = ?
      `,
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: 'Mensaje enviado exitosamente.',
      data: mensaje[0]
    });
  } catch (error) {
    console.error('Error en enviarMensaje:', error);
    res.status(500).json({
      success: false,
      message: 'Error al enviar mensaje.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Marcar mensajes como leídos
exports.marcarComoLeido = async (req, res) => {
  try {
    const { id_servicio } = req.params;
    const id_usuario = req.user.id_usuario;

    // (Opcional pero recomendable) Verificar que el usuario pertenece al servicio
    const servicio = await db.executeQuery(
      `
      SELECT 
        s.id_cliente,
        p.id_usuario as id_profesional_usuario
      FROM servicios s
      INNER JOIN profesionales p ON s.id_profesional = p.id_profesional
      WHERE s.id_servicio = ?
      `,
      [id_servicio]
    );

    if (servicio.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Servicio no encontrado.'
      });
    }

    const esParticipante =
      servicio[0].id_cliente === id_usuario ||
      servicio[0].id_profesional_usuario === id_usuario;

    if (!esParticipante) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permiso para modificar mensajes de este servicio.'
      });
    }

    await db.executeQuery(
      `
      UPDATE mensajes 
      SET leido = TRUE 
      WHERE id_servicio = ? AND id_receptor = ? AND leido = FALSE
      `,
      [id_servicio, id_usuario]
    );

    res.json({
      success: true,
      message: 'Mensajes marcados como leídos.'
    });
  } catch (error) {
    console.error('Error en marcarComoLeido:', error);
    res.status(500).json({
      success: false,
      message: 'Error al marcar mensajes.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Obtener mensajes no leídos
exports.getMensajesNoLeidos = async (req, res) => {
  try {
    const id_usuario = req.user.id_usuario;

    const mensajes = await db.executeQuery(
      `
      SELECT 
        id_servicio,
        COUNT(*) as cantidad
      FROM mensajes
      WHERE id_receptor = ? AND leido = FALSE
      GROUP BY id_servicio
      `,
      [id_usuario]
    );

    res.json({
      success: true,
      data: mensajes
    });
  } catch (error) {
    console.error('Error en getMensajesNoLeidos:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener mensajes no leídos.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
