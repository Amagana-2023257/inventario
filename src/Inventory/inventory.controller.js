// src/Inventory/inventory.controller.js
import mongoose from 'mongoose';
import InventoryItem from './item.model.js';
import { handleErrorResponse } from '../helpers/handleResponse.js';
import { logActivity } from '../movements/movement.controller.js';

/* ============================= Helpers ============================= */
const toNumberOrUndef = (v) => {
  if (v === '' || v === null || typeof v === 'undefined') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

const toDateOrUndef = (v) => {
  if (!v && v !== 0) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

const escapeRx = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sanitizeItem = (it) => {
  if (!it) return null;
  return {
    id: it._id || it.id,
    codigo: it.codigo,
    nombreProducto: it.nombreProducto,
    categoria: it.categoria,
    proveedor: it.proveedor,
    fechaIngreso: it.fechaIngreso,
    ingresos: typeof it.ingresos === 'number' ? it.ingresos : toNumberOrUndef(it.ingresos),
    fechaSalida: it.fechaSalida,
    egresos: typeof it.egresos === 'number' ? it.egresos : toNumberOrUndef(it.egresos),
    vendidoA: it.vendidoA,
    stockActual: typeof it.stockActual === 'number' ? it.stockActual : toNumberOrUndef(it.stockActual),
    estado: it.estado,
    observaciones: it.observaciones,
    createdAt: it.createdAt,
    updatedAt: it.updatedAt,
  };
};

/* ============================= Filtros ============================= */
const buildFilter = (q = {}) => {
  const {
    q: text,
    categoria,
    proveedor,
    estado,
    // rangos numéricos
    ingresosMin,
    ingresosMax,
    egresosMin,
    egresosMax,
    stockMin,
    stockMax,
    // rangos de fechas
    fechaIngresoMin,
    fechaIngresoMax,
    fechaSalidaMin,
    fechaSalidaMax,
    // coincidencias exactas/regex
    codigo,
    nombreProducto,
    vendidoA,
  } = q;

  const filter = {};
  const orClauses = [];

  // búsqueda libre
  if (text && String(text).trim()) {
    const rx = new RegExp(String(text).trim(), 'i');
    orClauses.push(
      { codigo: rx },
      { nombreProducto: rx },
      { categoria: rx },
      { proveedor: rx },
      { vendidoA: rx },
      { observaciones: rx }
    );
  }

  // strings simples
  if (categoria && String(categoria).trim()) filter.categoria = new RegExp(String(categoria).trim(), 'i');
  if (proveedor && String(proveedor).trim()) filter.proveedor = new RegExp(String(proveedor).trim(), 'i');
  if (estado && String(estado).trim()) filter.estado = new RegExp(String(estado).trim(), 'i');

  if (codigo && String(codigo).trim()) filter.codigo = new RegExp(String(codigo).trim(), 'i');
  if (nombreProducto && String(nombreProducto).trim()) filter.nombreProducto = new RegExp(String(nombreProducto).trim(), 'i');
  if (vendidoA && String(vendidoA).trim()) filter.vendidoA = new RegExp(String(vendidoA).trim(), 'i');

  // números
  const _ingMin = toNumberOrUndef(ingresosMin);
  const _ingMax = toNumberOrUndef(ingresosMax);
  if (typeof _ingMin === 'number' || typeof _ingMax === 'number') {
    filter.ingresos = {};
    if (typeof _ingMin === 'number') filter.ingresos.$gte = _ingMin;
    if (typeof _ingMax === 'number') filter.ingresos.$lte = _ingMax;
  }

  const _egrMin = toNumberOrUndef(egresosMin);
  const _egrMax = toNumberOrUndef(egresosMax);
  if (typeof _egrMin === 'number' || typeof _egrMax === 'number') {
    filter.egresos = {};
    if (typeof _egrMin === 'number') filter.egresos.$gte = _egrMin;
    if (typeof _egrMax === 'number') filter.egresos.$lte = _egrMax;
  }

  const _stMin = toNumberOrUndef(stockMin);
  const _stMax = toNumberOrUndef(stockMax);
  if (typeof _stMin === 'number' || typeof _stMax === 'number') {
    filter.stockActual = {};
    if (typeof _stMin === 'number') filter.stockActual.$gte = _stMin;
    if (typeof _stMax === 'number') filter.stockActual.$lte = _stMax;
  }

  // fechas
  const _fiMin = toDateOrUndef(fechaIngresoMin);
  const _fiMax = toDateOrUndef(fechaIngresoMax);
  if (_fiMin || _fiMax) {
    filter.fechaIngreso = {};
    if (_fiMin) filter.fechaIngreso.$gte = _fiMin;
    if (_fiMax) filter.fechaIngreso.$lte = _fiMax;
  }

  const _fsMin = toDateOrUndef(fechaSalidaMin);
  const _fsMax = toDateOrUndef(fechaSalidaMax);
  if (_fsMin || _fsMax) {
    filter.fechaSalida = {};
    if (_fsMin) filter.fechaSalida.$gte = _fsMin;
    if (_fsMax) filter.fechaSalida.$lte = _fsMax;
  }

  if (orClauses.length) {
    filter.$or = (filter.$or || []).concat(orClauses);
  }

  return filter;
};

/* ============================= CRUD ============================= */
export const createItem = async (req, res) => {
  try {
    let {
      codigo,
      nombreProducto,
      categoria,
      proveedor,
      fechaIngreso,
      ingresos,
      fechaSalida,
      egresos,
      vendidoA,
      stockActual,
      estado,
      observaciones,
    } = req.body;

    if (!codigo || !nombreProducto) {
      await logActivity({
        req, action: 'INVENTORY_CREATE_FAIL', entity: 'INVENTORY_ITEM',
        statusCode: 400, success: false, error: 'codigo y nombreProducto son obligatorios', tags: ['inventory']
      });
      return handleErrorResponse(res, 400, 'codigo y nombreProducto son obligatorios');
    }

    // Normalización
    codigo = String(codigo).trim().toUpperCase();
    nombreProducto = String(nombreProducto).trim();
    categoria = typeof categoria === 'string' ? categoria.trim() : categoria;
    proveedor = typeof proveedor === 'string' ? proveedor.trim() : proveedor;
    vendidoA = typeof vendidoA === 'string' ? vendidoA.trim() : vendidoA;
    estado = typeof estado === 'string' && estado.trim() ? estado.trim() : undefined;
    observaciones = typeof observaciones === 'string' ? observaciones.trim() : observaciones;

    const payload = {
      codigo,
      nombreProducto,
      categoria,
      proveedor,
      fechaIngreso: toDateOrUndef(fechaIngreso),
      ingresos: toNumberOrUndef(ingresos),
      fechaSalida: toDateOrUndef(fechaSalida),
      egresos: toNumberOrUndef(egresos),
      vendidoA,
      stockActual: toNumberOrUndef(stockActual),
      ...(estado ? { estado } : {}),
      observaciones,
    };

    const item = await InventoryItem.create(payload);

    await logActivity({
      req, action: 'INVENTORY_CREATE', entity: 'INVENTORY_ITEM', entityId: item._id,
      statusCode: 201, success: true, message: 'Producto creado exitosamente',
      after: sanitizeItem(item?.toJSON?.() || item), tags: ['inventory']
    });

    return res.status(201).json({
      success: true,
      message: 'Producto creado exitosamente',
      item: sanitizeItem(item),
    });
  } catch (err) {
    if (err?.code === 11000 && (err?.keyPattern?.codigo || err?.message?.includes('codigo'))) {
      await logActivity({
        req, action: 'INVENTORY_CREATE_FAIL', entity: 'INVENTORY_ITEM',
        statusCode: 409, success: false, error: 'codigo duplicado', tags: ['inventory']
      });
      return handleErrorResponse(res, 409, `El codigo ya existe (${err?.keyValue?.codigo ?? ''})`);
    }
    console.error('Error al crear producto:', err);
    await logActivity({
      req, action: 'INVENTORY_CREATE_FAIL', entity: 'INVENTORY_ITEM',
      statusCode: 500, success: false, error: err?.message, tags: ['inventory']
    });
    return handleErrorResponse(res, 500, 'Error al crear producto', err?.message);
  }
};

export const getAllItems = async (req, res) => {
  try {
    // evitar cache
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.set('Surrogate-Control', 'no-store');

    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 100);
    const skip = (page - 1) * limit;

    const filter = buildFilter(req.query);
    const sort = req.query.sort ? String(req.query.sort) : '-createdAt';

    const [total, docs] = await Promise.all([
      InventoryItem.countDocuments(filter),
      InventoryItem.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    ]);

    await logActivity({
      req, action: 'INVENTORY_LIST', entity: 'INVENTORY_ITEM',
      statusCode: 200, success: true, message: `Listado OK (${docs.length})`, tags: ['inventory']
    });

    return res.status(200).json({
      success: true,
      message: 'Productos obtenidos exitosamente',
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
      items: docs.map(sanitizeItem),
    });
  } catch (err) {
    console.error('Error al obtener productos:', err);
    await logActivity({
      req, action: 'INVENTORY_LIST_FAIL', entity: 'INVENTORY_ITEM',
      statusCode: 500, success: false, error: err?.message, tags: ['inventory']
    });
    return handleErrorResponse(res, 500, 'Error al obtener productos', err?.message);
  }
};

export const getItemById = async (req, res) => {
  try {
    const item = await InventoryItem.findById(req.params.itemId).lean();
    if (!item) {
      await logActivity({
        req, action: 'INVENTORY_GET_FAIL', entity: 'INVENTORY_ITEM', entityId: req.params.itemId,
        statusCode: 404, success: false, error: 'Producto no encontrado', tags: ['inventory']
      });
      return handleErrorResponse(res, 404, 'Producto no encontrado');
    }

    await logActivity({
      req, action: 'INVENTORY_GET', entity: 'INVENTORY_ITEM', entityId: item._id,
      statusCode: 200, success: true, message: 'Producto encontrado', tags: ['inventory']
    });

    return res.status(200).json({
      success: true,
      message: 'Producto encontrado',
      item: sanitizeItem(item),
    });
  } catch (err) {
    console.error('Error al obtener producto:', err);
    await logActivity({
      req, action: 'INVENTORY_GET_FAIL', entity: 'INVENTORY_ITEM', entityId: req.params.itemId,
      statusCode: 500, success: false, error: err?.message, tags: ['inventory']
    });
    return handleErrorResponse(res, 500, 'Error al obtener producto', err?.message);
  }
};

export const updateItem = async (req, res) => {
  try {
    const { itemId } = req.params;

    // Solo permitir actualizar campos válidos
    const allowed = [
      'codigo',
      'nombreProducto',
      'categoria',
      'proveedor',
      'fechaIngreso',
      'ingresos',
      'fechaSalida',
      'egresos',
      'vendidoA',
      'stockActual',
      'estado',
      'observaciones',
    ];

    const incoming = { ...req.body };
    const update = {};

    for (const k of allowed) {
      if (!(k in incoming)) continue;

      let v = incoming[k];

      if (['codigo'].includes(k) && typeof v === 'string') v = v.trim().toUpperCase();
      if (['nombreProducto','categoria','proveedor','vendidoA','estado','observaciones'].includes(k) && typeof v === 'string') v = v.trim();
      if (['ingresos','egresos','stockActual'].includes(k)) v = toNumberOrUndef(v);
      if (['fechaIngreso','fechaSalida'].includes(k)) v = toDateOrUndef(v);

      if (v === undefined) continue;
      update[k] = v;
    }

    const before = await InventoryItem.findById(itemId).lean();
    if (!before) {
      await logActivity({
        req, action: 'INVENTORY_UPDATE_FAIL', entity: 'INVENTORY_ITEM', entityId: itemId,
        statusCode: 404, success: false, error: 'Producto no encontrado', tags: ['inventory']
      });
      return handleErrorResponse(res, 404, 'Producto no encontrado');
    }

    const item = await InventoryItem.findByIdAndUpdate(itemId, update, { new: true }).lean();

    await logActivity({
      req, action: 'INVENTORY_UPDATE', entity: 'INVENTORY_ITEM', entityId: itemId,
      statusCode: 200, success: true, message: 'Producto actualizado',
      before: sanitizeItem(before), after: sanitizeItem(item), tags: ['inventory']
    });

    return res.status(200).json({
      success: true,
      message: 'Producto actualizado',
      item: sanitizeItem(item),
    });
  } catch (err) {
    if (err?.code === 11000 && err?.keyPattern?.codigo) {
      await logActivity({
        req, action: 'INVENTORY_UPDATE_FAIL', entity: 'INVENTORY_ITEM', entityId: req.params.itemId,
        statusCode: 409, success: false, error: 'codigo duplicado', tags: ['inventory']
      });
      return handleErrorResponse(res, 409, 'El codigo ya existe');
    }
    console.error('Error al actualizar producto:', err);
    await logActivity({
      req, action: 'INVENTORY_UPDATE_FAIL', entity: 'INVENTORY_ITEM', entityId: req.params.itemId,
      statusCode: 500, success: false, error: err?.message, tags: ['inventory']
    });
    return handleErrorResponse(res, 500, 'Error al actualizar producto', err?.message);
  }
};

export const deleteItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const before = await InventoryItem.findById(itemId).lean();
    if (!before) {
      await logActivity({
        req, action: 'INVENTORY_DELETE_FAIL', entity: 'INVENTORY_ITEM', entityId: itemId,
        statusCode: 404, success: false, error: 'Producto no encontrado', tags: ['inventory']
      });
      return handleErrorResponse(res, 404, 'Producto no encontrado');
    }

    const r = await InventoryItem.findByIdAndDelete(itemId);
    if (!r) {
      await logActivity({
        req, action: 'INVENTORY_DELETE_FAIL', entity: 'INVENTORY_ITEM', entityId: itemId,
        statusCode: 404, success: false, error: 'Producto no encontrado', tags: ['inventory']
      });
      return handleErrorResponse(res, 404, 'Producto no encontrado');
    }

    await logActivity({
      req, action: 'INVENTORY_DELETE', entity: 'INVENTORY_ITEM', entityId: itemId,
      statusCode: 200, success: true, message: 'Producto eliminado exitosamente',
      before: sanitizeItem(before), tags: ['inventory']
    });

    return res.status(200).json({
      success: true,
      message: 'Producto eliminado exitosamente',
    });
  } catch (err) {
    console.error('Error al eliminar producto:', err);
    await logActivity({
      req, action: 'INVENTORY_DELETE_FAIL', entity: 'INVENTORY_ITEM', entityId: req.params.itemId,
      statusCode: 500, success: false, error: err?.message, tags: ['inventory']
    });
    return handleErrorResponse(res, 500, 'Error al eliminar producto', err?.message);
  }
};
