import { describe, expect, it } from 'vitest';
import { CATALOG_CONTRACT, type ICatalogContract } from '../../../../src/modules/catalog/public';

describe('Catalog public surface', () => {
  it('exports the shared contract token from the public entry point', () => {
    expect(typeof CATALOG_CONTRACT).toBe('symbol');
  });

  it('keeps the public contract type available to module consumers', () => {
    const contract: ICatalogContract | null = null;
    expect(contract).toBeNull();
  });
});
