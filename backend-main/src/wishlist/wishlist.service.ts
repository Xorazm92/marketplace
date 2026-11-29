import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PRODUCT_INCLUDE, PUBLIC_WHERE, productRatings, toPublic } from '../catalog/products.service';

// Sevimlilar (yurakcha). Javob katalog kartasi bilan bir xil shaklda: sahifa ProductCard'ni
// qayta ishlatadi. Qo'shish va olib tashlash idempotent — yurakchani ikki marta bosish,
// tarmoq qayta yuborishi xato bermaydi. Sotuvdan olingan mahsulot ko'rsatilmaydi.
@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: number) {
    const items = await this.prisma.wishlistItem.findMany({
      where: { wishlist: { user_id: userId }, product: PUBLIC_WHERE },
      include: { product: { include: PRODUCT_INCLUDE } },
      orderBy: { id: 'desc' },
    });
    const ratings = await productRatings(this.prisma, items.map((item) => item.product_id));
    return {
      items: items.map((item) => toPublic(item.product, ratings.get(item.product_id))),
      product_ids: items.map((item) => item.product_id),
      total_items: items.length,
    };
  }

  async add(userId: number, productId: number) {
    const product = await this.prisma.product.findFirst({ where: { id: productId, ...PUBLIC_WHERE }, select: { id: true } });
    if (!product) throw new NotFoundException('Mahsulot topilmadi yoki sotuvdan olingan');
    const wishlist = await this.prisma.wishlist.upsert({ where: { user_id: userId }, create: { user_id: userId }, update: {}, select: { id: true } });
    await this.prisma.wishlistItem.upsert({
      where: { wishlist_id_product_id: { wishlist_id: wishlist.id, product_id: productId } },
      create: { wishlist_id: wishlist.id, product_id: productId },
      update: {},
    });
    return this.list(userId);
  }

  async remove(userId: number, productId: number) {
    await this.prisma.wishlistItem.deleteMany({ where: { product_id: productId, wishlist: { user_id: userId } } });
    return this.list(userId);
  }

  async clear(userId: number) {
    await this.prisma.wishlistItem.deleteMany({ where: { wishlist: { user_id: userId } } });
    return this.list(userId);
  }

  async has(userId: number, productId: number): Promise<boolean> {
    return (await this.prisma.wishlistItem.count({ where: { product_id: productId, wishlist: { user_id: userId } } })) > 0;
  }

  async count(userId: number): Promise<number> {
    return this.prisma.wishlistItem.count({ where: { wishlist: { user_id: userId }, product: PUBLIC_WHERE } });
  }
}
