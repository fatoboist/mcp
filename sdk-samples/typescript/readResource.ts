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

// Reads a resource from a Google MCP server (resources/read).

// [START mcp_resources_read]
import {
  Client,
  ProtocolError,
  SdkError,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import type { ReadResourceResult } from '@modelcontextprotocol/client';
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
 * Reads a resource by URI from a Google MCP server and prints the URI, MIME
 * type, and size of each item in the resource's contents.
 *
 * @param serverUrl The MCP server endpoint, for example
 *     "https://geminicloudassist.googleapis.com/mcp".
 * @param projectId The Google Cloud project to use for quota and billing.
 * @param uri The URI of a resource from resources/list, or a URI that matches
 *     a template from resources/templates/list, for example
 *     "ui://geminicloudassist/canvas.html".
 */
async function readResource(
  serverUrl: string,
  projectId: string,
  uri: string,
): Promise<void> {
  // The client negotiates the MCP protocol version with the server.
  const client = new Client(
    { name: 'google-mcp-sdk-samples', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' } },
  );
  let result: ReadResourceResult;
  try {
    // Connecting sends the first request, so missing or invalid credentials
    // throw here.
    await client.connect(createTransport(serverUrl, projectId));
    result = await client.readResource({ uri });
  } catch (error) {
    const request = `resources/read for '${uri}' on ${serverUrl} (project '${projectId}')`;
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

  if (result.contents.length === 0) {
    console.log(`The ${uri} resource returned no contents.`);
  }
  for (const contents of result.contents) {
    // The MIME type is optional. MCP App UI resources use
    // text/html;profile=mcp-app.
    const mimeType = contents.mimeType ? ` (${contents.mimeType})` : '';
    if ('text' in contents) {
      console.log(`${contents.uri}${mimeType}: ${contents.text.length} characters`);
    } else if ('blob' in contents) {
      // Binary content is base64-encoded.
      console.log(`${contents.uri}${mimeType}: ${contents.blob.length} base64 characters`);
    }
  }
}
// [END mcp_resources_read]

export { readResource };
