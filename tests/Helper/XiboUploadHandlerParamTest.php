<?php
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
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 *
 */

namespace Xibo\Tests\Helper;

use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Xibo\Helper\XiboUploadHandler;

/**
 * Upload form params: the SPA posts array file fields (files[]) alongside scalar
 * params (duration=125). getParam must not read a PHP string offset from the
 * scalar, which would turn '125' into '1'.
 */
class XiboUploadHandlerParamTest extends TestCase
{
    private XiboUploadHandler $handler;

    private \ReflectionMethod $getParam;

    protected function setUp(): void
    {
        $this->handler = new XiboUploadHandler(sys_get_temp_dir(), new NullLogger(), [], false);
        $this->getParam = new \ReflectionMethod($this->handler, 'getParam');
        $this->getParam->setAccessible(true);
        $_REQUEST = [];
    }

    protected function tearDown(): void
    {
        $_REQUEST = [];
    }

    private function call($index, $param, $default = null)
    {
        return $this->getParam->invoke($this->handler, $index, $param, $default);
    }

    public function testAScalarParamIsReturnedWholeEvenWhenIndexed()
    {
        $_REQUEST['duration'] = '125';

        $this->assertSame('125', $this->call(0, 'duration'));
    }

    public function testAnArrayParamIsIndexedPerUpload()
    {
        $_REQUEST['duration'] = ['80', '90'];

        $this->assertSame('80', $this->call(0, 'duration'));
        $this->assertSame('90', $this->call(1, 'duration'));
    }

    public function testAMissingParamFallsBackToTheDefault()
    {
        $this->assertSame(0, $this->call(0, 'duration', 0));
    }

    public function testAnIndexBeyondTheArrayFallsBackToTheDefault()
    {
        $_REQUEST['duration'] = ['80'];

        $this->assertSame(0, $this->call(3, 'duration', 0));
    }
}
