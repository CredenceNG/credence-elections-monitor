# GitHub Copilot Instructions — Credence Election Monitor (NestJS + TypeScript)

## Goals for Copilot
- Generate **NestJS 10** code that matches this repo’s structure and conventions.
- Prefer **TypeORM** repositories and **DTO validation**.
- Use **Swagger** decorators for every new controller.
- Handle **PostGIS `geography(Point,4326)`** when dealing with coordinates.

## Project Conventions
- **Folders**: `src/<module>/<module>.module.ts|controller.ts|service.ts`
- **Entities**: `src/entities/*.entity.ts` (TypeORM)
- **DTOs**: colocated with controllers (`dto.ts` if small)
- **Guards**: `src/shared/*.guard.ts`, decorators in `src/common`
- **Queues/Workers**: `src/workers/*.ts` (BullMQ)
- **Policies**: `policies/*.yaml`

## Patterns to Follow
- **Controllers**: annotate with `@ApiTags`, secure with `@ApiBearerAuth` and `@UseGuards(JwtAuthGuard, RolesGuard)` when admin or agent-only.
- **DTO Validation**: Use `class-validator` (`@IsString`, `@IsEnum`, `@IsOptional`, etc.).
- **TypeORM**: prefer repositories via `@InjectRepository(Entity) private repo: Repository<Entity>`.
- **Geo**: store coordinates as `geography(Point,4326)` string: `SRID=4326;POINT(${lon} ${lat})`.
- **Swagger**: add to new endpoints; they must show up in `/docs`.

## Example Prompts (for you to use with Copilot)
- “Create a `GET /analytics/time-series` endpoint that returns incident counts grouped by hour for a given `lga_code` and `since` date; use TypeORM and return a compact JSON shape suitable for charts.”
- “Add a BullMQ repeatable job that generates sitreps daily at 20:00 Africa/Lagos time.”
- “Extend Results module with a `GET /results/:id/audit` endpoint that returns related flags and approvals.”
- “Add a `PUT /admin/assignments/:id` endpoint to modify assignment windows; require `state_admin` or `national_admin`.”

## Copilot Code Templates

**Controller snippet**
```ts
@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('state_admin','national_admin')
@Controller('analytics')
export class AnalyticsController {
  constructor(
    @InjectRepository(Incident) private incidents: Repository<Incident>,
  ) {}

  @Get('time-series')
  async timeSeries(@Query('lga_code') lga: string, @Query('since') since?: string) {
    const start = since ? new Date(since) : new Date(Date.now() - 24*3600*1000);
    return this.incidents.query(`
      SELECT date_trunc('hour', server_ts) AS bucket, count(*)::int
      FROM incidents
      WHERE lga_code = $1 AND server_ts >= $2 AND duplicate_of IS NULL
      GROUP BY 1 ORDER BY 1 ASC
    `, [lga, start.toISOString()]);
  }
}
```

**TypeORM Geo insert**
```ts
const lat = parseFloat(dto.lat); const lon = parseFloat(dto.lon);
const geom = (isFinite(lat) && isFinite(lon)) ? `SRID=4326;POINT(${lon} ${lat})` : null;
await this.pus.save(this.pus.create({ code: dto.code, name: dto.name, geom }));
```

**BullMQ Worker registration**
```ts
import { Worker, Queue } from 'bullmq';
const worker = new Worker('sitreps', async (job) => {
  // do work
}, { connection });
```

## Things to Avoid
- No raw SQL unless needed for PostGIS functions or heavy aggregations.
- Don’t skip validation: DTOs + `ValidationPipe` are enabled globally.
- Don’t expose sensitive fields; keep tokens/passwords out of responses.

## Testing Guidance
- Use `@nestjs/testing` and `supertest` for controller e2e tests.
- Mock TypeORM repos (`getRepositoryToken`) for service tests.

## Documentation
- Every new route must have a short description, params, and responses in Swagger.
