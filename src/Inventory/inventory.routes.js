import { Router } from 'express';
import {
  createItem,
  getAllItems,
  getItemById,
  updateItem,
  deleteItem,
} from './inventory.controller.js';

import {
  createItemValidator,
  listItemsValidator,
  getByIdValidator,
  updateItemValidator,
} from '../middlewares/inventory.validators.js';

import { validateJWT } from '../middlewares/validate-jwt.js';
import { requireRolesAny } from '../middlewares/validate-roles.js';

const router = Router();

// Lectura (logueado, cualquier rol)
router.get('/', validateJWT, listItemsValidator, getAllItems);
router.get('/:itemId', validateJWT, getByIdValidator, getItemById);

// CRUD (roles con permiso de inventario)
const INVENTARIO_ROLES = ['ADMIN', 'DIRECTOR', 'INVENTARIO'];

router.post('/', validateJWT, requireRolesAny(...INVENTARIO_ROLES), createItemValidator, createItem);
router.put('/:itemId', validateJWT, requireRolesAny(...INVENTARIO_ROLES), updateItemValidator, updateItem);
router.delete('/:itemId', validateJWT, requireRolesAny(...INVENTARIO_ROLES), getByIdValidator, deleteItem);

export default router;
