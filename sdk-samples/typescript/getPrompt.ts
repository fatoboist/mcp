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

// Gets a prompt from a Google MCP server (prompts/get).
//
// Prints the prompt messages that the server returns without sending them to a
// model or running any tools that the prompt mentions.

// [START mcp_prompts_get]
import {
  Client,
  ProtocolError,
  SdkError,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import type { GetPromptResult } from '@modelcontextprotocol/client';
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
 * Gets a rendered prompt from a Google MCP server and prints the prompt's
 * description and messages.
 *
 * @param serverUrl The MCP server endpoint, for example
 *     "https://run.googleapis.com/mcp".
 * @param projectId The Google Cloud project to use for quota and billing.
 * @param promptName The prompt to get, for example "deploy".
 * @param args The prompt arguments. Prompt argument values are always strings.
 */
async function getPrompt(
  serverUrl: string,
  projectId: string,
  promptName: string,
  args: Record<string, string>,
): Promise<void> {
  // The client negotiates the MCP protocol version with the server.
  const client = new Client(
    { name: 'google-mcp-sdk-samples', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' } },
  );
  let result: GetPromptResult;
  try {
    // Connecting sends the first request, so missing or invalid credentials
    // throw here.
    await client.connect(createTransport(serverUrl, projectId));
    result = await client.getPrompt({ name: promptName, arguments: args });
  } catch (error) {
    const request = `prompts/get for '${promptName}' on ${serverUrl} (project '${projectId}')`;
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

  if (result.description) {
    console.log(result.description);
  }

  // The rendered messages that an MCP client application passes to a model.
  if (result.messages.length === 0) {
    console.log(`The ${promptName} prompt returned no messages.`);
  }
  for (const message of result.messages) {
    if (message.content.type === 'text') {
      console.log(`${message.role}: ${message.content.text}`);
    } else {
      // Other content types, such as images, aren't text.
      console.log(`${message.role}: [${message.content.type} content]`);
    }
  }
}
// [END mcp_prompts_get]

export { getPrompt };
