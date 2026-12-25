import { IsOptional, IsString, Length } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateBrandDto {
  @ApiProperty({
    description: 'Brend nomi',
    example: 'Iphone',
  })
  @IsString({ message: "Nom matn bo'lishi kerak" })
  @Length(2, 50, { message: "Nom 2 dan 50 tagacha belgi bo'lishi kerak" })
  name: string;

  @ApiProperty({
    description: 'Brend logosi (fayl nomi yoki URL)',
    example: 'iphone.png',
    required: false,
  })
  @IsOptional()
  @IsString({ message: "Logo matn bo'lishi kerak" })
  logo?: string;
}
