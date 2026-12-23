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

// Package samples shows how to use the MCP Go SDK with Google MCP servers.
package samples

// [START mcp_client_auth]
import (
	"fmt"
	"net/http"

	"cloud.google.com/go/auth/credentials"
	"cloud.google.com/go/auth/httptransport"
)

// NewAuthorizedHTTPClient creates an HTTP client that authenticates requests
// to Google MCP servers. Pass the client to the MCP Streamable HTTP transport,
// for example:
//
//	transport := &mcp.StreamableClientTransport{Endpoint: serverURL, HTTPClient: httpClient}
//
// The client gets OAuth 2.0 access tokens from Application Default Credentials
// (ADC) and refreshes them when they expire. Set up ADC with
// `gcloud auth application-default login` or by attaching a service account.
//
// projectID is the Google Cloud project to use for quota and billing. The
// client sends it in the X-Goog-User-Project header of every request.
func NewAuthorizedHTTPClient(projectID string) (*http.Client, error) {
	httpClient, err := httptransport.NewClient(&httptransport.Options{
		Headers: http.Header{"X-Goog-User-Project": {projectID}},
		DetectOpts: &credentials.DetectOptions{
			Scopes: []string{"https://www.googleapis.com/auth/cloud-platform"},
		},
	})
	if err != nil {
		return nil, fmt.Errorf("create authorized client: %w", err)
	}
	return httpClient, nil
}

// [END mcp_client_auth]
