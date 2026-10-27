import prisma from '../config/db';
import { AppError } from '../middleware/error.middleware';
import { MoneyUtil } from '../utils/money';

export class ItemService {
  /**
   * Generate next internal code for a shop, e.g. ITM-0001
   */
  static async generateInternalCode(shopId: string): Promise<string> {
    const count = await prisma.item.count({
      where: { shop_id: shopId },
    });
    const nextSeq = count + 1;
    let code = `ITM-${String(nextSeq).padStart(4, '0')}`;

    // Ensure uniqueness in case of race condition or deletions
    let exists = await prisma.item.findFirst({
      where: { shop_id: shopId, internal_code: code },
    });
    let attempt = nextSeq + 1;
    while (exists) {
      code = `ITM-${String(attempt).padStart(4, '0')}`;
      exists = await prisma.item.findFirst({
        where: { shop_id: shopId, internal_code: code },
      });
      attempt++;
    }
    return code;
  }

  /**
   * List items for a shop with search, pagination, and low-stock filter
   */
  static async listItems(
    shopId: string,
    options: {
      search?: string;
      page?: number;
      limit?: number;
      onlyActive?: boolean;
      lowStockOnly?: boolean;
    }
  ) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 50));
    const skip = (page - 1) * limit;

    const where: any = {
      shop_id: shopId,
    };

    if (options.onlyActive !== false) {
      where.is_active = true;
    }

    if (options.search) {
      const q = options.search.trim();
      where.OR = [
        { name: { contains: q } },
        { barcode: { contains: q } },
        { internal_code: { contains: q } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.item.count({ where }),
      prisma.item.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ is_active: 'desc' }, { name: 'asc' }],
      }),
    ]);

    // Format Decimal fields to numbers/strings
    let formattedItems = items.map((item) => ({
      ...item,
      purchase_rate: MoneyUtil.toNumber(item.purchase_rate),
      selling_rate: MoneyUtil.toNumber(item.selling_rate),
      stock_qty: MoneyUtil.toNumber(item.stock_qty),
      reorder_level: MoneyUtil.toNumber(item.reorder_level),
      is_low_stock: MoneyUtil.toNumber(item.stock_qty) <= MoneyUtil.toNumber(item.reorder_level),
    }));

    if (options.lowStockOnly) {
      formattedItems = formattedItems.filter((i) => i.is_low_stock);
    }

    return {
      items: formattedItems,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Find item by barcode in shop
   */
  static async findByBarcode(shopId: string, barcode: string) {
    const cleanBarcode = barcode.trim();
    const item = await prisma.item.findFirst({
      where: {
        shop_id: shopId,
        barcode: cleanBarcode,
      },
    });

    if (!item) return null;

    return {
      ...item,
      purchase_rate: MoneyUtil.toNumber(item.purchase_rate),
      selling_rate: MoneyUtil.toNumber(item.selling_rate),
      stock_qty: MoneyUtil.toNumber(item.stock_qty),
      reorder_level: MoneyUtil.toNumber(item.reorder_level),
      is_low_stock: MoneyUtil.toNumber(item.stock_qty) <= MoneyUtil.toNumber(item.reorder_level),
    };
  }

  /**
   * Find item by ID or internal code in shop
   */
  static async getItemById(shopId: string, id: string) {
    const item = await prisma.item.findFirst({
      where: {
        shop_id: shopId,
        OR: [{ id }, { internal_code: id }],
      },
    });

    if (!item) {
      throw new AppError('Item not found', 404, 'ITEM_NOT_FOUND');
    }

    return {
      ...item,
      purchase_rate: MoneyUtil.toNumber(item.purchase_rate),
      selling_rate: MoneyUtil.toNumber(item.selling_rate),
      stock_qty: MoneyUtil.toNumber(item.stock_qty),
      reorder_level: MoneyUtil.toNumber(item.reorder_level),
      is_low_stock: MoneyUtil.toNumber(item.stock_qty) <= MoneyUtil.toNumber(item.reorder_level),
    };
  }

  /**
   * Create a new item (with or without barcode)
   */
  static async createItem(
    shopId: string,
    data: {
      name: string;
      barcode?: string | null;
      unit?: string;
      purchaseRate: number;
      sellingRate: number;
      stockQty?: number;
      reorderLevel?: number;
    }
  ) {
    const cleanBarcode = data.barcode?.trim() || null;

    if (cleanBarcode) {
      const existing = await prisma.item.findFirst({
        where: { shop_id: shopId, barcode: cleanBarcode },
      });
      if (existing) {
        throw new AppError(`An item with barcode "${cleanBarcode}" already exists: ${existing.name}`, 409, 'DUPLICATE_BARCODE');
      }
    }

    const internalCode = await this.generateInternalCode(shopId);

    const item = await prisma.item.create({
      data: {
        shop_id: shopId,
        barcode: cleanBarcode,
        internal_code: internalCode,
        name: data.name.trim(),
        unit: data.unit || 'PCS',
        purchase_rate: MoneyUtil.toFixed(data.purchaseRate),
        selling_rate: MoneyUtil.toFixed(data.sellingRate),
        stock_qty: MoneyUtil.toFixed(data.stockQty || 0),
        reorder_level: MoneyUtil.toFixed(data.reorderLevel !== undefined ? data.reorderLevel : 5),
        is_active: true,
      },
    });

    return {
      ...item,
      purchase_rate: MoneyUtil.toNumber(item.purchase_rate),
      selling_rate: MoneyUtil.toNumber(item.selling_rate),
      stock_qty: MoneyUtil.toNumber(item.stock_qty),
      reorder_level: MoneyUtil.toNumber(item.reorder_level),
    };
  }

  /**
   * Update an existing item
   */
  static async updateItem(
    shopId: string,
    itemId: string,
    data: {
      name?: string;
      barcode?: string | null;
      unit?: string;
      purchaseRate?: number;
      sellingRate?: number;
      reorderLevel?: number;
      isActive?: boolean;
    }
  ) {
    const existing = await prisma.item.findFirst({
      where: { id: itemId, shop_id: shopId },
    });

    if (!existing) {
      throw new AppError('Item not found', 404, 'ITEM_NOT_FOUND');
    }

    if (data.barcode && data.barcode !== existing.barcode) {
      const barcodeExists = await prisma.item.findFirst({
        where: {
          shop_id: shopId,
          barcode: data.barcode,
          id: { not: itemId },
        },
      });
      if (barcodeExists) {
        throw new AppError(`Barcode "${data.barcode}" is already used by ${barcodeExists.name}`, 409, 'DUPLICATE_BARCODE');
      }
    }

    const updatePayload: any = {};
    if (data.name !== undefined) updatePayload.name = data.name.trim();
    if (data.barcode !== undefined) updatePayload.barcode = data.barcode ? data.barcode.trim() : null;
    if (data.unit !== undefined) updatePayload.unit = data.unit;
    if (data.purchaseRate !== undefined) updatePayload.purchase_rate = MoneyUtil.toFixed(data.purchaseRate);
    if (data.sellingRate !== undefined) updatePayload.selling_rate = MoneyUtil.toFixed(data.sellingRate);
    if (data.reorderLevel !== undefined) updatePayload.reorder_level = MoneyUtil.toFixed(data.reorderLevel);
    if (data.isActive !== undefined) updatePayload.is_active = data.isActive;

    const updated = await prisma.item.update({
      where: { id: itemId },
      data: updatePayload,
    });

    return {
      ...updated,
      purchase_rate: MoneyUtil.toNumber(updated.purchase_rate),
      selling_rate: MoneyUtil.toNumber(updated.selling_rate),
      stock_qty: MoneyUtil.toNumber(updated.stock_qty),
      reorder_level: MoneyUtil.toNumber(updated.reorder_level),
    };
  }

  /**
   * Toggle item active/inactive status (deactivate item)
   */
  static async toggleActive(shopId: string, itemId: string) {
    const existing = await prisma.item.findFirst({
      where: { id: itemId, shop_id: shopId },
    });

    if (!existing) {
      throw new AppError('Item not found', 404, 'ITEM_NOT_FOUND');
    }

    const updated = await prisma.item.update({
      where: { id: itemId },
      data: { is_active: !existing.is_active },
    });

    return {
      ...updated,
      purchase_rate: MoneyUtil.toNumber(updated.purchase_rate),
      selling_rate: MoneyUtil.toNumber(updated.selling_rate),
      stock_qty: MoneyUtil.toNumber(updated.stock_qty),
      reorder_level: MoneyUtil.toNumber(updated.reorder_level),
    };
  }
}
