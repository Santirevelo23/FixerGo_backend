// src/sockets/chatSocket.js
const db = require('../config/database');
const jwt = require('jsonwebtoken');
const { JWT } = require('../config/constants');

module.exports = (io) => {
  // 🔐 Middleware de autenticación para TODOS los sockets
  io.use((socket, next) => {
    try {
      let token = null;

      // 1) Forma recomendada: handshake.auth.token
      if (socket.handshake.auth && socket.handshake.auth.token) {
        token = socket.handshake.auth.token;
      }
      // 2) Authorization: Bearer xxx
      else if (
        socket.handshake.headers &&
        socket.handshake.headers.authorization
      ) {
        const authHeader = socket.handshake.headers.authorization;
        if (authHeader.startsWith('Bearer ')) {
          token = authHeader.replace('Bearer ', '').trim();
        }
      }
      // 3) Query (?token=xxx) como último recurso
      else if (socket.handshake.query && socket.handshake.query.token) {
        token = socket.handshake.query.token;
      }

      if (!token) {
        console.warn('❌ Socket sin token, rechazando conexión');
        return next(new Error('AUTH_TOKEN_REQUIRED'));
      }

      if (!JWT.SECRET) {
        console.error('❌ JWT.SECRET no definido');
        return next(new Error('SERVER_JWT_MISCONFIG'));
      }

      const decoded = jwt.verify(token, JWT.SECRET);
      // decoded: { id_usuario, tipo_usuario, ... }
      socket.user = decoded;

      console.log(
        `✅ Socket autenticado: usuario ${decoded.id_usuario} (${decoded.tipo_usuario})`
      );
      next();
    } catch (err) {
      console.error('❌ Error autenticando socket:', err.message);
      next(new Error('AUTH_TOKEN_INVALID'));
    }
  });

  io.on('connection', (socket) => {
    console.log('✅ Usuario conectado al chat:', socket.id);

    const usuarioActual = socket.user; // { id_usuario, tipo_usuario }

    // ================== UNIRSE A UNA SALA ==================
    socket.on('join_room', async (id_servicio) => {
      try {
        if (!id_servicio || isNaN(parseInt(id_servicio))) {
          socket.emit('error', { message: 'ID de servicio no válido' });
          return;
        }

        const servicio = await db.executeQuery(
          `
          SELECT 
            s.id_cliente,
            s.estado,
            p.id_usuario AS id_profesional_usuario
          FROM servicios s
          INNER JOIN profesionales p ON s.id_profesional = p.id_profesional
          WHERE s.id_servicio = ?
        `,
          [id_servicio]
        );

        if (servicio.length === 0) {
          socket.emit('error', { message: 'Servicio no encontrado' });
          return;
        }

        const {
          id_cliente,
          id_profesional_usuario,
          estado,
        } = servicio[0];

        if (estado !== 'aceptado' && estado !== 'en_proceso') {
          socket.emit('error', {
            message:
              'Solo puedes chatear en servicios aceptados o en proceso',
            estado,
          });
          return;
        }

        const idUsuarioSocket = usuarioActual?.id_usuario;
        const esParticipante =
          idUsuarioSocket === id_cliente ||
          idUsuarioSocket === id_profesional_usuario;

        if (!esParticipante) {
          socket.emit('error', {
            message:
              'No tienes permiso para unirte al chat de este servicio',
          });
          return;
        }

        const roomName = `servicio_${id_servicio}`;
        socket.join(roomName);

        console.log(
          `👥 Usuario ${idUsuarioSocket} (${socket.id}) se unió a ${roomName}`
        );

        socket.emit('room_joined', { room: roomName, id_servicio });
      } catch (error) {
        console.error('❌ Error al unirse a sala:', error);
        socket.emit('error', {
          message: 'Error al unirse a la sala',
          details:
            process.env.NODE_ENV === 'development'
              ? error.message
              : undefined,
        });
      }
    });

    // ================== ENVIAR MENSAJE ==================
    socket.on('send_message', async (data) => {
      try {
        const { id_servicio, contenido } = data || {};
        const id_emisor = usuarioActual?.id_usuario;

        // Validaciones básicas
        if (!id_servicio || !id_emisor || !contenido?.trim()) {
          socket.emit('error', {
            message: 'Datos del mensaje incompletos',
          });
          return;
        }

        if (contenido.trim().length === 0) {
          socket.emit('error', {
            message: 'El mensaje no puede estar vacío',
          });
          return;
        }

        // Verificar servicio y participantes
        const servicio = await db.executeQuery(
          `
          SELECT 
            s.*,
            s.id_cliente,
            p.id_usuario AS id_profesional_usuario
          FROM servicios s
          INNER JOIN profesionales p ON s.id_profesional = p.id_profesional
          WHERE s.id_servicio = ?
        `,
          [id_servicio]
        );

        if (servicio.length === 0) {
          socket.emit('error', { message: 'Servicio no encontrado' });
          return;
        }

        const {
          id_cliente,
          id_profesional_usuario,
          estado,
        } = servicio[0];

        if (estado !== 'aceptado' && estado !== 'en_proceso') {
          socket.emit('error', {
            message:
              'Solo puedes enviar mensajes en servicios aceptados o en proceso',
            estado,
          });
          return;
        }

        // Verificar que el usuario sea parte del servicio
        let id_receptor = null;

        if (id_emisor === id_cliente) {
          id_receptor = id_profesional_usuario;
        } else if (id_emisor === id_profesional_usuario) {
          id_receptor = id_cliente;
        } else {
          socket.emit('error', {
            message:
              'No tienes permiso para enviar mensajes en este servicio',
          });
          return;
        }

        // Guardar en BD
        const result = await db.executeQuery(
          `
          INSERT INTO mensajes (id_servicio, id_emisor, id_receptor, contenido)
          VALUES (?, ?, ?, ?)
        `,
          [id_servicio, id_emisor, id_receptor, contenido.trim()]
        );

        // Obtener mensaje completo
        const mensaje = await db.executeQuery(
          `
          SELECT 
            m.*,
            u.nombre AS nombre_emisor,
            u.foto_perfil AS foto_emisor
          FROM mensajes m
          INNER JOIN usuarios u ON m.id_emisor = u.id_usuario
          WHERE m.id_mensaje = ?
        `,
          [result.insertId]
        );

        if (mensaje.length === 0) {
          throw new Error('No se pudo recuperar el mensaje guardado');
        }

        const mensajeCompleto = mensaje[0];
        const roomName = `servicio_${id_servicio}`;

        // Emitir a todos en la sala
        io.to(roomName).emit('new_message', mensajeCompleto);

        console.log(
          `💬 Mensaje enviado en ${roomName} por usuario ${id_emisor}`
        );
      } catch (error) {
        console.error('❌ Error al enviar mensaje:', error);
        socket.emit('error', {
          message: 'Error al enviar mensaje',
          details:
            process.env.NODE_ENV === 'development'
              ? error.message
              : undefined,
        });
      }
    });

    // ================== MARCAR MENSAJES COMO LEÍDOS ==================
    socket.on('mark_as_read', async (data) => {
      try {
        const { id_servicio } = (data || {});
        const id_usuario = usuarioActual?.id_usuario;

        if (!id_servicio || !id_usuario) {
          socket.emit('error', {
            message: 'Datos incompletos para marcar como leído',
          });
          return;
        }

        await db.executeQuery(
          `
          UPDATE mensajes 
          SET leido = TRUE 
          WHERE id_servicio = ? AND id_receptor = ? AND leido = FALSE
        `,
          [id_servicio, id_usuario]
        );

        socket.to(`servicio_${id_servicio}`).emit('messages_read', {
          id_servicio,
          id_usuario,
          timestamp: new Date(),
        });

        console.log(
          `👀 Mensajes marcados como leídos por usuario ${id_usuario} en servicio ${id_servicio}`
        );
      } catch (error) {
        console.error('❌ Error al marcar mensajes como leídos:', error);
        socket.emit('error', {
          message: 'Error al marcar mensajes como leídos',
          details:
            process.env.NODE_ENV === 'development'
              ? error.message
              : undefined,
        });
      }
    });

    // ================== TYPING / STOP_TYPING ==================
    socket.on('typing', (data) => {
      const { id_servicio, nombre_usuario } = data || {};
      if (!id_servicio) return;

      const roomName = `servicio_${id_servicio}`;
      socket.to(roomName).emit('user_typing', {
        id_servicio,
        nombre_usuario,
        timestamp: new Date(),
      });
    });

    socket.on('stop_typing', (data) => {
      const { id_servicio } = data || {};
      if (!id_servicio) return;

      const roomName = `servicio_${id_servicio}`;
      socket.to(roomName).emit('user_stop_typing', {
        id_servicio,
        timestamp: new Date(),
      });
    });

    // ================== SALIR DE SALA ==================
    socket.on('leave_room', (id_servicio) => {
      if (!id_servicio) return;

      const roomName = `servicio_${id_servicio}`;
      socket.leave(roomName);
      console.log(`🚪 Usuario ${socket.id} salió de ${roomName}`);
    });

    // ================== DESCONEXIÓN / ERRORES ==================
    socket.on('disconnect', (reason) => {
      console.log(
        '❌ Usuario desconectado del chat:',
        socket.id,
        `Razón: ${reason}`
      );
    });

    socket.on('error', (error) => {
      console.error('❌ Error en socket:', socket.id, error);
    });
  });

  console.log('✅ Socket.IO configurado correctamente para chat de servicios');
};
