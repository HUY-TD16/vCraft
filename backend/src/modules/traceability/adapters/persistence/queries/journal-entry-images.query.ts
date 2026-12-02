import type { Prisma } from '../../../../../generated/prisma/client';

/** Current images are stored in Media using the journal entry as their context. */
export async function findCurrentJournalImageIds(
  client: Prisma.TransactionClient,
  entryId: bigint,
): Promise<bigint[]> {
  const rows = await client.image.findMany({
    where: {
      context_type: 'journal_entry',
      context_id: entryId,
      is_attached: true,
    },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  return rows.map(row => row.id);
}
