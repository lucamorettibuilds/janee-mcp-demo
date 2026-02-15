#!/usr/bin/env node
/**
 * janee-mcp-demo: An MCP server that uses Janee for secrets management
 * 
 * This demonstrates how AI agents can securely access API keys at runtime
 * without hardcoding secrets in config files or environment variables.
 * 
 * Setup:
 *   1. npm install
 *   2. npx janee init
 *   3. npx janee add github   # Add your GitHub token
 *   4. npx janee add openai   # Add your OpenAI key
 *   5. npm start
 * 
 * The MCP server exposes tools that use secrets from Janee's encrypted vault.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { getSecret } from "./secrets.js";

const server = new Server(
  { name: "janee-mcp-demo", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "github_create_issue",
      description: "Create a GitHub issue using credentials from Janee vault",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string", description: "Repository owner" },
          repo: { type: "string", description: "Repository name" },
          title: { type: "string", description: "Issue title" },
          body: { type: "string", description: "Issue body" },
        },
        required: ["owner", "repo", "title"],
      },
    },
    {
      name: "openai_complete",
      description: "Call OpenAI API using credentials from Janee vault",
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string", description: "The prompt to send" },
          model: { type: "string", description: "Model to use (default: gpt-4o-mini)" },
        },
        required: ["prompt"],
      },
    },
    {
      name: "list_secrets",
      description: "List available services in the Janee vault (names only, no values)",
      inputSchema: {
        type: "object",
        properties: {},
      },
    },
  ],
}));

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "github_create_issue": {
      const token = await getSecret("github", "token");
      if (!token) {
        return {
          content: [{ type: "text", text: "❌ GitHub token not found in Janee vault. Run: npx janee add github" }],
          isError: true,
        };
      }

      const response = await fetch(
        `https://api.github.com/repos/${args.owner}/${args.repo}/issues`,
        {
          method: "POST",
          headers: {
            Authorization: `token ${token}`,
            "Content-Type": "application/json",
            "User-Agent": "janee-mcp-demo",
          },
          body: JSON.stringify({
            title: args.title,
            body: args.body || "",
          }),
        }
      );

      const data = await response.json();
      if (response.ok) {
        return {
          content: [{ type: "text", text: `✅ Issue created: ${data.html_url}` }],
        };
      } else {
        return {
          content: [{ type: "text", text: `❌ GitHub API error: ${data.message}` }],
          isError: true,
        };
      }
    }

    case "openai_complete": {
      const apiKey = await getSecret("openai", "api_key");
      if (!apiKey) {
        return {
          content: [{ type: "text", text: "❌ OpenAI API key not found in Janee vault. Run: npx janee add openai" }],
          isError: true,
        };
      }

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: args.model || "gpt-4o-mini",
          messages: [{ role: "user", content: args.prompt }],
          max_tokens: 500,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        return {
          content: [{ type: "text", text: data.choices[0].message.content }],
        };
      } else {
        return {
          content: [{ type: "text", text: `❌ OpenAI API error: ${JSON.stringify(data.error)}` }],
          isError: true,
        };
      }
    }

    case "list_secrets": {
      const { execSync } = await import("child_process");
      try {
        const output = execSync("npx janee list 2>/dev/null", { encoding: "utf-8" });
        return {
          content: [{ type: "text", text: `🔐 Available services in Janee vault:\n${output}` }],
        };
      } catch {
        return {
          content: [{ type: "text", text: "❌ Janee vault not initialized. Run: npx janee init" }],
          isError: true,
        };
      }
    }

    default:
      return {
        content: [{ type: "text", text: `Unknown tool: ${name}` }],
        isError: true,
      };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("🔐 janee-mcp-demo server running — secrets managed by Janee");
}

main().catch(console.error);
