// src/controllers/prestamos.controller.js
import * as servicio from '../services/prestamos.service.js';

export async function prestar(req, res, next) {
  try {
    // El socio sale del token: si el cuerpo trae socioId, se ignora
    res.status(201).json(await servicio.prestar(req.usuario.id, req.body.libroId));
  } catch (error) {
    next(error);
  }
}

export async function devolver(req, res, next) {
  try {
    res.json(await servicio.devolver(req.params.id));
  } catch (error) {
    next(error);
  }
}

export async function misPrestamos(req, res, next) {
  try {
    res.json(await servicio.prestamosDe(req.usuario.id));
  } catch (error) {
    next(error);
  }
}

export async function historialSocio(req, res, next) {
  try {
    res.json(await servicio.historialSocio(req.params.id, req.query.estado, req.usuario));
  } catch (error) {
    next(error);
  }
}
