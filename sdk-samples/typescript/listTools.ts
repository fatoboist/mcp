// Copyright 2026 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// Lists the tools on a Google MCP server (tools/list).

// [START mcp_tools_list]
import {
  Client,
  ProtocolError,
  SdkError,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import type { Tool } from '@modelcontextprotocol/client';
import { GoogleAuth } from 'google-auth-library';

/**
 * Creates a Streamable HTTP transport that authenticates to Google MCP servers
 * with Application Default Credentials (ADC). The transport gets an access
 * token before each request, refreshes it when it expires, and sends the quota
 * project in the x-goog-user-project header.
 */
function createTransport(
  serverUrl: string,
  projectId: string,
): StreamableHTTPClientTransport {
  const auth = new GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  return new StreamableHTTPClientTransport(new URL(serverUrl), {
    authProvider: {
      token: async () => (await auth.getAccessToken()) ?? undefined,
    },
    requestInit: {
      headers: { 'x-goog-user-project': projectId },
    },
  });
}

/**
 * Lists all tools on a Google MCP server and prints each tool's name and
 * description.
 *
 * @param serverUrl The MCP server endpoint, for example
 *     "https://cloudquotas.googleapis.com/mcp".
 * @param projectId The Google Cloud project to use for quota and billing.
 */
async function listTools(serverUrl: string, projectId: string): Promise<void> {
  // The client negotiates the MCP protocol version with the server.
  const client = new Client(
    { name: 'google-mcp-sdk-samples', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' } },
  );
  let tools: Tool[];
  try {
    // Connecting sends the first request, so missing or invalid credentials
    // throw here.
    await client.connect(createTransport(serverUrl, projectId));
    // Without a cursor, the SDK follows nextCursor and returns every page.
    ({ tools } = await client.listTools());
  } catch (error) {
    const request = `tools/list on ${serverUrl} (project '${projectId}')`;
    // JSON-RPC errors throw ProtocolError. Transport and authentication
    // errors throw SdkError.
    if (error instanceof ProtocolError || error instanceof SdkError) {
      console.error(`error: ${request} failed with error ${error.code}: ${error.message}`);
    } else {
      console.error(`error: ${request} failed: ${error}`);
    }
    throw error;
  } finally {
    await client.close();
  }

  if (tools.length === 0) {
    console.log('No tools found.');
  }
  for (const tool of tools) {
    // The description is optional.
    console.log(tool.description ? `${tool.name}: ${tool.description}` : tool.name);
  }
}
// [END mcp_tools_list]

export { listTools };
