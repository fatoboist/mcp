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

package samples

// [START mcp_tools_list]
import (
	"context"
	"fmt"
	"io"
	"net/http"

	"cloud.google.com/go/auth/credentials"
	"cloud.google.com/go/auth/httptransport"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// ListTools lists all tools on a Google MCP server (tools/list) and writes
// the name and description of each tool to w.
//
// serverURL is the MCP server endpoint, for example
// "https://cloudquotas.googleapis.com/mcp". projectID is the Google Cloud
// project to use for quota and billing.
func ListTools(w io.Writer, serverURL, projectID string) error {
	ctx := context.Background()

	httpClient, err := httptransport.NewClient(&httptransport.Options{
		Headers: http.Header{"X-Goog-User-Project": {projectID}},
		DetectOpts: &credentials.DetectOptions{
			Scopes: []string{"https://www.googleapis.com/auth/cloud-platform"},
		},
	})
	if err != nil {
		return fmt.Errorf("create authorized client: %w", err)
	}
	transport := &mcp.StreamableClientTransport{Endpoint: serverURL, HTTPClient: httpClient}
	client := mcp.NewClient(&mcp.Implementation{Name: "google-mcp-samples", Version: "1.0.0"}, nil)
	// The client negotiates the MCP protocol version with the server.
	session, err := client.Connect(ctx, transport, nil)
	if err != nil {
		return fmt.Errorf("connect to %s: %w", serverURL, err)
	}
	defer session.Close()

	// session.Tools follows NextCursor until the server returns every page.
	// Transport, authentication, and protocol errors return an error. JSON-RPC
	// errors are a *jsonrpc.Error with a Code.
	count := 0
	for tool, err := range session.Tools(ctx, nil) {
		if err != nil {
			return fmt.Errorf("tools/list: %w", err)
		}
		// The description is optional.
		if tool.Description != "" {
			fmt.Fprintf(w, "%s: %s\n", tool.Name, tool.Description)
		} else {
			fmt.Fprintln(w, tool.Name)
		}
		count++
	}

	if count == 0 {
		fmt.Fprintln(w, "No tools found.")
	}
	return nil
}

// [END mcp_tools_list]
