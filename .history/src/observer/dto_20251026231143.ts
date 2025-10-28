import { ApiProperty } from '@nestjs/swagger';
import { IsLatitude, IsLongitude, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CheckInDto {
  pu_code: string;
  coords: { lat: number; lon: number; accuracy_m?: number };
  device_ts: string;
  notes?: string;
}

export class UpdateCoordinatesDto {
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
    description: 'Notes about the location or how coordinates were obtained', 
    example: 'Coordinates taken from polling unit entrance',
    required: false 
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
