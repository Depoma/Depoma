import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { CreateStockMovementDto } from './dto/create-stock-movement.dto';
import { QueryBalancesDto } from './dto/query-balances.dto';
import { QueryMovementsDto } from './dto/query-movements.dto';
import { InventoryService } from './inventory.service';

@Controller('inventory')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('balances')
  getBalances(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryBalancesDto,
  ) {
    return this.inventoryService.getBalances(user, query);
  }

  @Post('receipts')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  recordReceipt(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateStockMovementDto,
  ) {
    return this.inventoryService.recordReceipt(user, dto);
  }

  @Post('issues')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  recordIssue(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateStockMovementDto,
  ) {
    return this.inventoryService.recordIssue(user, dto);
  }

  @Get('movements')
  getMovements(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryMovementsDto,
  ) {
    return this.inventoryService.getMovements(user, query);
  }
}
