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

// [START mcp_resources_read]
import (
	"context"
	"fmt"
	"io"
	"net/http"
	"unicode/utf8"

	"cloud.google.com/go/auth/credentials"
	"cloud.google.com/go/auth/httptransport"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// ReadResource reads a resource by URI from a Google MCP server
// (resources/read) and writes the URI, MIME type, and size of each content
// item to w.
//
// serverURL is the MCP server endpoint, for example
// "https://geminicloudassist.googleapis.com/mcp". projectID is the Google
// Cloud project to use for quota and billing. uri is the URI of a resource
// from resources/list, or a URI that matches a template from
// resources/templates/list, for example "ui://geminicloudassist/canvas.html".
func ReadResource(w io.Writer, serverURL, projectID, uri string) error {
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

	result, err := session.ReadResource(ctx, &mcp.ReadResourceParams{URI: uri})
	if err != nil {
		// Transport, authentication, and protocol errors return an error.
		// JSON-RPC errors are a *jsonrpc.Error with a Code.
		return fmt.Errorf("resources/read: %w", err)
	}

	if len(result.Contents) == 0 {
		fmt.Fprintf(w, "The %s resource returned no contents.\n", uri)
	}
	for _, contents := range result.Contents {
		// The MIME type is optional. MCP App UI resources use
		// text/html;profile=mcp-app.
		mimeType := ""
		if contents.MIMEType != "" {
			mimeType = fmt.Sprintf(" (%s)", contents.MIMEType)
		}
		if contents.Blob != nil {
			// The SDK decodes base64-encoded binary content into bytes.
			fmt.Fprintf(w, "%s%s: %d bytes\n", contents.URI, mimeType, len(contents.Blob))
		} else {
			fmt.Fprintf(w, "%s%s: %d characters\n", contents.URI, mimeType, utf8.RuneCountInString(contents.Text))
		}
	}
	return nil
}

// [END mcp_resources_read]
