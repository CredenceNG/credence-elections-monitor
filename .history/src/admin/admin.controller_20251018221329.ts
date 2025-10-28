import { Body, Controller, Post, Put, Param, UseGuards, NotFoundException, BadRequestException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { JwtAuthGuard } from '../shared/jwt-auth.guard';
import { ObserverAssignment } from '../entities/observer-assignment.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
import { IsLatitude, IsLongitude, IsNumber, IsOptional, IsString, Min, Max, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

class AssignDto {
  observer_id: string;
  pu_code: string;
  start_at: string;
  end_at: string;
}

class AdminUpdateCoordinatesDto {
  @ApiProperty({ 
    description: 'Latitude in decimal degrees (Nigeria: 2°N to 15°N)', 
    example: 9.0820,
    minimum: 2,
    maximum: 15
  })
  @IsLatitude()
  @Min(2, { message: 'Latitude must be within Nigeria bounds (2°N to 15°N)' })
  @Max(15, { message: 'Latitude must be within Nigeria bounds (2°N to 15°N)' })
  latitude: number;

  @ApiProperty({ 
    description: 'Longitude in decimal degrees (Nigeria: 2°E to 16°E)', 
    example: 8.6753,
    minimum: 2,
    maximum: 16
  })
  @IsLongitude()
  @Min(2, { message: 'Longitude must be within Nigeria bounds (2°E to 16°E)' })
  @Max(16, { message: 'Longitude must be within Nigeria bounds (2°E to 16°E)' })
  longitude: number;

  @ApiProperty({ 
    description: 'GPS accuracy in meters (optional)', 
    example: 10,
    required: false 
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  accuracy_m?: number;

  @ApiProperty({ 
    description: 'Notes about the location or data source', 
    example: 'Verified from Google Maps',
    required: false 
  })
  @IsOptional()
  @IsString()
  source?: string;
}

class BulkCoordinateDto {
  @ApiProperty({ description: 'Polling unit code', example: 'PU001' })
  @IsString()
  pu_code: string;

  @ApiProperty({ description: 'Latitude', example: 9.0820 })
  @IsLatitude()
  @Min(2)
  @Max(15)
  latitude: number;

  @ApiProperty({ description: 'Longitude', example: 8.6753 })
  @IsLongitude()
  @Min(2)
  @Max(16)
  longitude: number;

  @ApiProperty({ description: 'Data source', example: 'INEC Official', required: false })
  @IsOptional()
  @IsString()
  source?: string;
}

class BulkCoordinatesDto {
  @ApiProperty({ 
    description: 'Array of polling unit coordinates',
    type: [BulkCoordinateDto]
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkCoordinateDto)
  coordinates: BulkCoordinateDto[];
}
@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('state_admin', 'national_admin')
@Controller('admin')
export class AdminController {
  constructor(
    @InjectRepository(ObserverAssignment) private assigns: Repository<ObserverAssignment>,
    @InjectRepository(PollingUnit) private pus: Repository<PollingUnit>
  ) {}
  @Post('assignments')
  async assign(@Body() dto: AssignDto) {
    const assignment = this.assigns.create({
      userId: dto.observer_id,
      puCode: dto.pu_code,
      start_at: new Date(dto.start_at),
      end_at: new Date(dto.end_at)
    });
    return this.assigns.save(assignment);
  }
}
