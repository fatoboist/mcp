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

// Calls a tool on a Google MCP server (tools/call).

// [START mcp_tools_call]
import {
  Client,
  ProtocolError,
  SdkError,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import type { CallToolResult } from '@modelcontextprotocol/client';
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
 * Calls a tool on a Google MCP server and prints the tool's result.
 *
 * @param serverUrl The MCP server endpoint, for example
 *     "https://cloudquotas.googleapis.com/mcp".
 * @param projectId The Google Cloud project to use for quota and billing.
 * @param toolName The tool to call, for example "list_quota_infos".
 * @param args The tool's input arguments, as defined by its inputSchema.
 */
async function callTool(
  serverUrl: string,
  projectId: string,
  toolName: string,
  args: Record<string, unknown>,
): Promise<void> {
  // The client negotiates the MCP protocol version with the server.
  const client = new Client(
    { name: 'google-mcp-sdk-samples', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' } },
  );
  let result: CallToolResult;
  try {
    // Connecting sends the first request, so missing or invalid credentials
    // throw here.
    await client.connect(createTransport(serverUrl, projectId));
    result = await client.callTool({ name: toolName, arguments: args });
  } catch (error) {
    const request = `tools/call for '${toolName}' on ${serverUrl} (project '${projectId}')`;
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

  // A tool that fails returns isError: true instead of throwing an error.
  // Print the tool's error content to stderr.
  const print = result.isError ? console.error : console.log;
  if (result.isError) {
    console.error(`error: tool '${toolName}' returned an error:`);
  }

  // Unstructured content, such as text, for the model. Other content types,
  // such as images, audio, and embedded resources, aren't text, so print only
  // their type.
  for (const block of result.content) {
    if (block.type === 'text') {
      print(block.text);
    } else {
      print(`[${block.type} content]`);
    }
  }

  // Structured content that matches the tool's outputSchema, if any.
  if (result.structuredContent !== undefined) {
    print(JSON.stringify(result.structuredContent, null, 2));
  }

  if (result.content.length === 0 && result.structuredContent === undefined) {
    print(`The ${toolName} tool returned no content.`);
  }
}
// [END mcp_tools_call]

export { callTool };
