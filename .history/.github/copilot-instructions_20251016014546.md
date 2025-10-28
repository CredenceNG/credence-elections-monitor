# Credence Election Monitor - GitHub Copilot Instructions

You are helping develop a **NestJS 10** TypeScript application for election monitoring. Follow these conventions and patterns strictly.

## Project Architecture

This is a **NestJS + TypeORM + PostgreSQL (with PostGIS)** application with the following structure:
- **Controllers** in module folders: `src/<module>/<module>.controller.ts`
- **Entities** centralized: `src/entities/*.entity.ts`
- **DTOs** colocated with controllers or in `dto.ts` files
- **Guards** in `src/shared/*.guard.ts`, decorators in `src/common/`
- **Workers** using BullMQ: `src/workers/*.ts`
- **Policies** in `policies/*.yaml`

## Mandatory Patterns

### Controllers
- Always use `@ApiTags('ModuleName')` for Swagger grouping
- Secure admin/agent endpoints with:
  ```typescript
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('state_admin', 'national_admin')
  ```
- Add Swagger decorators: `@ApiOperation()`, `@ApiResponse()`, `@ApiParam()`, `@ApiQuery()`
- All endpoints must appear in `/docs`

### DTOs and Validation
- Use `class-validator` decorators on all DTOs
- Common decorators: `@IsString()`, `@IsEnum()`, `@IsOptional()`, `@IsNumber()`, `@IsDate()`, `@IsLatitude()`, `@IsLongitude()`
- DTOs are validated globally via `ValidationPipe`

### TypeORM
- Inject repositories: `@InjectRepository(Entity) private repo: Repository<Entity>`
- Prefer repository methods over raw SQL unless using PostGIS or complex aggregations
- Entities use TypeORM decorators: `@Entity()`, `@Column()`, `@PrimaryGeneratedColumn()`, `@ManyToOne()`, etc.

### Geographic Data (PostGIS)
- Store coordinates as `geography(Point,4326)` in PostgreSQL
- Format: `SRID=4326;POINT(${lon} ${lat})` (longitude first!)
- Example insertion:
  ```typescript
  const lat = parseFloat(dto.lat);
  const lon = parseFloat(dto.lon);
  const geom = (isFinite(lat) && isFinite(lon)) 
    ? `SRID=4326;POINT(${lon} ${lat})` 
    : null;
  ```

### BullMQ Workers
- Workers are in `src/workers/*.ts`
- Register queues in modules
- Example pattern:
  ```typescript
  import { Worker, Queue } from 'bullmq';
  const worker = new Worker('queueName', async (job) => {
    // process job
  }, { connection });
  ```

## Security Rules
- Never expose passwords, tokens, or sensitive fields in API responses
- Always use JWT authentication for protected routes
- Implement role-based access control via `@Roles()` decorator
- Validate all input via DTOs

## Code Generation Guidelines

When generating new endpoints:
1. Create/update the controller with proper decorators
2. Create DTOs with validation
3. Add Swagger documentation
4. Implement the service logic if needed
5. Use TypeORM repository pattern
6. Handle errors appropriately

When working with existing entities:
- Check `src/entities/` for existing models
- Use proper relationships (`@ManyToOne`, `@OneToMany`, etc.)
- Respect existing column types and constraints

## Common Entities in This Project
- `User` - system users (observers, admins, agents)
- `PollingUnit`, `Ward`, `LGA`, `State` - geographic hierarchy
- `Incident`, `Flag`, `Approval` - monitoring data
- `Result` - election results
- `Sitrep` - situation reports
- `CheckIn` - observer check-ins
- `ObserverAssignment` - observer assignments to polling units
- `Webhook` - webhook configurations

## Testing
- Use `@nestjs/testing` for unit tests
- Use `supertest` for e2e controller tests
- Mock TypeORM repositories with `getRepositoryToken(Entity)`

## What NOT to Do
- ❌ Don't skip DTO validation
- ❌ Don't use raw SQL without good reason (PostGIS/performance exceptions)
- ❌ Don't expose sensitive data in responses
- ❌ Don't create endpoints without Swagger docs
- ❌ Don't forget authentication guards on protected routes
- ❌ Don't mix longitude and latitude order (it's lon, lat in PostGIS)

## Helpful Context
- This is an election monitoring system for Nigeria
- Geographic data uses Nigerian administrative divisions (State > LGA > Ward > Polling Unit)
- Observers are assigned to polling units and submit incidents, results, and check-ins
- Admins review and approve/flag submissions
- Webhooks notify external systems of events
