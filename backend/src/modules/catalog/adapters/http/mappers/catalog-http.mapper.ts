import type { CategoryCreateDto, CategoryUpdateDto, ProductCreateDto, ProductUpdateDto } from '../dtos/catalog.dto';

export function toProductWriteCommand(body: ProductCreateDto | ProductUpdateDto) {
  return {
    batchId: body.batch_id,
    categoryId: body.category_id,
    name: body.name,
    price: body.price,
    description: body.description,
    imageIds: body.image_ids,
  };
}

export function toCategoryCreateInput(body: CategoryCreateDto) { return { name: body.name }; }
export function toCategoryUpdateInput(body: CategoryUpdateDto) { return { name: body.name, isActive: body.is_active }; }
