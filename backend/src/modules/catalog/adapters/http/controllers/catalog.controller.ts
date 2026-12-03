import {
  Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Inject, Param, Patch, Post, Put, Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthenticatedActor } from '../../../../../common/application/types/contract-types';
import { BusinessRuleException } from '../../../../../common/domain/errors/business-rule.exception';
import { CurrentActor } from '../../../../../common/security/decorators/current-actor.decorator';
import { Public, Roles, SessionLevels } from '../../../../../common/security/decorators/access-policy';
import { ApiDataResponse, ApiEmptyResponse, ApiProblemResponses } from '../../../../../common/http/swagger/api-contract.decorators';
import { CATALOG_USE_CASES } from '../../../application/catalog-application.providers';
import type { CreateCategoryUseCase } from '../../../application/use-cases/create-category.use-case';
import type { UpdateCategoryUseCase } from '../../../application/use-cases/update-category.use-case';
import type { DeleteCategoryUseCase } from '../../../application/use-cases/delete-category.use-case';
import type { ListAdminCategoriesUseCase } from '../../../application/use-cases/list-admin-categories.use-case';
import type { ListPublicCategoriesUseCase } from '../../../application/use-cases/list-public-categories.use-case';
import type { ListPublicProductsUseCase } from '../../../application/use-cases/list-public-products.use-case';
import type { GetPublicProductUseCase } from '../../../application/use-cases/get-public-product.use-case';
import type { ListArtisanProductsUseCase } from '../../../application/use-cases/list-artisan-products.use-case';
import type { GetArtisanProductUseCase } from '../../../application/use-cases/get-artisan-product.use-case';
import type { CreateProductUseCase } from '../../../application/use-cases/create-product.use-case';
import type { UpdateProductUseCase } from '../../../application/use-cases/update-product.use-case';
import type { ChangeProductStatusUseCase } from '../../../application/use-cases/change-product-status.use-case';
import type { DeleteProductUseCase } from '../../../application/use-cases/delete-product.use-case';
import {
  AdminCategoryQueryDto, ArtisanProductQueryDto, CatalogIdParamsDto, CategoryCreateDto, CategoryUpdateDto,
  ProductCreateDto, ProductStatusDto, ProductUpdateDto, PublicProductQueryDto,
} from '../dtos/catalog.dto';
import { toCategoryCreateInput, toCategoryUpdateInput, toProductWriteCommand } from '../mappers/catalog-http.mapper';

function routeId(value: string): string {
  if (!/^[1-9][0-9]{0,18}$/.test(value) || BigInt(value) > 9_223_372_036_854_775_807n) {
    throw new BusinessRuleException('INVALID_INPUT');
  }
  return BigInt(value).toString();
}

const categorySchema = z.object({ id: z.string(), name: z.string(), is_active: z.boolean() });
const productRefSchema = z.object({ id: z.string(), name: z.string() });
const productSchema = z.object({
  id: z.string(), name: z.string(), price: z.number(), description: z.string().nullable(),
  category: productRefSchema, workshop: productRefSchema, images: z.array(z.unknown()),
  batch: z.object({ id: z.string(), name: z.string(), trace_url: z.string().nullable() }),
  status: z.enum(['draft', 'published', 'hidden']).optional(), published_at: z.string().nullable().optional(),
  created_at: z.string().optional(), updated_at: z.string().optional(),
});
const productListItemSchema = z.object({ id: z.string(), name: z.string(), price: z.number(), category: productRefSchema, workshop: productRefSchema, thumbnail_url: z.string() });

@ApiTags('catalog')
@Public()
@Controller()
export class PublicCatalogController {
  constructor(
    @Inject(CATALOG_USE_CASES.LIST_PUBLIC_CATEGORIES) private readonly listCategories: ListPublicCategoriesUseCase,
    @Inject(CATALOG_USE_CASES.LIST_PUBLIC_PRODUCTS) private readonly listProducts: ListPublicProductsUseCase,
    @Inject(CATALOG_USE_CASES.GET_PUBLIC_PRODUCT) private readonly getProduct: GetPublicProductUseCase,
  ) {}

  @Get('categories')
  @ApiOperation({ summary: 'Danh sách phân loại đang hoạt động' })
  @ApiDataResponse(categorySchema.array())
  @ApiProblemResponses('INVALID_INPUT')
  categories() { return this.listCategories.execute(); }

  @Get('products')
  @ApiOperation({ summary: 'Danh sách sản phẩm đã công bố' })
  @ApiDataResponse(productListItemSchema, { paginated: true, openApiSchema: productListItemSchema })
  @ApiProblemResponses('INVALID_INPUT')
  products(@Query() query: PublicProductQueryDto) {
    return this.listProducts.execute({ categoryId: query.category_id, workshopId: query.workshop_id, page: query.page, limit: query.limit });
  }

  @Get('products/:id')
  @ApiOperation({ summary: 'Chi tiết sản phẩm công khai' })
  @ApiDataResponse(productSchema)
  @ApiProblemResponses('INVALID_INPUT', 'RESOURCE_NOT_FOUND')
  async product(@Param() params: CatalogIdParamsDto) { return this.getProduct.execute({ productId: routeId(params.id) }); }
}

@ApiTags('catalog')
@Roles('admin')
@SessionLevels('normal')
@Controller('admin/categories')
export class AdminCatalogCategoriesController {
  constructor(
    @Inject(CATALOG_USE_CASES.LIST_ADMIN_CATEGORIES) private readonly listCategories: ListAdminCategoriesUseCase,
    @Inject(CATALOG_USE_CASES.CREATE_CATEGORY) private readonly createCategory: CreateCategoryUseCase,
    @Inject(CATALOG_USE_CASES.UPDATE_CATEGORY) private readonly updateCategory: UpdateCategoryUseCase,
    @Inject(CATALOG_USE_CASES.DELETE_CATEGORY) private readonly deleteCategory: DeleteCategoryUseCase,
  ) {}

  @Get() @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Admin xem và lọc phân loại' }) @ApiDataResponse(categorySchema.array())
  @ApiProblemResponses('INVALID_INPUT', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED')
  list(@CurrentActor() actor: AuthenticatedActor, @Query() query: AdminCategoryQueryDto) {
    return this.listCategories.execute({ actor, isActive: query.is_active, search: query.search });
  }

  @Post() @HttpCode(HttpStatus.CREATED) @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Tạo phân loại' }) @ApiDataResponse(categorySchema, { status: 201 })
  @ApiProblemResponses('INVALID_INPUT', 'NAME_TAKEN', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED')
  create(@CurrentActor() actor: AuthenticatedActor, @Body() body: CategoryCreateDto) {
    return this.createCategory.execute({ actor, ...toCategoryCreateInput(body) });
  }

  @Put(':id') @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Cập nhật phân loại' }) @ApiDataResponse(categorySchema)
  @ApiProblemResponses('INVALID_INPUT', 'NAME_TAKEN', 'RESOURCE_NOT_FOUND', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED')
  async update(@CurrentActor() actor: AuthenticatedActor, @Param() params: CatalogIdParamsDto, @Body() body: CategoryUpdateDto) {
    return this.updateCategory.execute({ actor, categoryId: routeId(params.id), ...toCategoryUpdateInput(body) });
  }

  @Delete(':id') @HttpCode(HttpStatus.NO_CONTENT) @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Xóa phân loại chưa được sử dụng' }) @ApiEmptyResponse()
  @ApiProblemResponses('INVALID_INPUT', 'RESOURCE_NOT_FOUND', 'RESOURCE_IN_USE', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED')
  async remove(@CurrentActor() actor: AuthenticatedActor, @Param() params: CatalogIdParamsDto): Promise<void> {
    await this.deleteCategory.execute({ actor, categoryId: routeId(params.id) });
  }
}

@ApiTags('catalog')
@Roles('artisan')
@SessionLevels('normal')
@Controller('artisan/products')
export class ArtisanCatalogProductsController {
  constructor(
    @Inject(CATALOG_USE_CASES.LIST_ARTISAN_PRODUCTS) private readonly listProducts: ListArtisanProductsUseCase,
    @Inject(CATALOG_USE_CASES.GET_ARTISAN_PRODUCT) private readonly getProduct: GetArtisanProductUseCase,
    @Inject(CATALOG_USE_CASES.CREATE_PRODUCT) private readonly createProduct: CreateProductUseCase,
    @Inject(CATALOG_USE_CASES.UPDATE_PRODUCT) private readonly updateProduct: UpdateProductUseCase,
    @Inject(CATALOG_USE_CASES.CHANGE_PRODUCT_STATUS) private readonly changeStatus: ChangeProductStatusUseCase,
    @Inject(CATALOG_USE_CASES.DELETE_PRODUCT) private readonly deleteProduct: DeleteProductUseCase,
  ) {}

  @Get() @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan xem sản phẩm của hộ mình' }) @ApiDataResponse(productSchema.array())
  @ApiProblemResponses('INVALID_INPUT', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED')
  list(@CurrentActor() actor: AuthenticatedActor, @Query() query: ArtisanProductQueryDto) {
    return this.listProducts.execute({ actor, status: query.status, categoryId: query.category_id, batchId: query.batch_id, search: query.search });
  }

  @Get(':id') @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Artisan xem chi tiết sản phẩm của hộ mình' }) @ApiDataResponse(productSchema)
  @ApiProblemResponses('INVALID_INPUT', 'RESOURCE_NOT_FOUND', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED')
  async get(@CurrentActor() actor: AuthenticatedActor, @Param() params: CatalogIdParamsDto) {
    return this.getProduct.execute({ actor, productId: routeId(params.id) });
  }

  @Post() @HttpCode(HttpStatus.CREATED) @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Tạo sản phẩm nháp' }) @ApiDataResponse(productSchema, { status: 201 })
  @ApiProblemResponses('INVALID_INPUT', 'RESOURCE_NOT_FOUND', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED', 'IMAGE_CONTEXT_MISMATCH')
  create(@CurrentActor() actor: AuthenticatedActor, @Body() body: ProductCreateDto) {
    return this.createProduct.execute({ actor, write: toProductWriteCommand(body) });
  }

  @Put(':id') @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Cập nhật sản phẩm' }) @ApiDataResponse(productSchema)
  @ApiProblemResponses('INVALID_INPUT', 'RESOURCE_NOT_FOUND', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED', 'IMAGE_CONTEXT_MISMATCH', 'INVALID_STATE')
  async update(@CurrentActor() actor: AuthenticatedActor, @Param() params: CatalogIdParamsDto, @Body() body: ProductUpdateDto) {
    return this.updateProduct.execute({ actor, productId: routeId(params.id), write: toProductWriteCommand(body) });
  }

  @Patch(':id/status') @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Công bố hoặc ẩn sản phẩm' }) @ApiDataResponse(productSchema)
  @ApiProblemResponses('INVALID_INPUT', 'RESOURCE_NOT_FOUND', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED', 'INVALID_STATE')
  async status(@CurrentActor() actor: AuthenticatedActor, @Param() params: CatalogIdParamsDto, @Body() body: ProductStatusDto) {
    return this.changeStatus.execute({ actor, productId: routeId(params.id), status: body.status });
  }

  @Delete(':id') @HttpCode(HttpStatus.NO_CONTENT) @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Xóa sản phẩm nháp' }) @ApiEmptyResponse()
  @ApiProblemResponses('INVALID_INPUT', 'RESOURCE_NOT_FOUND', 'PERMISSION_DENIED', 'TEMP_PASSWORD_RESTRICTED', 'RESOURCE_IN_USE', 'INVALID_STATE')
  async remove(@CurrentActor() actor: AuthenticatedActor, @Param() params: CatalogIdParamsDto): Promise<void> {
    await this.deleteProduct.execute({ actor, productId: routeId(params.id) });
  }
}
