import { body, param, query, validationResult } from 'express-validator';
import { handleErrorResponse } from '../helpers/handleResponse.js';

const withValidationErrors = (chains) => [
  ...chains,
  (req, res, next) => {
    const errors = validationResult(req);
    if (errors.isEmpty()) return next();
    const msg = errors.array().map(e => `${e.path}: ${e.msg}`).join(' | ');
    return handleErrorResponse(res, 400, 'Validación fallida', msg);
  },
];

// Sort permitido: campo opcional con prefijo "-" para descendente
const SORT_RX = /^-?(createdAt|updatedAt|nombreProducto|stockActual|ingresos|egresos|codigo)$/;

export const createItemValidator = withValidationErrors([
  body('codigo')
    .exists({ checkFalsy: true }).withMessage('codigo es obligatorio')
    .isString().withMessage('codigo debe ser string')
    .trim()
    .isLength({ max: 64 }).withMessage('codigo demasiado largo'),

  body('nombreProducto')
    .exists({ checkFalsy: true }).withMessage('nombreProducto es obligatorio')
    .isString().withMessage('nombreProducto debe ser string')
    .trim()
    .isLength({ max: 200 }).withMessage('nombreProducto demasiado largo'),

  body('categoria').optional().isString().trim().isLength({ max: 120 }),
  body('proveedor').optional().isString().trim().isLength({ max: 120 }),
  body('vendidoA').optional().isString().trim().isLength({ max: 200 }),
  body('estado').optional().isString().trim().isLength({ max: 50 }),
  body('observaciones').optional().isString().trim().isLength({ max: 1000 }),

  body('ingresos').optional().isFloat({ min: 0 }).toFloat(),
  body('egresos').optional().isFloat({ min: 0 }).toFloat(),
  body('stockActual').optional().isFloat({ min: 0 }).toFloat(),

  body('fechaIngreso').optional().isISO8601().toDate(),
  body('fechaSalida').optional().isISO8601().toDate(),
]);

export const listItemsValidator = withValidationErrors([
  // Búsqueda libre y filtros básicos
  query('q').optional().isString().trim().isLength({ max: 200 }),
  query('categoria').optional().isString().trim().isLength({ max: 120 }),
  query('proveedor').optional().isString().trim().isLength({ max: 120 }),
  query('estado').optional().isString().trim().isLength({ max: 50 }),
  query('codigo').optional().isString().trim().isLength({ max: 64 }),
  query('nombreProducto').optional().isString().trim().isLength({ max: 200 }),
  query('vendidoA').optional().isString().trim().isLength({ max: 200 }),

  // Rangos numéricos
  query('ingresosMin').optional().isFloat({ min: 0 }).toFloat(),
  query('ingresosMax').optional().isFloat({ min: 0 }).toFloat(),
  query('egresosMin').optional().isFloat({ min: 0 }).toFloat(),
  query('egresosMax').optional().isFloat({ min: 0 }).toFloat(),
  query('stockMin').optional().isFloat({ min: 0 }).toFloat(),
  query('stockMax').optional().isFloat({ min: 0 }).toFloat(),

  // Rangos de fechas
  query('fechaIngresoMin').optional().isISO8601().toDate(),
  query('fechaIngresoMax').optional().isISO8601().toDate(),
  query('fechaSalidaMin').optional().isISO8601().toDate(),
  query('fechaSalidaMax').optional().isISO8601().toDate(),

  // Paginación y orden
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('sort')
    .optional()
    .isString()
    .custom((v) => SORT_RX.test(v))
    .withMessage('sort inválido'),
]);

export const getByIdValidator = withValidationErrors([
  param('itemId')
    .exists({ checkFalsy: true }).withMessage('itemId es obligatorio')
    .isMongoId().withMessage('itemId debe ser un ObjectId válido'),
]);

export const updateItemValidator = withValidationErrors([
  param('itemId')
    .exists({ checkFalsy: true }).withMessage('itemId es obligatorio')
    .isMongoId().withMessage('itemId debe ser un ObjectId válido'),

  // Todos opcionales, pero al menos uno debe venir
  body('codigo').optional().isString().trim().isLength({ max: 64 }),
  body('nombreProducto').optional().isString().trim().isLength({ max: 200 }),
  body('categoria').optional().isString().trim().isLength({ max: 120 }),
  body('proveedor').optional().isString().trim().isLength({ max: 120 }),
  body('vendidoA').optional().isString().trim().isLength({ max: 200 }),
  body('estado').optional().isString().trim().isLength({ max: 50 }),
  body('observaciones').optional().isString().trim().isLength({ max: 1000 }),

  body('ingresos').optional().isFloat({ min: 0 }).toFloat(),
  body('egresos').optional().isFloat({ min: 0 }).toFloat(),
  body('stockActual').optional().isFloat({ min: 0 }).toFloat(),

  body('fechaIngreso').optional().isISO8601().toDate(),
  body('fechaSalida').optional().isISO8601().toDate(),

  // Al menos un campo permitido presente
  (req, _res, next) => {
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
    const hasAny = Object.keys(req.body || {}).some(k => allowed.includes(k));
    if (!hasAny) {
      return handleErrorResponse(_res, 400, 'Nada que actualizar', 'Debe enviar al menos un campo válido');
    }
    return next();
  },
]);
