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

  @Put('polling-units/:id/coordinates')
  @ApiOperation({ 
    summary: 'Update GPS coordinates for a polling unit (Admin)',
    description: 'Allows admins to update GPS coordinates for any polling unit. Use this to correct or add missing coordinates.'
  })
  @ApiParam({ name: 'id', description: 'Polling unit code', example: 'PU001' })
  @ApiResponse({ 
    status: 200, 
    description: 'Coordinates successfully updated',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Coordinates updated successfully' },
        polling_unit: { 
          type: 'object',
          properties: {
            code: { type: 'string', example: 'PU001' },
            name: { type: 'string', example: 'Sample Polling Unit' },
            coordinates: { 
              type: 'object',
              properties: {
                latitude: { type: 'number', example: 9.0820 },
                longitude: { type: 'number', example: 8.6753 }
              }
            }
          }
        }
      }
    }
  })
  @ApiResponse({ status: 404, description: 'Polling unit not found' })
  async updatePollingUnitCoordinates(
    @Param('id') puCode: string,
    @Body() dto: AdminUpdateCoordinatesDto
  ) {
    // Find the polling unit
    const pu = await this.pus.findOne({ where: { code: puCode } });
    if (!pu) {
      throw new NotFoundException(`Polling unit ${puCode} not found`);
    }

    // Update coordinates in PostGIS format
    const geom = `SRID=4326;POINT(${dto.longitude} ${dto.latitude})`;
    await this.pus.update(
      { code: puCode },
      { geom }
    );

    return {
      success: true,
      message: 'Coordinates updated successfully',
      polling_unit: {
        code: pu.code,
        name: pu.name,
        ward: pu.ward,
        lga: pu.lga,
        state: pu.state,
        coordinates: {
          latitude: dto.latitude,
          longitude: dto.longitude,
          accuracy_m: dto.accuracy_m
        },
        source: dto.source
      },
      updated_at: new Date().toISOString()
    };
  }

  @Post('polling-units/coordinates/bulk')
  @ApiOperation({ 
    summary: 'Bulk import GPS coordinates for multiple polling units',
    description: 'Import coordinates for multiple polling units at once. Useful for importing data from CSV or external sources.'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Bulk import completed',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Bulk import completed' },
        stats: { 
          type: 'object',
          properties: {
            total: { type: 'number', example: 100 },
            updated: { type: 'number', example: 95 },
            failed: { type: 'number', example: 5 },
            errors: { type: 'array', items: { type: 'string' } }
          }
        }
      }
    }
  })
  async bulkUpdateCoordinates(@Body() dto: BulkCoordinatesDto) {
    const results = {
      total: dto.coordinates.length,
      updated: 0,
      failed: 0,
      errors: [] as string[]
    };

    for (const coord of dto.coordinates) {
      try {
        const pu = await this.pus.findOne({ where: { code: coord.pu_code } });
        if (!pu) {
          results.failed++;
          results.errors.push(`Polling unit ${coord.pu_code} not found`);
          continue;
        }

        // Validate coordinates are within Nigeria
        if (coord.latitude < 2 || coord.latitude > 15 || coord.longitude < 2 || coord.longitude > 16) {
          results.failed++;
          results.errors.push(`Invalid coordinates for ${coord.pu_code}: outside Nigeria bounds`);
          continue;
        }

        const geom = `SRID=4326;POINT(${coord.longitude} ${coord.latitude})`;
        await this.pus.update(
          { code: coord.pu_code },
          { geom }
        );
        results.updated++;
      } catch (error) {
        results.failed++;
        results.errors.push(`Error updating ${coord.pu_code}: ${error.message}`);
      }
    }

    return {
      success: true,
      message: 'Bulk import completed',
      stats: results
    };
  }
}
