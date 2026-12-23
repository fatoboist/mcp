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

"""Lists the resource templates on a Google MCP server (resources/templates/list)."""

# [START mcp_resource_templates_list]
import sys

import google.auth
import google.auth.exceptions
from google.auth.transport.requests import Request
import httpx2
from mcp import Client, MCPError
from mcp.client.streamable_http import streamable_http_client
from mcp.types import ResourceTemplate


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


async def list_resource_templates(server_url: str, project_id: str) -> None:
    """Lists all resource templates on a Google MCP server.

    Args:
        server_url: The MCP server endpoint, for example
            "https://geminicloudassist.googleapis.com/mcp".
        project_id: The Google Cloud project to use for quota and billing.
    """
    templates: list[ResourceTemplate] = []
    try:
        async with _create_http_client(project_id) as http_client:
            transport = streamable_http_client(server_url, http_client=http_client)
            # The client negotiates the MCP protocol version with the server.
            async with Client(transport) as client:
                # Follow next_cursor until the server returns every page.
                cursor = None
                while True:
                    result = await client.list_resource_templates(cursor=cursor)
                    templates.extend(result.resource_templates)
                    cursor = result.next_cursor
                    if not cursor:
                        break
    except* MCPError as group:
        # Connection, authentication, and protocol errors raise MCPError. The
        # SDK raises it inside task groups, so it arrives in an ExceptionGroup.
        error = group
        while isinstance(error, ExceptionGroup):
            error = error.exceptions[0]
        print(
            f"error: resources/templates/list on {server_url} (project {project_id!r}) "
            f"failed with error {error.code}: {error}",
            file=sys.stderr,
        )
        raise

    if not templates:
        print("No resource templates found.")
    for template in templates:
        # The MIME type is optional.
        mime_type = f" ({template.mime_type})" if template.mime_type else ""
        print(f"{template.uri_template}{mime_type}: {template.name}")


# [END mcp_resource_templates_list]
