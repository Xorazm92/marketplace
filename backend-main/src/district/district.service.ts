import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateDistrictDto } from './dto/create-district.dto';
import { UpdateDistrictDto } from './dto/update-district.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DistrictService {
  constructor(private readonly prismaService: PrismaService) {}

 async create(createDistrictDto: CreateDistrictDto) 
 {
  const existingDistrict = await this.prismaService.district.findFirst
  (
    {
      where: 
      { 
        // Bir xil nomli tuman turli viloyatlarda bo'lishi mumkin.
        name: createDistrictDto.name,
        region_id: createDistrictDto.region_id,
      },
    }
  );

  if (existingDistrict) throw new BadRequestException(`${createDistrictDto.name} nomli tuman allaqachon mavjud!`);
  
  return this.prismaService.district.create
  (
    { 
      data: createDistrictDto 
    }
  );
}

async findAll() 
{
    return this.prismaService.district.findMany();
}

 async findOne(id: number) 
 {
    const district = await this.prismaService.district.findUnique
    (
      { 
        where: 
        { 
          id 
        } 
      }
    );

    if (!district) throw new NotFoundException(`Tuman topilmadi (id: ${id})`);
    return district;
 }

 async update(id: number, updateDistrictDto: UpdateDistrictDto) 
 {
  const district = await this.prismaService.district.findUnique
  (
    { 
      where: 
      { 
        id 
      } 
    }
  );

  if (!district) throw new NotFoundException(`Tuman topilmadi (id: ${id})`);

  if (updateDistrictDto.name && updateDistrictDto.name !== district.name) 
  {
    const existingDistrict = await this.prismaService.district.findFirst
    (
      {
        where: 
        { 
          name: updateDistrictDto.name,
          region_id: updateDistrictDto.region_id ?? district.region_id,
        },
      }
    );

    if (existingDistrict) throw new BadRequestException(`"${updateDistrictDto.name}" nomli tuman allaqachon mavjud!`);
  }

  return this.prismaService.district.update
  (
    { where: 
      { 
        id 
      }, 
      data: updateDistrictDto 
    }
  );
}

  async remove(id: number)
  {
    const district = await this.prismaService.district.findUnique
    (
      { 
        where: 
        { 
          id 
        } 
      }
    );

    if (!district) throw new NotFoundException(`Tuman topilmadi (id: ${id})`);

    return this.prismaService.district.delete
    (
      { 
        where: 
        { 
          id 
        }
      }
    );
  }
}
