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

import { X } from 'lucide-react';

interface Props {
  isCollapsed: boolean;
  contentHidden: boolean;
  closeMobileDrawer?: () => void;
}

export function SidebarHeader({ isCollapsed, contentHidden, closeMobileDrawer }: Props) {
  // Marque CX du prototype, rendue inline pour suivre le thème
  // (l'ancien logo était une image /brand/logo.svg non thémable).
  const showLogo = !contentHidden;

  return (
    <div
      className={`flex items-center h-8 ${isCollapsed ? 'justify-center' : 'justify-between pl-3'}`}
    >
      {showLogo ? (
        <div className="flex items-center gap-2.5 animate-fade-in text-(--sidebar-fg)">
          <span
            aria-hidden="true"
            className="flex w-7 h-7 items-center justify-center border-2 border-current rounded-md text-[11px] font-extrabold tracking-wide"
          >
            CX
          </span>
          {!isCollapsed && <span className="text-sm font-bold">CAMPIX</span>}
        </div>
      ) : (
        <div className="flex justify-center text-(--sidebar-fg)">
          <span
            aria-hidden="true"
            className="flex w-7 h-7 items-center justify-center border-2 border-current rounded-md text-[11px] font-extrabold tracking-wide"
          >
            CX
          </span>
        </div>
      )}

      <button
        onClick={closeMobileDrawer}
        className="md:hidden flex w-9.5 h-9.5 items-center
          text-(--sidebar-fg-muted) justify-center rounded-lg hover:bg-(--sidebar-overlay)"
      >
        <X size={16} />
      </button>
    </div>
  );
}
