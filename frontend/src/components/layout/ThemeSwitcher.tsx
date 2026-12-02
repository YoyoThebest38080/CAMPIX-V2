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

import { useTheme, type Theme } from '@/hooks/useTheme';

interface ThemeSwitcherProps {
  /** Button labels, in display order (light, dark, rgaa). The login SPA has
   * its own i18n pipeline, so it passes translated labels explicitly. */
  labels?: [string, string, string];
}

const DEFAULT_LABELS: [string, string, string] = ['Light', 'Dark', 'High contrast'];

const THEME_KEYS: Theme[] = ['light', 'dark', 'rgaa'];

/**
 * Segmented control switching the whole UI between the light, dark and
 * high-contrast (RGAA) themes. Styling lives in styles/themes.css so the
 * control renders identically in the Tailwind app and in the login SPA.
 */
export default function ThemeSwitcher({ labels = DEFAULT_LABELS }: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();

  return (
    <div className="theme-switch" role="group" aria-label="Theme">
      {THEME_KEYS.map((key, index) => (
        <button key={key} type="button" aria-pressed={theme === key} onClick={() => setTheme(key)}>
          {labels[index]}
        </button>
      ))}
    </div>
  );
}
