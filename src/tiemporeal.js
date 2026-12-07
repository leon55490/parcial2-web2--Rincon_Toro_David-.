// src/tiemporeal.js — Socket.IO con el mismo JWT de la API y salas por socio (Parte 2 · T1)
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';

let io = null;

export function iniciarTiempoReal(servidorHttp) {
  io = new Server(servidorHttp);

  // Portero del handshake: sin token o con uno inválido, la conexión se rechaza aquí
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Token requerido'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.usuario = { id: payload.sub, rol: payload.rol };
      next();
    } catch {
      next(new Error('Token inválido o vencido'));
    }
  });

  io.on('connection', (socket) => {
    // Las salas salen SIEMPRE del token, nunca de un dato que mande el cliente
    const { id, rol } = socket.usuario;
    socket.join(`socio:${id}`); // todos: su sala personal
    if (rol === 'BIBLIOTECARIO') socket.join('bibliotecarios'); // además, la de bibliotecarios

    console.log(`🔌 Socket conectado: socio ${id} (${rol})`);
    socket.on('disconnect', () => console.log(`🔌 Socket desconectado: socio ${id}`));
  });

  return io;
}

// Solo a la sala personal de un socio (socio:<id>)
export function notificarSocio(socioId, evento, datos) {
  io?.to(`socio:${socioId}`).emit(evento, datos);
}

// Solo a la sala de los bibliotecarios
export function notificarBibliotecarios(evento, datos) {
  io?.to('bibliotecarios').emit(evento, datos);
}
