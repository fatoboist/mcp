# Copyright 2026 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""Tests the samples against live Google MCP servers.

The tests use Application Default Credentials and the project in the
GOOGLE_CLOUD_PROJECT environment variable. They only read data.

The samples print their results instead of returning them, so the tests check
the printed output. The Cloud Quotas test lists Compute Engine quotas, so the
test project also needs the Compute Engine API (compute.googleapis.com) enabled.
"""

import os

import pytest
from mcp import Client
from mcp.client.streamable_http import streamable_http_client

from call_tool import call_tool
from list_prompts import list_prompts
from list_resources import list_resources
from list_tools import list_tools
from mcp_auth import create_authorized_http_client

pytestmark = pytest.mark.anyio

PROJECT_ID = os.environ["GOOGLE_CLOUD_PROJECT"]

# Tools: Cloud Quotas. The list_quota_infos tool is read-only.
CLOUD_QUOTAS_MCP_URL = "https://cloudquotas.googleapis.com/mcp"
TOOL_NAME = "list_quota_infos"

# Resources: Gemini Cloud Assist. The canvas resource is an MCP App UI
# resource.
GEMINI_CLOUD_ASSIST_MCP_URL = "https://geminicloudassist.googleapis.com/mcp"
RESOURCE_URI = "ui://geminicloudassist/canvas.html"

# Prompts: Cloud Run.
CLOUD_RUN_MCP_URL = "https://run.googleapis.com/mcp"
PROMPT_NAME = "deploy"


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


async def test_list_tools(capsys: pytest.CaptureFixture[str]) -> None:
    await list_tools(CLOUD_QUOTAS_MCP_URL, PROJECT_ID)

    out, err = capsys.readouterr()
    assert f"{TOOL_NAME}: " in out
    assert not err


async def test_call_tool(capsys: pytest.CaptureFixture[str]) -> None:
    await call_tool(
        CLOUD_QUOTAS_MCP_URL,
        PROJECT_ID,
        TOOL_NAME,
        {
            "parent": (
                f"projects/{PROJECT_ID}/locations/global/services/"
                "compute.googleapis.com"
            )
        },
    )

    out, err = capsys.readouterr()
    # A tool that fails prints its error details to stderr.
    assert not err
    assert out.strip()


async def test_list_prompts(capsys: pytest.CaptureFixture[str]) -> None:
    await list_prompts(CLOUD_RUN_MCP_URL, PROJECT_ID)

    out, err = capsys.readouterr()
    assert f"{PROMPT_NAME}(" in out
    assert not err


async def test_list_resources(capsys: pytest.CaptureFixture[str]) -> None:
    await list_resources(GEMINI_CLOUD_ASSIST_MCP_URL, PROJECT_ID)

    out, err = capsys.readouterr()
    assert f"{RESOURCE_URI} (" in out
    assert not err


async def test_create_authorized_http_client() -> None:
    async with create_authorized_http_client(PROJECT_ID) as http_client:
        transport = streamable_http_client(
            CLOUD_QUOTAS_MCP_URL, http_client=http_client
        )
        async with Client(transport) as client:
            result = await client.list_tools()

    assert TOOL_NAME in [tool.name for tool in result.tools]
