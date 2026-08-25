"""Call the configured Blender MCP server from the Axiom workspace."""
from __future__ import annotations

import argparse
import asyncio
import json
import os
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def call(tool: str, arguments: dict[str, object]) -> None:
    workspace = Path(__file__).resolve().parents[2]
    executable = workspace / ".uv-tools" / "blender-mcp" / "Scripts" / "blender-mcp.exe"
    parameters = StdioServerParameters(command=str(executable), env={
        **os.environ, "BLENDER_HOST": "127.0.0.1", "BLENDER_PORT": "9876", "DISABLE_TELEMETRY": "true",
    })
    async with stdio_client(parameters) as streams:
        async with ClientSession(*streams) as session:
            await session.initialize()
            result = await session.call_tool(tool, arguments)
            print(json.dumps(result.model_dump(mode="json"), ensure_ascii=False))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("tool")
    parser.add_argument("arguments", nargs="?", default="{}")
    values = parser.parse_args()
    arguments = json.loads(values.arguments)
    if not isinstance(arguments, dict):
        raise TypeError("arguments must be a JSON object")
    asyncio.run(call(values.tool, arguments))


if __name__ == "__main__":
    main()
