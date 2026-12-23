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

// Tests the samples against live Google MCP servers.
//
// The tests use Application Default Credentials and the project in the
// GOOGLE_CLOUD_PROJECT environment variable. They only read data.
//
// The samples print their results instead of returning them, so the tests
// check what the samples print.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TestContext } from 'node:test';

import { Client } from '@modelcontextprotocol/client';

import { callTool } from './callTool.ts';
import { listPrompts } from './listPrompts.ts';
import { listResources } from './listResources.ts';
import { listTools } from './listTools.ts';
import { createAuthorizedTransport } from './mcpAuth.ts';

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT;
if (!PROJECT_ID) {
  throw new Error('Set the GOOGLE_CLOUD_PROJECT environment variable.');
}

// Tools: Cloud Quotas. The list_quota_infos tool is read-only. The test lists
// Compute Engine quotas, so the project needs the Compute Engine API enabled.
const CLOUD_QUOTAS_MCP_URL = 'https://cloudquotas.googleapis.com/mcp';
const TOOL_NAME = 'list_quota_infos';

// Resources: Gemini Cloud Assist. The canvas resource is an MCP App UI
// resource.
const GEMINI_CLOUD_ASSIST_MCP_URL = 'https://geminicloudassist.googleapis.com/mcp';
const RESOURCE_URI = 'ui://geminicloudassist/canvas.html';

// Prompts: Cloud Run.
const CLOUD_RUN_MCP_URL = 'https://run.googleapis.com/mcp';
const PROMPT_NAME = 'deploy';

// Records what a sample prints with console.log (stdout) or console.error
// (stderr), and still prints it.
function captureOutput(t: TestContext, method: 'log' | 'error' = 'log'): () => string[] {
  const mock = t.mock.method(console, method);
  return () => mock.mock.calls.map((call) => call.arguments.join(' '));
}

test('createAuthorizedTransport', async () => {
  // The mcpAuth.ts sample doesn't print anything, so connect a client with its
  // transport and check the tools that the server returns.
  const client = new Client(
    { name: 'google-mcp-sdk-samples', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' } },
  );
  try {
    await client.connect(createAuthorizedTransport(CLOUD_QUOTAS_MCP_URL, PROJECT_ID));
    const { tools } = await client.listTools();
    assert.ok(tools.some((tool) => tool.name === TOOL_NAME));
  } finally {
    await client.close();
  }
});

test('listTools', async (t) => {
  const output = captureOutput(t);
  await listTools(CLOUD_QUOTAS_MCP_URL, PROJECT_ID);

  // The sample prints each tool as "name: description".
  assert.ok(output().some((line) => line.startsWith(`${TOOL_NAME}: `)));
});

test('callTool', async (t) => {
  const output = captureOutput(t);
  const errorOutput = captureOutput(t, 'error');
  await callTool(CLOUD_QUOTAS_MCP_URL, PROJECT_ID, TOOL_NAME, {
    parent: `projects/${PROJECT_ID}/locations/global/services/compute.googleapis.com`,
  });

  // The sample prints a tool error to stderr, and the tool result to stdout.
  assert.deepEqual(errorOutput(), []);
  assert.ok(output().length > 0);
});

test('listPrompts', async (t) => {
  const output = captureOutput(t);
  await listPrompts(CLOUD_RUN_MCP_URL, PROJECT_ID);

  // The sample prints each prompt as "name(arguments): description".
  assert.ok(output().some((line) => line.startsWith(`${PROMPT_NAME}(`)));
});

test('listResources', async (t) => {
  const output = captureOutput(t);
  await listResources(GEMINI_CLOUD_ASSIST_MCP_URL, PROJECT_ID);

  // The sample prints each resource as "uri (MIME type): name".
  assert.ok(output().some((line) => line.startsWith(`${RESOURCE_URI} (`)));
});
