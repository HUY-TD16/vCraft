import { Prisma } from '../../../../../generated/prisma/client';

export function lockCatalogCategoryQuery(id: bigint): Prisma.Sql {
  return Prisma.sql`SELECT "id" FROM "Category" WHERE "id" = ${id} FOR UPDATE`;
}

export function lockCatalogProductQuery(id: bigint): Prisma.Sql {
  return Prisma.sql`SELECT "id" FROM "Product" WHERE "id" = ${id} FOR UPDATE`;
}
