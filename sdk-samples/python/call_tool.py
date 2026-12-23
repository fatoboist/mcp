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

"""Calls a tool on a Google MCP server (tools/call)."""

# [START mcp_tools_call]
import json
import sys
from typing import Any

import google.auth
import google.auth.exceptions
from google.auth.transport.requests import Request
import httpx2
from mcp import Client, MCPError
from mcp.client.streamable_http import streamable_http_client
from mcp.types import TextContent


def _create_http_client(project_id: str) -> httpx2.AsyncClient:
    """Creates an ADC-authenticated HTTP client for Google MCP servers."""
    # For long-running sessions, refresh expired tokens with an httpx2.Auth
    # subclass (see mcp_auth.py).
    try:
        credentials, _ = google.auth.default(
            scopes=["https://www.googleapis.com/auth/cloud-platform"]
        )
        # Fetch the initial OAuth 2.0 access token.
        credentials.refresh(Request())
    except google.auth.exceptions.GoogleAuthError as e:
        print(
            f"error: couldn't authenticate with ADC for project {project_id!r}: {e}",
            file=sys.stderr,
        )
        raise

    headers = {
        "Authorization": f"Bearer {credentials.token}",
        "x-goog-user-project": project_id,
    }
    return httpx2.AsyncClient(
        headers=headers, timeout=httpx2.Timeout(30.0, read=300.0)
    )


async def call_tool(
    server_url: str,
    project_id: str,
    tool_name: str,
    arguments: dict[str, Any],
) -> None:
    """Calls a tool on a Google MCP server.

    Args:
        server_url: The MCP server endpoint, for example
            "https://cloudquotas.googleapis.com/mcp".
        project_id: The Google Cloud project to use for quota and billing.
        tool_name: The tool to call, for example "list_quota_infos".
        arguments: The tool's input arguments, as defined by its input_schema.
    """
    try:
        async with _create_http_client(project_id) as http_client:
            transport = streamable_http_client(server_url, http_client=http_client)
            # The client negotiates the MCP protocol version with the server.
            async with Client(transport) as client:
                result = await client.call_tool(tool_name, arguments)
    except* MCPError as group:
        # Connection, authentication, and protocol errors raise MCPError. The
        # SDK raises it inside task groups, so it arrives in an ExceptionGroup.
        error = group
        while isinstance(error, ExceptionGroup):
            error = error.exceptions[0]
        print(
            f"error: tools/call for {tool_name!r} on {server_url} "
            f"(project {project_id!r}) failed with error {error.code}: {error}",
            file=sys.stderr,
        )
        raise

    # A tool that fails returns is_error=True instead of raising an exception,
    # so print its error details to stderr.
    output = sys.stderr if result.is_error else sys.stdout
    if result.is_error:
        print(f"error: tool {tool_name!r} returned an error:", file=output)

    # Unstructured content, such as text, for the model. Other content
    # types, such as images, audio, and embedded resources, aren't text, so
    # print only their type.
    for block in result.content:
        if isinstance(block, TextContent):
            print(block.text, file=output)
        else:
            print(f"[{block.type} content]", file=output)

    # Structured content that matches the tool's output_schema, if any.
    if result.structured_content is not None:
        print(json.dumps(result.structured_content, indent=2), file=output)

    if not result.content and result.structured_content is None:
        print(f"The {tool_name} tool returned no content.", file=output)


# [END mcp_tools_call]
