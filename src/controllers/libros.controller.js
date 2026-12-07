// src/controllers/libros.controller.js — traduce HTTP ↔ negocio
import fs from 'node:fs/promises';
import * as servicio from '../services/libros.service.js';
import { datosInvalidos } from '../errores.js';

export async function listar(req, res, next) {
  try {
    // Express 5: req.query se recalcula en cada acceso, así que los .toInt() de la ruta no llegan aquí
    const { buscar, disponibles, pagina = 1, porPagina = 10 } = req.query;
    res.json(
      await servicio.listar({
        buscar: buscar?.trim() || undefined,
        soloDisponibles: disponibles === 'true',
        pagina: Number(pagina),
        porPagina: Number(porPagina),
      })
    );
  } catch (error) {
    next(error);
  }
}

export async function obtener(req, res, next) {
  try {
    res.json(await servicio.buscarPorId(req.params.id));
  } catch (error) {
    next(error);
  }
}

export async function crear(req, res, next) {
  try {
    // Solo los campos que el cliente puede decidir: el resto se ignora
    const { titulo, autor, isbn, ejemplares } = req.body;
    res.status(201).json(await servicio.crear({ titulo, autor, isbn, ejemplares }));
  } catch (error) {
    next(error);
  }
}

export async function subirPortada(req, res, next) {
  try {
    if (!req.file) {
      throw datosInvalidos('Adjunta una imagen en el campo "portada"');
    }
    // En la base va la ruta pública, nunca el archivo
    res.json(await servicio.cambiarPortada(req.params.id, `/portadas/${req.file.filename}`));
  } catch (error) {
    // Si el libro no existe (404) o algo falla, el archivo recién subido no debe quedar huérfano
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
    next(error);
  }
}
