# For Developers: API and MCP

PJQ provides tools for analytics automation. This section briefly outlines integration capabilities.

## REST API

Using the API key from the **Cabinet** section, you can send requests to the platform's endpoints to programmatically retrieve verdicts.

The returned schema (`AnalysisResult`) contains a structured JSON with the final indexes (mood, controversy, parasitic), precise percentages for the 7 stance categories, and an array of example quotes.

Raw texts of all comments are **not returned** via the API, in strict compliance with PJQ's privacy policy.

## Model Context Protocol (MCP)

For integration with AI agents and LLM assistants (such as Claude Desktop), PJQ supports the MCP standard. 

The PJQ MCP server exports tools that allow your local AI agent to request Seismograph runs and read verdicts directly within the chat context. This is perfect for researchers who want to discuss channel analytics with an LLM without switching between browser windows.

*Full integration reference lives in this repository: see [`api-reference.md`](../../api-reference.md) for the REST surface and [`mcp-reference.md`](../../mcp-reference.md) for the MCP tools and their schemas.*