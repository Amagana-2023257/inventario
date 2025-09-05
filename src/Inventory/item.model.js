// src/Inventory/item.model.js
import mongoose from 'mongoose';

const ItemSchema = new mongoose.Schema(
  {
    codigo: { type: String, required: true, unique: true, trim: true },
    nombreProducto: { type: String, required: true, trim: true },
    categoria:      { type: String, trim: true, default: '' },
    proveedor:      { type: String, trim: true, default: '' },

    fechaIngreso:   { type: Date, default: null },
    ingresos:       { type: Number, min: 0, default: undefined },

    fechaSalida:    { type: Date, default: null },
    egresos:        { type: Number, min: 0, default: undefined },

    vendidoA:       { type: String, trim: true, default: '' },
    stockActual:    { type: Number, min: 0, default: 0 },

    estado:         { type: String, trim: true, default: 'ACTIVO' }, // Libre: ACTIVO/INACTIVO/AGOTADO/etc.
    observaciones:  { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id;
        delete ret._id;
        return ret;
      },
    },
  }
);

/* ===================== Normalización ===================== */
const normalizeFields = (obj) => {
  if (!obj) return;
  if (obj.codigo != null) obj.codigo = String(obj.codigo).trim().toUpperCase();
  if (obj.nombreProducto != null) obj.nombreProducto = String(obj.nombreProducto).trim();
  if (obj.categoria != null) obj.categoria = String(obj.categoria).trim();
  if (obj.proveedor != null) obj.proveedor = String(obj.proveedor).trim();
  if (obj.vendidoA != null) obj.vendidoA = String(obj.vendidoA).trim();
  if (obj.estado != null) obj.estado = String(obj.estado).trim();
  if (obj.observaciones != null) obj.observaciones = String(obj.observaciones).trim();

  if (obj.ingresos === '' || obj.ingresos === null) delete obj.ingresos;
  if (obj.egresos === '' || obj.egresos === null) delete obj.egresos;
  if (obj.stockActual === '' || obj.stockActual === null) delete obj.stockActual;
};

ItemSchema.pre('save', function (next) { normalizeFields(this); next(); });
ItemSchema.pre('findOneAndUpdate', function (next) { normalizeFields(this._update || {}); next(); });
ItemSchema.pre('updateOne', function (next) { normalizeFields(this.getUpdate() || {}); next(); });

/* ===================== Índices ===================== */
// Unicidad en codigo
ItemSchema.index({ codigo: 1 }, { unique: true });

// Búsqueda de texto (en campos de string)
ItemSchema.index({
  codigo: 'text',
  nombreProducto: 'text',
  categoria: 'text',
  proveedor: 'text',
  vendidoA: 'text',
  observaciones: 'text',
});

/* ===== (Opcional) Auto-fijar índices correctos al arrancar ===== */
ItemSchema.statics.ensureCorrectIndexes = async function ensureCorrectIndexes() {
  try {
    await this.createIndexes();
  } catch (e) {
    console.warn('[InventoryItem.ensureCorrectIndexes] advertencia:', e?.message);
  }
};

const InventoryItem = mongoose.model('InventoryItem', ItemSchema, 'inventoryitems');
export default InventoryItem;
