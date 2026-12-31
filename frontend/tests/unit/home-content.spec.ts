import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import {
  DISCIPLINE_OPTIONS,
  NAV_COMING_SOON_PAGES,
  PROJECTS,
} from '../../src/features/home/data/content';
import HomePage from '../../src/features/home/pages/HomePage';
import { parseQuickQuoteValues } from '../../src/features/home/schemas/quickQuote.schema';

describe('vCraft Frontend Core Flows', () => {
  it('exhibits 6 Bat Trang ceramic collections mapped to valid product disciplines', () => {
    expect(PROJECTS).toHaveLength(6);
    expect(DISCIPLINE_OPTIONS).toHaveLength(5);

    const allowedDisciplines = new Set(DISCIPLINE_OPTIONS.map((option) => option.value));
    PROJECTS.forEach((lot, index) => {
      expect(lot.cardImage).toBe(`/cards/card-0${index + 1}.webp`);
      expect(allowedDisciplines.has(lot.discipline)).toBe(true);
    });
  });

  it('renders HomePage with PublicHeader navigation, 6 ceramic lots, and both QuickQuoteForm variants', () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(HomePage)));

    expect(html).toContain('vCraft');
    expect(html).toContain('Trang chủ');
    for (const label of NAV_COMING_SOON_PAGES) {
      expect(html).toContain(label);
    }
    expect(html).toContain('href="/map"');
    expect(html).toContain('href="/catalog"');
    expect(html).toContain('href="/workshops"');
    expect(html).toContain('href="/community"');
    expect(html).toContain('href="/buyer/requests/new"');
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/register"');
    expect(html).toContain('Tìm kiếm ...');
    expect(html).toContain('aria-label="Tài khoản"');

    expect(html).toContain('vCraft');
    expect(html).toContain('Gốm Bát Tràng rõ nguồn gốc trọn niềm tin.');
    expect(html).toContain('đưa Bát Tràng đi muôn nơi.');
    expect(html).not.toContain('Hồn đất ngàn năm.');
    expect(html).not.toContain('CUỘN ĐỂ KHÁM PHÁ LÒ GỐM');
    expect(html).not.toContain('hud-copyright');
    expect(html).not.toContain('finale-asterisk');
    expect(html).not.toContain('open-brief-btn');
    expect(html).not.toContain('TẠO YÊU CẦU BÁO GIÁ SỈ');
    expect(html).not.toContain('id="project-modal"');
    expect(html).not.toContain('id="handwritten-layer"');
    expect(html).not.toContain('tinh hoa làng nghề');

    for (const lot of PROJECTS) {
      expect(html).toContain(lot.pill);
    }

    expect(html).toContain('id="site-footer"');
    expect(html).toContain('Gốm mộc. Đời ấm.');
    expect(html).toContain('GHÉ CỬA HÀNG');
    expect(html).toContain('CÓ THỂ GIÚP');
    expect(html).toContain('KẾT NỐI VỚI');
    expect(html).toContain('id="brief-modal-form"');
  });

  it('validates and normalizes quote inquiry submissions via shared Zod schema for modal and compact variants', () => {
    const invalidModal = parseQuickQuoteValues('modal', {
      name: '   ',
      email: 'sai-dinh-dang',
      discipline: 'Ấm, chén và cốc',
      message: '5.000 cốc men trắng',
    });
    expect(invalidModal.success).toBe(false);

    const validModal = parseQuickQuoteValues('modal', {
      name: '  Công ty Quà tặng Việt  ',
      email: '  buyer@doanhnghiep.vn ',
      discipline: 'Ấm, chén và cốc',
      message: '  5.000 cốc gốm 300ml in logo  ',
    });
    expect(validModal.success).toBe(true);
    if (validModal.success) {
      expect(validModal.data).toEqual({
        name: 'Công ty Quà tặng Việt',
        email: 'buyer@doanhnghiep.vn',
        discipline: 'Ấm, chén và cốc',
        message: '5.000 cốc gốm 300ml in logo',
      });
    }

    const invalidCompact = parseQuickQuoteValues('compact', {
      name: '',
      email: 'buyer@doanhnghiep.vn',
      discipline: 'Bát, đĩa và khay',
      message: '   ',
    });
    expect(invalidCompact.success).toBe(false);

    const validCompact = parseQuickQuoteValues('compact', {
      name: '',
      email: ' buyer@doanhnghiep.vn ',
      discipline: 'Bát, đĩa và khay',
      message: ' Đặt 2.000 bộ bát đĩa ',
    });
    expect(validCompact.success).toBe(true);
    if (validCompact.success) {
      expect(validCompact.data).toEqual({
        name: '',
        email: 'buyer@doanhnghiep.vn',
        discipline: 'Bát, đĩa và khay',
        message: 'Đặt 2.000 bộ bát đĩa',
      });
    }
  });
});
