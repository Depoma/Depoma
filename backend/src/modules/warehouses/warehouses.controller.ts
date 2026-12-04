import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AssignOperatorDto } from './dto/assign-operator.dto';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { QueryWarehousesDto } from './dto/query-warehouses.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { WarehousesService } from './warehouses.service';

@Controller('warehouses')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: QueryWarehousesDto) {
    return this.warehousesService.listWarehouses(user, query);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateWarehouseDto) {
    return this.warehousesService.createWarehouse(dto);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warehousesService.getWarehouseById(id, user);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateWarehouseDto) {
    return this.warehousesService.updateWarehouse(id, dto);
  }

  @Post(':id/operators')
  @Roles(UserRole.ADMIN)
  assignOperator(
    @Param('id', ParseUUIDPipe) warehouseId: string,
    @Body() dto: AssignOperatorDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.warehousesService.assignOperator(warehouseId, dto.userId, admin.id);
  }

  @Delete(':id/operators/:userId')
  @Roles(UserRole.ADMIN)
  revokeOperator(
    @Param('id', ParseUUIDPipe) warehouseId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.warehousesService.revokeOperator(warehouseId, userId);
  }
}
