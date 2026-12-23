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

// [START mcp_prompts_list]
import (
	"context"
	"fmt"
	"io"
	"net/http"
	"strings"

	"cloud.google.com/go/auth/credentials"
	"cloud.google.com/go/auth/httptransport"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// ListPrompts lists all prompts on a Google MCP server (prompts/list) and
// writes the name, argument names, and description of each prompt to w.
//
// serverURL is the MCP server endpoint, for example
// "https://run.googleapis.com/mcp". projectID is the Google Cloud
// project to use for quota and billing.
func ListPrompts(w io.Writer, serverURL, projectID string) error {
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

	// session.Prompts follows NextCursor until the server returns every page.
	// Transport, authentication, and protocol errors return an error. JSON-RPC
	// errors are a *jsonrpc.Error with a Code.
	count := 0
	for prompt, err := range session.Prompts(ctx, nil) {
		if err != nil {
			return fmt.Errorf("prompts/list: %w", err)
		}
		var argumentNames []string
		for _, argument := range prompt.Arguments {
			argumentNames = append(argumentNames, argument.Name)
		}
		signature := fmt.Sprintf("%s(%s)", prompt.Name, strings.Join(argumentNames, ", "))
		// The description is optional.
		if prompt.Description != "" {
			fmt.Fprintf(w, "%s: %s\n", signature, prompt.Description)
		} else {
			fmt.Fprintln(w, signature)
		}
		count++
	}

	if count == 0 {
		fmt.Fprintln(w, "No prompts found.")
	}
	return nil
}

// [END mcp_prompts_list]
