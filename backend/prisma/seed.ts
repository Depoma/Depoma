import * as dotenv from 'dotenv';
dotenv.config();
import {
  PrismaClient,
  UserRole,
  RecordStatus,
  MovementType,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const defaultPassword = process.env.SEED_ADMIN_PASSWORD || 'Depoma@1234';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  // 1. Seed Users (Admin, Operators, Manager)
  const admin = await prisma.user.upsert({
    where: { email: process.env.SEED_ADMIN_EMAIL || 'admin@depoma.ir' },
    update: {},
    create: {
      fullName: 'مریم احمدی',
      email: process.env.SEED_ADMIN_EMAIL || 'admin@depoma.ir',
      passwordHash,
      role: UserRole.ADMIN,
      status: RecordStatus.ACTIVE,
    },
  });

  const operatorAli = await prisma.user.upsert({
    where: { email: 'operator@depoma.ir' },
    update: {},
    create: {
      fullName: 'علی رضایی',
      email: 'operator@depoma.ir',
      passwordHash,
      role: UserRole.OPERATOR,
      status: RecordStatus.ACTIVE,
    },
  });

  const operatorSara = await prisma.user.upsert({
    where: { email: 's.mohammadi@depoma.ir' },
    update: {},
    create: {
      fullName: 'سارا محمدی',
      email: 's.mohammadi@depoma.ir',
      passwordHash,
      role: UserRole.OPERATOR,
      status: RecordStatus.ACTIVE,
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: 'manager@depoma.ir' },
    update: {},
    create: {
      fullName: 'رضا کریمی',
      email: 'manager@depoma.ir',
      passwordHash,
      role: UserRole.MANAGER,
      status: RecordStatus.ACTIVE,
    },
  });

  await prisma.user.upsert({
    where: { email: 'n.hosseini@depoma.ir' },
    update: {},
    create: {
      fullName: 'نازنین حسینی',
      email: 'n.hosseini@depoma.ir',
      passwordHash,
      role: UserRole.OPERATOR,
      status: RecordStatus.INACTIVE,
    },
  });

  // 2. Seed Warehouses
  const whTehran = await prisma.warehouse.upsert({
    where: { code: 'WH-THR-01' },
    update: {},
    create: {
      name: 'انبار مرکزی تهران',
      code: 'WH-THR-01',
      address: 'تهران، جاده مخصوص کرج، کیلومتر ۱۲، پلاک ۴۸',
      description: 'انبار اصلی توزیع تجهیزات شبکه و پسیو در استان تهران',
      status: RecordStatus.ACTIVE,
    },
  });

  const whKaraj = await prisma.warehouse.upsert({
    where: { code: 'WH-KRJ-02' },
    update: {},
    create: {
      name: 'انبار شعبه کرج',
      code: 'WH-KRJ-02',
      address: 'کرج، شهرک صنعتی سیمین‌دشت، خیابان سوم غربی',
      description: 'انبار پشتیبانی پروژه‌های استان البرز',
      status: RecordStatus.ACTIVE,
    },
  });

  await prisma.warehouse.upsert({
    where: { code: 'WH-SHZ-04' },
    update: {},
    create: {
      name: 'انبار قدیم شیراز',
      code: 'WH-SHZ-04',
      address: 'شیراز، بلوار امیرکبیر، پلاک ۱۸',
      description: 'انبار غیرفعال‌شده — صرفاً سوابق تاریخی قابل مشاهده است',
      status: RecordStatus.INACTIVE,
    },
  });

  // 3. Seed Warehouse Operator Assignments
  await prisma.warehouseOperator.upsert({
    where: {
      warehouseId_userId: {
        warehouseId: whTehran.id,
        userId: operatorAli.id,
      },
    },
    update: {},
    create: {
      warehouseId: whTehran.id,
      userId: operatorAli.id,
      assignedBy: admin.id,
    },
  });

  await prisma.warehouseOperator.upsert({
    where: {
      warehouseId_userId: {
        warehouseId: whKaraj.id,
        userId: operatorAli.id,
      },
    },
    update: {},
    create: {
      warehouseId: whKaraj.id,
      userId: operatorAli.id,
      assignedBy: admin.id,
    },
  });

  await prisma.warehouseOperator.upsert({
    where: {
      warehouseId_userId: {
        warehouseId: whTehran.id,
        userId: operatorSara.id,
      },
    },
    update: {},
    create: {
      warehouseId: whTehran.id,
      userId: operatorSara.id,
      assignedBy: admin.id,
    },
  });

  // 4. Seed Categories
  const catNetwork = await prisma.category.upsert({
    where: { name: 'تجهیزات شبکه' },
    update: {},
    create: {
      name: 'تجهیزات شبکه',
      description: 'مودم‌ها، روترها، سوئیچ‌ها و تجهیزات مخابراتی فعال',
    },
  });

  const catPassive = await prisma.category.upsert({
    where: { name: 'تجهیزات پسیو' },
    update: {},
    create: {
      name: 'تجهیزات پسیو',
      description: 'کابل شبکه، پچ‌پنل، رک و متعلقات فیزیکی زیرساخت',
    },
  });

  await prisma.category.upsert({
    where: { name: 'تجهیزات برق و تغذیه' },
    update: {},
    create: {
      name: 'تجهیزات برق و تغذیه',
      description: 'یوپی‌اس، منابع تغذیه و محافظ‌های ولتاژ شبکه',
    },
  });

  await prisma.category.upsert({
    where: { name: 'لوازم جانبی نصب' },
    update: {},
    create: {
      name: 'لوازم جانبی نصب',
      description: 'داکت، سوکت، بست و ابزارهای نصب و نگهداری',
    },
  });

  // 5. Seed Products
  const prodModem = await prisma.product.upsert({
    where: { sku: 'NET-HW-8245' },
    update: {},
    create: {
      name: 'مودم روتر فیبر نوری هواوی HG8245H',
      sku: 'NET-HW-8245',
      categoryId: catNetwork.id,
      unit: 'عدد',
      minimumStock: 10,
      description: 'مودم ۴ پورت گیگابیت دو آنتن مناسب سرویس‌های FTTH',
      status: RecordStatus.ACTIVE,
    },
  });

  const prodCable = await prisma.product.upsert({
    where: { sku: 'CAB-CAT6-305' },
    update: {},
    create: {
      name: 'کابل شبکه Cat6 لگراند (کلاف ۳۰۵ متری)',
      sku: 'CAB-CAT6-305',
      categoryId: catPassive.id,
      unit: 'حلقه',
      minimumStock: 8,
      description: 'کابل تمام مس UTP با روکش LSZH',
      status: RecordStatus.ACTIVE,
    },
  });

  const prodRouter = await prisma.product.upsert({
    where: { sku: 'NET-MK-4011' },
    update: {},
    create: {
      name: 'روتر میکروتیک RB4011iGS+RM',
      sku: 'NET-MK-4011',
      categoryId: catNetwork.id,
      unit: 'عدد',
      minimumStock: 5,
      description: 'روتر ۱۰ پورت گیگابیت به همراه پورت SFP+',
      status: RecordStatus.ACTIVE,
    },
  });

  const prodSwitch = await prisma.product.upsert({
    where: { sku: 'SW-CS-2960' },
    update: {},
    create: {
      name: 'سوئیچ شبکه سیسکو Catalyst 2960',
      sku: 'SW-CS-2960',
      categoryId: catNetwork.id,
      unit: 'عدد',
      minimumStock: 2,
      description: 'سوئیچ ۲۴ پورت لایه ۲ مدیریتی',
      status: RecordStatus.ACTIVE,
    },
  });

  await prisma.product.upsert({
    where: { sku: 'PAS-NX-PP24' },
    update: {},
    create: {
      name: 'پچ‌پنل ۲۴ پورت Cat6 نگزنس',
      sku: 'PAS-NX-PP24',
      categoryId: catPassive.id,
      unit: 'عدد',
      minimumStock: 4,
      description: 'کالای بایگانی‌شده — مدل جایگزین در انبار ثبت شده است',
      status: RecordStatus.ARCHIVED,
    },
  });

  // 6. Seed Initial Balances & Ledger Movements (idempotent check)
  const existingMovements = await prisma.stockMovement.count();
  if (existingMovements === 0) {
    const initialEntries: Array<{
      productId: string;
      warehouseId: string;
      quantity: number;
      ref: string;
    }> = [
      { productId: prodModem.id, warehouseId: whTehran.id, quantity: 12, ref: 'INIT-THR-001' },
      { productId: prodCable.id, warehouseId: whTehran.id, quantity: 4, ref: 'INIT-THR-002' },
      { productId: prodRouter.id, warehouseId: whTehran.id, quantity: 25, ref: 'INIT-THR-003' },
      { productId: prodSwitch.id, warehouseId: whTehran.id, quantity: 0, ref: '' },
      { productId: prodModem.id, warehouseId: whKaraj.id, quantity: 6, ref: 'INIT-KRJ-001' },
      { productId: prodCable.id, warehouseId: whKaraj.id, quantity: 10, ref: 'INIT-KRJ-002' },
    ];

    for (const entry of initialEntries) {
      await prisma.inventoryBalance.upsert({
        where: {
          productId_warehouseId: {
            productId: entry.productId,
            warehouseId: entry.warehouseId,
          },
        },
        update: {},
        create: {
          productId: entry.productId,
          warehouseId: entry.warehouseId,
          quantity: entry.quantity,
        },
      });

      if (entry.quantity > 0) {
        await prisma.stockMovement.create({
          data: {
            productId: entry.productId,
            warehouseId: entry.warehouseId,
            movementType: MovementType.IN,
            quantity: entry.quantity,
            balanceAfter: entry.quantity,
            referenceNo: entry.ref,
            reason: 'موجودی اولیه',
            description: 'ثبت موجودی اولیه سیستم دپوما',
            createdBy: admin.id,
          },
        });
      }
    }
  }

  console.log('Depoma seed completed successfully:', {
    users: [admin.email, operatorAli.email, operatorSara.email, manager.email],
    warehouses: [whTehran.code, whKaraj.code],
  });
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
