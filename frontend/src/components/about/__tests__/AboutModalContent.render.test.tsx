/*
 * Xibo Digital Signage
 * Copyright (C) 2006-2026 Xibo Signage Ltd
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 * This program is also available under a commercial licence from
 * Xibo Signage Ltd. See https://xibosignage.com/terms
 */

import { screen, within } from '@testing-library/react';
import { vi, afterEach, beforeEach, describe, test, expect } from 'vitest';

import { renderAboutContent } from './helpers/renderAbout';

import { testQueryClient } from '@/setupTests';
import { knownFailure } from '@/testUtils/knownFailure';

describe('About content - default Xibo branding', () => {
  beforeEach(() => {
    testQueryClient.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('requests the About details once from the install root', async () => {
    await renderAboutContent();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/about/config');
  });

  test('shows the E-SNCF / DSNU heading', async () => {
    await renderAboutContent();

    expect(screen.getByRole('heading', { name: 'E-SNCF / DSNU' })).toBeInTheDocument();
    expect(screen.getByText(/plateforme de gestion des écrans/)).toBeInTheDocument();
  });

  test('the source project section credits Xibo with no xibosignage.com link', async () => {
    await renderAboutContent();

    expect(screen.getByRole('heading', { name: 'Projet source' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'xibosignage.com' })).not.toBeInTheDocument();
  });

  test('the copyright line runs from 2006 to the current year', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2031-03-15T12:00:00Z'));

    await renderAboutContent();

    expect(screen.getByText(/Copyright © 2006-2031 Xibo Signage Ltd and the/)).toBeInTheDocument();
  });

  test('the copyright line links to the Xibo Developers page', async () => {
    await renderAboutContent();

    expect(screen.getByRole('link', { name: 'Xibo Developers' })).toHaveAttribute(
      'href',
      'https://github.com/orgs/xibosignage/people',
    );
  });

  test('shows the SHA of the running build but no version number', async () => {
    await renderAboutContent({ version: '4.4.0', revision: 'abc1234' });

    expect(screen.queryByText(/Version/)).not.toBeInTheDocument();
    expect(screen.getByText('SHA : abc1234')).toBeInTheDocument();
  });

  test('hides the SHA when the CMS reports none', async () => {
    await renderAboutContent({ version: '', revision: '' });

    expect(screen.queryByText(/SHA/)).not.toBeInTheDocument();
  });

  test('shows the Licence, Code source, Licences tierces, Polices and Météo sections', async () => {
    await renderAboutContent();

    for (const name of ['Licence', 'Code source', 'Licences tierces', 'Polices', 'Météo']) {
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    }
  });

  test('the GitHub link points to the source-code URL the CMS reports', async () => {
    await renderAboutContent({ sourceUrl: 'https://example.com/fork' });

    const link = screen.getByRole('link', { name: 'GitHub' });
    expect(link).toHaveAttribute('href', 'https://example.com/fork');
    expect(link).toHaveAttribute('target', '_blank');
  });

  test('falls back to the CAMPIX-V2 GitHub repository when the CMS reports no source URL', async () => {
    await renderAboutContent({ sourceUrl: '' });

    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/YoyoThebest38080/CAMPIX-V2',
    );
  });

  test('the Feedback and Commercial sections are not shown', async () => {
    await renderAboutContent();

    expect(screen.queryByRole('heading', { name: 'Feedback' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Commercial' })).not.toBeInTheDocument();
  });

  test('the Fonts section lists at least one bundled font, each with a link', async () => {
    await renderAboutContent();

    const fonts = screen.getAllByRole('listitem');
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts) {
      expect(within(font).getByRole('link')).toHaveAttribute(
        'href',
        expect.stringMatching(/^https:\/\//),
      );
    }
  });

  test('links that open in a new tab do not pass the referrer', async () => {
    await renderAboutContent();

    const newTabLinks = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('target') === '_blank');
    expect(newTabLinks.length).toBeGreaterThan(0);
    for (const link of newTabLinks) {
      expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
    }
  });

  test('no SHA badge is shown when the CMS reports a version but no SHA', async () => {
    await renderAboutContent({ version: '4.4.0', revision: '' });
    expect(screen.queryByText(/SHA/)).not.toBeInTheDocument();
  });

  // https://github.com/xibosignage/xibo/issues/4075
  knownFailure(
    'every external link opens in a new tab',
    async () => {
      await renderAboutContent();
      expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute('target', '_blank');
      return screen.getAllByRole('link');
    },
    (links) => {
      expect(links.filter((link) => link.getAttribute('target') !== '_blank')).toEqual([]);
    },
  );
});
