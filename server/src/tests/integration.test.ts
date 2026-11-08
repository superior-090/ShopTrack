import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import prisma from '../config/db';
import { AuthService } from '../services/auth.service';
import { ItemService } from '../services/item.service';
import { StockService } from '../services/stock.service';
import { SaleService } from '../services/sale.service';
import { CustomerService } from '../services/customer.service';
import { TokenUtil } from '../utils/token';

describe('ShopTrack Database & Core Workflows Integration Test', { timeout: 20000 }, () => {
  let shopId: string;
  let userId: string;
  let itemId: string;
  let customerId: string;
  const testSuffix = Date.now().toString().slice(-6);

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    // Cleanup created test shop and all related records (cascaded)
    if (shopId) {
      try {
        await prisma.saleItem.deleteMany({ where: { sale: { shop_id: shopId } } });
        await prisma.sale.deleteMany({ where: { shop_id: shopId } });
        await prisma.payment.deleteMany({ where: { shop_id: shopId } });
        await prisma.stockAdjustment.deleteMany({ where: { shop_id: shopId } });
        await prisma.stockPurchase.deleteMany({ where: { shop_id: shopId } });
        await prisma.item.deleteMany({ where: { shop_id: shopId } });
        await prisma.customer.deleteMany({ where: { shop_id: shopId } });
        await prisma.user.deleteMany({ where: { shop_id: shopId } });
        await prisma.shop.deleteMany({ where: { id: shopId } });
      } catch (err) {
        console.error('Test cleanup warning:', err);
      }
    }
    await prisma.$disconnect();
  });

  // 1 & 2. Database Connection
  it('1 & 2. verifies database connection via Prisma', async () => {
    const result = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 as ok`;
    expect(result).toBeDefined();
    expect(Number(result[0].ok)).toBe(1);
  });

  // 3. Prisma Read and Write records
  it('3. verifies Prisma can read and write records', async () => {
    const tempShop = await prisma.shop.create({
      data: {
        name: `Temp Shop ${testSuffix}`,
        phone: '9999999999',
      },
    });
    expect(tempShop.id).toBeDefined();

    const readShop = await prisma.shop.findUnique({
      where: { id: tempShop.id },
    });
    expect(readShop?.name).toBe(`Temp Shop ${testSuffix}`);

    await prisma.shop.delete({ where: { id: tempShop.id } });
  });

  // 4. Shop Registration
  it('4. verifies shop and owner registration flow', async () => {
    const regResult = await AuthService.register({
      shopName: `Kirana Store ${testSuffix}`,
      phone: '9876543210',
      address: 'Shop No. 4, Main Bazaar',
      ownerName: `Ramesh Kumar ${testSuffix}`,
      email: `ramesh_${testSuffix}@example.com`,
      password: 'SecurePassword123!',
    });

    expect(regResult.shop.id).toBeDefined();
    expect(regResult.user.id).toBeDefined();
    expect(regResult.accessToken).toBeDefined();
    expect(regResult.refreshToken).toBeDefined();

    shopId = regResult.shop.id;
    userId = regResult.user.id;
  });

  // 5. User Login & Token Authentication
  it('5. verifies user login and refresh-token authentication', async () => {
    const loginResult = await AuthService.login(
      `ramesh_${testSuffix}@example.com`,
      'SecurePassword123!'
    );

    expect(loginResult.user.id).toBe(userId);
    expect(loginResult.accessToken).toBeDefined();
    expect(loginResult.refreshToken).toBeDefined();

    // Verify token validity
    const decoded = TokenUtil.verifyRefreshToken(loginResult.refreshToken);
    expect(decoded.userId).toBe(userId);
    expect(decoded.shopId).toBe(shopId);
  });

  // 6. Item Creation & Inventory
  it('6. verifies item creation and inventory defaults', async () => {
    const item = await ItemService.createItem(shopId, {
      name: `Basmati Rice 1kg ${testSuffix}`,
      barcode: `BR-${testSuffix}`,
      unit: 'KG',
      purchaseRate: 80.0,
      sellingRate: 100.0,
      stockQty: 10,
      reorderLevel: 5,
    });

    expect(item.id).toBeDefined();
    expect(item.name).toBe(`Basmati Rice 1kg ${testSuffix}`);
    expect(item.stock_qty).toBe(10);
    expect(item.purchase_rate).toBe(80.0);
    expect(item.selling_rate).toBe(100.0);

    itemId = item.id;
  });

  // 7. Inward Stock Purchases (Weighted Average Cost)
  it('7. verifies inward stock purchases and weighted average cost calculation', async () => {
    // Current: 10 units @ 80 = 800
    // Inward: 10 units @ 100 = 1000
    // Total: 20 units, Total value = 1800, New average = 90.00
    const stockResult = await StockService.addStock(shopId, {
      itemId,
      qty: 10,
      purchaseRate: 100.0,
      supplierName: 'Agro Foods Ltd',
      notes: 'New harvest batch',
    });

    expect(stockResult.purchase.id).toBeDefined();
    expect(Number(stockResult.item.stock_qty)).toBe(20.0);
    expect(Number(stockResult.item.purchase_rate)).toBe(90.0);
  });

  // 8. Billing & Sales Transactions
  it('8. verifies billing and sales transactions with stock deduction', async () => {
    const saleResult = await SaleService.createSale(shopId, userId, {
      paymentType: 'CASH',
      items: [
        {
          itemId,
          qty: 4,
          sellingRate: 110.0,
        },
      ],
    });

    expect(saleResult.id).toBeDefined();
    expect(saleResult.invoiceNo).toBeDefined();
    expect(saleResult.totalAmount).toBe(440.0);
    expect(saleResult.amountPaid).toBe(440.0);

    // Verify stock was reduced from 20 to 16
    const updatedItem = await ItemService.getItemById(shopId, itemId);
    expect(updatedItem.stock_qty).toBe(16.0);
  });

  // 9. Khata Credit & Payment Records
  it('9. verifies Khata credit sales, payments and customer ledger balance', async () => {
    // 9a. Create customer
    const customer = await CustomerService.createCustomer(shopId, {
      name: `Suresh Sharma ${testSuffix}`,
      whatsappNumber: '+919876543210',
    });
    expect(customer.id).toBeDefined();
    customerId = customer.id;

    // 9b. Make credit sale: 2 units @ 110 = 220, Amount paid = 0
    const creditSale = await SaleService.createSale(shopId, userId, {
      customerId,
      paymentType: 'CREDIT',
      items: [
        {
          itemId,
          qty: 2,
          sellingRate: 110.0,
        },
      ],
    });
    expect(creditSale.totalAmount).toBe(220.0);
    expect(creditSale.amountPaid).toBe(0);

    // Check customer ledger shows 220 pending
    let ledgerInfo = await CustomerService.getCustomerLedger(shopId, customerId);
    expect(ledgerInfo.currentBalance).toBe(220.0);

    // 9c. Record partial payment of 120
    const paymentResult = await CustomerService.recordPayment(shopId, customerId, {
      amount: 120.0,
      method: 'UPI',
      note: 'GPay payment',
    });
    expect(paymentResult.payment.id).toBeDefined();
    expect(paymentResult.newBalance).toBe(100.0);

    // Check customer ledger shows remaining 100 pending
    ledgerInfo = await CustomerService.getCustomerLedger(shopId, customerId);
    expect(ledgerInfo.currentBalance).toBe(100.0);
  });

  // 10. Concurrent Stock Deductions (Guarded Atomic Update)
  it('10. verifies concurrent stock deductions prevent negative stock', async () => {
    // Remaining stock is 14 (started with 20 - 4 cash sale - 2 credit sale = 14)
    // Create an item with exact stock = 3 units
    const lowStockItem = await ItemService.createItem(shopId, {
      name: `Limited Stock Oil ${testSuffix}`,
      barcode: `OIL-${testSuffix}`,
      unit: 'BOTTLE',
      purchaseRate: 150.0,
      sellingRate: 180.0,
      stockQty: 3,
    });

    // Launch two concurrent sales, each trying to buy 2 units (Total requested: 4, Available: 3)
    const order1 = SaleService.createSale(shopId, userId, {
      paymentType: 'CASH',
      items: [{ itemId: lowStockItem.id, qty: 2 }],
    });

    const order2 = SaleService.createSale(shopId, userId, {
      paymentType: 'CASH',
      items: [{ itemId: lowStockItem.id, qty: 2 }],
    });

    const results = await Promise.allSettled([order1, order2]);

    const succeeded = results.filter((r) => r.status === 'fulfilled');
    const failed = results.filter((r) => r.status === 'rejected');

    // Exactly one should succeed, and one should fail due to insufficient/concurrent stock guard
    expect(succeeded.length).toBe(1);
    expect(failed.length).toBe(1);

    // Verify stock is strictly >= 0 (1 unit remaining, never negative)
    const finalItem = await ItemService.getItemById(shopId, lowStockItem.id);
    expect(finalItem.stock_qty).toBe(1.0);
    expect(finalItem.stock_qty).toBeGreaterThanOrEqual(0);
  });
});
