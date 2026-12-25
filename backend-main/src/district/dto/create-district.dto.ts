import { IsString, IsInt, Min, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateDistrictDto {
  @ApiProperty({
    description: 'Tuman nomi',
    example: 'Yunusobod',
  })
  @IsString({ message: "Nom matn bo'lishi kerak" })
  @Length(2, 50, { message: "Nom 2 dan 50 tagacha belgi bo'lishi kerak" })
  name: string;

  @ApiProperty({
    description: 'Tegishli viloyat ID raqami',
    example: 1,
  })
  @IsInt({ message: 'Viloyat tanlanmagan' })
  @Min(1, { message: 'Viloyat tanlanmagan' })
  region_id: number;
}
