import 'dotenv/config';
import {
    PrismaClient,
    UserRole,
    ProjectStatus,
    AssetCategory,
    LicenseType,
    OrderStatus,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';

const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
    const defaultPasswordHash = await bcrypt.hash('Depoma@1234', 10);

    const adminUser = await prisma.user.upsert({
        where: { email: 'ali.rezaei@depoma.local' },
        update: {},
        create: {
            email: 'ali.rezaei@depoma.local',
            passwordHash: defaultPasswordHash,
            fullName: 'علی رضایی',
            role: UserRole.ADMIN,
        },
    });

    const sellerUser = await prisma.user.upsert({
        where: { email: 'maryam.ahmadi@depoma.local' },
        update: {},
        create: {
            email: 'maryam.ahmadi@depoma.local',
            passwordHash: defaultPasswordHash,
            fullName: 'مریم احمدی',
            role: UserRole.SELLER,
        },
    });

    const buyerUser = await prisma.user.upsert({
        where: { email: 'reza.karimi@depoma.local' },
        update: {},
        create: {
            email: 'reza.karimi@depoma.local',
            passwordHash: defaultPasswordHash,
            fullName: 'رضا کریمی',
            role: UserRole.BUYER,
        },
    });

    await prisma.project.upsert({
        where: { id: '11111111-1111-4111-8111-111111111111' },
        update: {},
        create: {
            id: '11111111-1111-4111-8111-111111111111',
            ownerId: sellerUser.id,
            title: 'پروژه نمونه دپوما',
            description: 'پروژه اولیه برای تست ساختار و داده‌ها',
            status: ProjectStatus.ACTIVE,
            sceneConfig: { theme: 'dark', grid: true },
        },
    });

    const asset1 = await prisma.asset.upsert({
        where: { id: '22222222-2222-4222-8222-222222222221' },
        update: {},
        create: {
            id: '22222222-2222-4222-8222-222222222221',
            sellerId: sellerUser.id,
            title: 'مدل سه‌بعدی قفسه صنعتی',
            description: 'مدل آماده برای چیدمان و نمایش',
            category: AssetCategory.MODEL_3D,
            price: '120.00',
            fileUrl: 'https://example.local/assets/rack-3d.glb',
            isPublished: true,
        },
    });

    const order = await prisma.order.upsert({
        where: { id: '33333333-3333-4333-8333-333333333331' },
        update: {},
        create: {
            id: '33333333-3333-4333-8333-333333333331',
            buyerId: buyerUser.id,
            totalAmount: '120.00',
            status: OrderStatus.COMPLETED,
            items: {
                create: [
                    {
                        assetId: asset1.id,
                        unitPrice: '120.00',
                        licenseType: LicenseType.PERSONAL,
                    },
                ],
            },
        },
    });

    await prisma.review.upsert({
        where: {
            assetId_userId: {
                assetId: asset1.id,
                userId: buyerUser.id,
            },
        },
        update: {},
        create: {
            assetId: asset1.id,
            userId: buyerUser.id,
            rating: 5,
            comment: 'کیفیت ساخت و جزئیات بسیار خوب است.',
        },
    });

    console.log('Seed completed successfully:', {
        users: [adminUser.email, sellerUser.email, buyerUser.email],
        orderId: order.id,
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