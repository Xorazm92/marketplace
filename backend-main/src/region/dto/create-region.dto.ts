import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateRegionDto {
  @ApiProperty({
    description: 'Viloyat nomi',
    example: 'Toshkent',
  })
  @IsString({ message: "Nom matn bo'lishi kerak" })
  @Length(2, 50, { message: "Nom 2 dan 50 tagacha belgi bo'lishi kerak" })
  name: string;
}
