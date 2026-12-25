import { ArgumentMetadata, Injectable, NotFoundException, PipeTransform } from '@nestjs/common';

const INT4_MAX = 2_147_483_647;

// Bazadagi id — int4. Undan katta raqamli qator bo'lishi mumkin emas, Prisma esa so'rovda yiqilib,
// 404 o'rniga 500 berardi. Global: har controller'dagi `:id` uchun bitta joyda.
@Injectable()
export class IdRangePipe implements PipeTransform {
  transform(value: unknown, { type, metatype }: ArgumentMetadata) {
    if (type === 'param' && metatype === Number && Number(value) > INT4_MAX) throw new NotFoundException("Ma'lumot topilmadi");
    return value;
  }
}
