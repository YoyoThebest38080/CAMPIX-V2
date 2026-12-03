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

import React from 'react';
import { twMerge } from 'tailwind-merge';

import { type UIStatus } from '@/types/uiStatus';

interface BadgeProps {
  type?: UIStatus;
  variation?: 'soft' | 'outline';
  children: React.ReactNode;
  className?: string;
  /** Set to false to render a status badge without its leading icon. */
  icon?: boolean;
}

const BASE_CLASSES =
  'xibo-badge inline-flex items-center gap-x-1.5 py-1 px-2.5 rounded-full text-xs font-semibold whitespace-nowrap';

const STATUS_ICONS: Partial<Record<UIStatus, React.ReactNode>> = {
  success: (
    <svg
      className="shrink-0 size-3"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 12.5 9.5 18 20 6.5" />
    </svg>
  ),
  warning: (
    <svg
      className="shrink-0 size-3"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3.5 22 20H2L12 3.5z" />
      <path d="M12 10v4.5M12 17.2v.4" />
    </svg>
  ),
  danger: (
    <svg
      className="shrink-0 size-3"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </svg>
  ),
};

/* High-visibility variants: tinted background plus a clearly coloured
 * border (1.5px), so a status stands out inside dense data tables without
 * relying on colour alone (icon + text label are always present). */
const STYLE_VARIANTS = {
  soft: {
    success:
      'text-teal-800 bg-teal-50 border-[1.5px] border-teal-600 dark:text-teal-200 dark:bg-teal-950 dark:border-teal-400',
    warning:
      'text-yellow-800 bg-yellow-50 border-[1.5px] border-yellow-600 dark:text-yellow-200 dark:bg-yellow-950 dark:border-yellow-400',
    danger:
      'text-red-800 bg-red-50 border-[1.5px] border-red-600 dark:text-red-200 dark:bg-red-950 dark:border-red-400',
    info: 'text-blue-800 bg-blue-100 border-transparent dark:text-blue-200 dark:bg-blue-950',
    neutral:
      'text-gray-800 bg-gray-50 border-transparent dark:text-neutral-200 dark:bg-neutral-700',
    light: 'text-gray-800 bg-white border border-gray-200 border-transparent',
    dark: 'text-white bg-gray-900 border-transparent',
  },
  outline: {
    success:
      'bg-white border-[1.5px] text-teal-700 border-teal-500 dark:bg-transparent dark:text-teal-300',
    warning:
      'bg-white border-[1.5px] text-yellow-700 border-yellow-500 dark:bg-transparent dark:text-yellow-300',
    danger:
      'bg-white border-[1.5px] text-red-700 border-red-500 dark:bg-transparent dark:text-red-300',
    info: 'bg-white border text-blue-600 border-blue-400 dark:bg-transparent dark:text-blue-300 dark:border-blue-500',
    neutral:
      'bg-white border text-gray-800 border-gray-200 dark:bg-transparent dark:text-neutral-200 dark:border-neutral-500',
    light: 'bg-white border text-gray-800 border-gray-200',
    dark: 'bg-white border text-gray-800 border-gray-400',
  },
};

export default function Badge({
  children,
  type = 'neutral',
  variation = 'soft',
  className,
  icon = true,
}: BadgeProps) {
  const variantClasses = STYLE_VARIANTS[variation][type];
  const statusIcon = icon ? STATUS_ICONS[type] : undefined;

  return (
    <span
      className={twMerge('x-badge', `x-badge-${type}`, BASE_CLASSES, variantClasses, className)}
    >
      {statusIcon}
      {children}
    </span>
  );
}
