import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PRODUCT_INCLUDE, PUBLIC_WHERE } from '../catalog/products.service';
import { PrismaService } from '../prisma/prisma.service';
import { AddToCartDto, MAX_QUANTITY, UpdateCartItemDto, RemoveFromCartDto } from './dto/cart.dto';

const CART_INCLUDE = {
  items: {
    // Tartibsiz so'rovda satrlar joyi har o'zgarishdan keyin almashishi mumkin.
    orderBy: { id: 'asc' },
    include: {
      product: {
        include: {
          product_image: PRODUCT_INCLUDE.product_image,
          currency: true,
          inventory: { select: { stock_quantity: true } },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

type CartRow = Prisma.CartGetPayload<{ include: typeof CART_INCLUDE }>;
type Limits = Pick<CartRow['items'][number]['product'], 'is_active' | 'is_deleted' | 'is_checked' | 'min_order_quantity' | 'max_order_quantity' | 'availability_status' | 'inventory'>;

// Shu miqdor bilan buyurtma o'tmasligining sababi (o'tsa — null). Shartlar OrderService.createOrder
// bilan bir xil. Bu faqat oldindan ogohlantirish: zaxira band qilinmaydi, yakuniy tekshiruv buyurtmada.
function quantityProblem(product: Limits, quantity: number): string | null {
  if (!product.is_active || product.is_deleted || product.is_checked !== 'APPROVED') return 'Sotuvdan olingan';
  const stock = product.inventory ? product.inventory.stock_quantity : product.availability_status === 'out_of_stock' ? 0 : Infinity;
  if (stock <= 0) return 'Tugagan';
  const max = Math.min(product.max_order_quantity ?? MAX_QUANTITY, MAX_QUANTITY);
  if (quantity > max) return `Bitta buyurtmada ko'pi bilan ${max} ta olinadi`;
  if (quantity > stock) return 'Omborda buncha qolmagan';
  if (quantity < product.min_order_quantity) return `Kamida ${product.min_order_quantity} ta olinadi`;
  return null;
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateCart(userId: number) {
    const find = { where: { user_id: userId }, include: CART_INCLUDE };
    let cart = await this.prisma.cart.findUnique(find);

    if (!cart) {
      // Sarlavha va savat sahifasi savatni bir vaqtda so'raydi: `create` bo'lsa, yangi xaridorda
      // ikkinchi so'rov "allaqachon mavjud" (409) xatosi bilan tugardi. Prisma `upsert` ham bundan saqlamaydi.
      await this.prisma.cart.createMany({ data: [{ user_id: userId }], skipDuplicates: true });
      cart = await this.prisma.cart.findUniqueOrThrow(find);
    }

    return this.calculateCartTotals(cart);
  }

  async addToCart(userId: number, addToCartDto: AddToCartDto) {
    const { product_id, quantity } = addToCartDto;

    // Check if product exists
    // Katalogda ko'rinmaydigan mahsulot savatga ham tushmasin.
    const product = await this.prisma.product.findFirst({
      where: { ...PUBLIC_WHERE, id: product_id },
      include: { inventory: { select: { stock_quantity: true } } },
    });

    if (!product) {
      throw new NotFoundException('Mahsulot topilmadi yoki sotuvdan olingan');
    }

    // Get or create cart
    const cart = await this.getOrCreateCart(userId);

    // Check if item already exists in cart
    const existingItem = await this.prisma.cartItem.findFirst({
      where: {
        cart_id: cart.id,
        product_id,
      },
    });

    const problem = quantityProblem(product, (existingItem?.quantity ?? 0) + quantity);
    if (problem) {
      throw new BadRequestException(existingItem ? `${problem}. Savatingizda ${existingItem.quantity} ta bor` : problem);
    }

    if (existingItem) {
      // Update quantity and total price
      const newQuantity = existingItem.quantity + quantity;
      const newTotalPrice = Number(existingItem.unit_price) * newQuantity;

      await this.prisma.cartItem.update({
        where: { id: existingItem.id },
        data: {
          quantity: newQuantity,
          total_price: newTotalPrice
        },
      });
    } else {
      // Get product price
      const product = await this.prisma.product.findUnique({
        where: { id: product_id },
        select: { price: true }
      });

      const unitPrice = product?.price || 0;
      const totalPrice = Number(unitPrice) * quantity;

      // Create new cart item
      await this.prisma.cartItem.create({
        data: {
          cart_id: cart.id,
          product_id,
          quantity,
          unit_price: unitPrice,
          total_price: totalPrice,
        },
      });
    }

    return this.getOrCreateCart(userId);
  }

  async updateCartItem(userId: number, updateCartItemDto: UpdateCartItemDto) {
    const { cart_item_id, quantity } = updateCartItemDto;

    const cartItem = await this.prisma.cartItem.findUnique({
      where: { id: cart_item_id },
      include: { cart: true, product: { include: { inventory: { select: { stock_quantity: true } } } } },
    });

    if (!cartItem) {
      throw new NotFoundException("Savatda bunday mahsulot yo'q");
    }

    if (cartItem.cart.user_id !== userId) {
      throw new BadRequestException("Savatda bunday mahsulot yo'q");
    }

    // Kamaytirish har doim mumkin: zaxira kamaygan bo'lsa xaridor savatni aynan shu yo'l bilan to'g'rilaydi.
    // Minimaldan past songa ko'paytirish ham — u minimalga yetish yo'lidagi qadam.
    if (quantity > cartItem.quantity && quantity >= cartItem.product.min_order_quantity) {
      const problem = quantityProblem(cartItem.product, quantity);
      if (problem) throw new BadRequestException(problem);
    }

    await this.prisma.cartItem.update({
      where: { id: cart_item_id },
      data: { quantity },
    });

    return this.getOrCreateCart(userId);
  }

  async removeFromCart(userId: number, removeFromCartDto: RemoveFromCartDto) {
    const { cart_item_id } = removeFromCartDto;

    const cartItem = await this.prisma.cartItem.findUnique({
      where: { id: cart_item_id },
      include: { cart: true },
    });

    if (!cartItem) {
      throw new NotFoundException("Savatda bunday mahsulot yo'q");
    }

    if (cartItem.cart.user_id !== userId) {
      throw new BadRequestException("Savatda bunday mahsulot yo'q");
    }

    await this.prisma.cartItem.delete({
      where: { id: cart_item_id },
    });

    return this.getOrCreateCart(userId);
  }

  async clearCart(userId: number) {
    const cart = await this.prisma.cart.findUnique({
      where: { user_id: userId },
    });

    if (!cart) {
      throw new NotFoundException("Savat bo'sh");
    }

    await this.prisma.cartItem.deleteMany({
      where: { cart_id: cart.id },
    });

    return this.getOrCreateCart(userId);
  }

  private calculateCartTotals(cart: CartRow) {
    const total_items = cart.items.reduce((sum, item) => sum + item.quantity, 0);
    const total_amount = cart.items.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);

    return {
      ...cart,
      // Zaxira soni xaridorga berilmaydi (katalogda ham yo'q) — faqat undan chiqqan xulosa.
      items: cart.items.map(({ product: { inventory, ...product }, ...item }) => ({
        ...item,
        product,
        problem: quantityProblem({ ...product, inventory }, item.quantity),
      })),
      total_items,
      total_amount,
    };
  }

  async getUserCart(userId: number) {
    const cart = await this.prisma.cart.findUnique({
      where: { user_id: userId },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!cart) {
      // Create new cart if doesn't exist
      return await this.prisma.cart.create({
        data: { user_id: userId },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });
    }

    const totalAmount = cart.items.reduce((total, item) =>
      total + (Number(item.product.price) * item.quantity), 0
    );

    const totalItems = cart.items.reduce((total, item) => total + item.quantity, 0);

    return {
      ...cart,
      totalAmount,
      totalItems,
    };
  }

  async getCartCount(userId: number): Promise<number> {
    const cart = await this.prisma.cart.findUnique({
      where: { user_id: userId },
      include: {
        items: true,
      },
    });

    const count = cart?.items.reduce((total, item) => total + item.quantity, 0) || 0;
    return count;
  }
}