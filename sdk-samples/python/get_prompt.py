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

"""Gets a prompt from a Google MCP server (prompts/get).

Prints the prompt messages that the server returns without sending them to a
model or running any tools that the prompt mentions.
"""

# [START mcp_prompts_get]
import sys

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


async def get_prompt(
    server_url: str,
    project_id: str,
    prompt_name: str,
    arguments: dict[str, str],
) -> None:
    """Gets a rendered prompt from a Google MCP server.

    Args:
        server_url: The MCP server endpoint, for example
            "https://run.googleapis.com/mcp".
        project_id: The Google Cloud project to use for quota and billing.
        prompt_name: The prompt to get, for example "deploy".
        arguments: The prompt arguments. Prompt argument values are always
            strings.
    """
    try:
        async with _create_http_client(project_id) as http_client:
            transport = streamable_http_client(server_url, http_client=http_client)
            # The client negotiates the MCP protocol version with the server.
            async with Client(transport) as client:
                result = await client.get_prompt(prompt_name, arguments)
    except* MCPError as group:
        # Connection, authentication, and protocol errors raise MCPError. The
        # SDK raises it inside task groups, so it arrives in an ExceptionGroup.
        error = group
        while isinstance(error, ExceptionGroup):
            error = error.exceptions[0]
        print(
            f"error: prompts/get for {prompt_name!r} on {server_url} "
            f"(project {project_id!r}) failed with error {error.code}: {error}",
            file=sys.stderr,
        )
        raise

    if result.description:
        print(result.description)

    # The rendered messages that an MCP client application passes to a model.
    if not result.messages:
        print(f"The {prompt_name} prompt returned no messages.")
    for message in result.messages:
        if isinstance(message.content, TextContent):
            print(f"{message.role}: {message.content.text}")
        else:
            # Other content types, such as images, aren't text.
            print(f"{message.role}: [{message.content.type} content]")


# [END mcp_prompts_get]
